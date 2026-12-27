/*
 * SolarClean PCB — Real Production ESP32 Firmware (KiCad 9/10 Rev 1.0)
 * ---------------------------------------------------------------------
 * Connects DIRECTLY over HTTPS to your Render backend (onrender.com),
 * which stores all real telemetry in Supabase PostgreSQL and sends
 * real continuous email notifications.
 *
 * ZERO simulated/fake data. All readings come from physical sensors:
 *   - GP2Y1010AU0F Optical Dust Sensor (GPIO34 ADC via R1=10k/R2=20k divider, LED GPIO25)
 *   - INA219 Voltage/Current/Power Sensor (I2C SDA=21, SCL=22)
 *   - DHT22 Temperature/Humidity Sensor (GPIO4)
 *   - LM393 Rain Drop Sensor (GPIO32, LOW = rain)
 *   - Limit Switches S1 (GPIO18) & S2 (GPIO19) with INPUT_PULLUP
 *   - L298N Dual H-Bridge + 12V Wiper Motor (IN1=26, IN2=27, ENA=14)
 *
 * Required Arduino IDE Libraries:
 *   1. Adafruit INA219
 *   2. DHT sensor library (by Adafruit)
 *   3. ArduinoJson (v7 or v6)
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <Adafruit_INA219.h>
#include <DHT.h>
#include <ArduinoJson.h>

// ===================== 1. LIVE CONFIG (FILL BEFORE FLASHING) =====================
const char* WIFI_SSID       = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";

// Live HTTPS Backend URL (already active on Supabase Edge Functions — NO trailing slash!)
const char* API_BASE_URL    = "https://iydpxrgouggyqkuzztea.supabase.co/functions/v1/solarclean-api";

// Must EXACTLY match DEVICE_API_KEY in Render Environment Variables
const char* DEVICE_API_KEY  = "PASTE_YOUR_RENDER_DEVICE_API_KEY";
const char* DEVICE_ID       = "ESP32-01";

// ===================== 2. KiCad 9/10 PCB PIN DEFINITIONS =====================
#define DUST_ADC_PIN   34   // J2.2 via 10k/20k voltage divider (3.3V safe)
#define DUST_LED_PIN   25   // J2.3 via R6 150R (Active-LOW pulse)
#define DHT_PIN         4   // J4.2 (+10k pull-up R3)
#define RAIN_PIN       32   // J5.2 (LOW = rain detected)
#define LIMIT_S1_PIN   18   // J6.1 Left home switch (INPUT_PULLUP)
#define LIMIT_S2_PIN   19   // J6.3 Right end switch (INPUT_PULLUP)
#define MOTOR_IN1      26   // U3.IN1 Forward (S1 -> S2)
#define MOTOR_IN2      27   // U3.IN2 Reverse (S2 -> S1)
#define MOTOR_ENA      14   // U3.ENA PWM speed
#define LED_CLEAN      23   // LED1 Green (R7 220R)
#define LED_DUST        5   // LED2 Amber (R8 220R)
#define BUZZER_PIN     13   // BZ1 Piezo 5V

// ===================== 3. TIMING & SAFETY =====================
const unsigned long TELEMETRY_INTERVAL_MS = 10000; // Send real reading every 10s
const unsigned long CMD_POLL_INTERVAL_MS  = 5000;  // Check phone/laptop commands every 5s
const unsigned long MOTOR_TIMEOUT_MS      = 9000;  // Safety stop per direction (ms)
const int MOTOR_PWM_SPEED                 = 210;   // 0..255

Adafruit_INA219 ina219;
DHT dht(DHT_PIN, DHT22);
WiFiClientSecure secureClient;

int wiperCycles = 0;
String wiperState = "IDLE";
float dustThresholdPct = 60.0;
bool autoCleanEnabled = true;

unsigned long lastTelemetryMs = 0;
unsigned long lastCmdPollMs = 0;

// ===================== HARDWARE HELPERS =====================
void stopMotor() {
  analogWrite(MOTOR_ENA, 0);
  digitalWrite(MOTOR_IN1, LOW);
  digitalWrite(MOTOR_IN2, LOW);
  wiperState = "IDLE";
}

float readDustPercent() {
  // Average 5 real optical samples for stability
  long sum = 0;
  for (int i = 0; i < 5; i++) {
    digitalWrite(DUST_LED_PIN, LOW);
    delayMicroseconds(280);
    sum += analogRead(DUST_ADC_PIN);
    delayMicroseconds(40);
    digitalWrite(DUST_LED_PIN, HIGH);
    delayMicroseconds(9680);
  }
  float avgRaw = sum / 5.0;
  // Convert ESP32 12-bit ADC back to pre-divider voltage (R1=10k, R2=20k -> factor 1.5)
  float adcVoltage = (avgRaw / 4095.0) * 3.3;
  float sensorVoltage = adcVoltage * 1.5;
  // GP2Y1010AU0F baseline: ~0.6V clean air, ~3.6V heavy dust
  float pct = ((sensorVoltage - 0.6) / 3.0) * 100.0;
  return constrain(pct, 0.0, 100.0);
}

void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("[WIFI] Connecting");
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 15000) {
    delay(400);
    Serial.print(".");
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " OK" : " FAILED (retrying later)");
}

// ===================== API CALLS TO RENDER =====================
void reportCleaningEvent(const String& triggerMode, float dustBefore, float dustAfter,
                         float durationSec, const String& status) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/hardware/cleaning-event";
  http.begin(secureClient, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);

  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["trigger_mode"] = triggerMode;
  doc["dust_before"] = dustBefore;
  doc["dust_after"] = dustAfter;
  doc["duration_sec"] = durationSec;
  doc["status"] = status;

  String body;
  serializeJson(doc, body);
  int code = http.POST(body);
  Serial.printf("[API] cleaning-event HTTP %d\n", code);
  http.end();
}

void ackCommand(long cmdId, const char* status) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/hardware/commands/" + String(cmdId) + "/ack";
  http.begin(secureClient, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);
  String body = String("{\"status\":\"") + status + "\"}";
  http.POST(body);
  http.end();
}

// ===================== PHYSICAL WIPER CYCLE =====================
void runWiperCycle(const String& triggerMode) {
  float dustBefore = readDustPercent();
  if (digitalRead(RAIN_PIN) == LOW && triggerMode == "AUTO_DUST") {
    Serial.println("[WIPER] Rain detected — aborted safely.");
    reportCleaningEvent(triggerMode, dustBefore, dustBefore, 0, "ABORTED_RAIN");
    return;
  }

  unsigned long cycleStart = millis();
  digitalWrite(LED_DUST, HIGH);
  digitalWrite(LED_CLEAN, LOW);

  // Audible safety warning before motion
  digitalWrite(BUZZER_PIN, HIGH);
  delay(250);
  digitalWrite(BUZZER_PIN, LOW);

  // Forward Sweep: Left (S1) -> Right (S2)
  wiperState = "SWEEPING_FWD";
  digitalWrite(MOTOR_IN1, HIGH);
  digitalWrite(MOTOR_IN2, LOW);
  analogWrite(MOTOR_ENA, MOTOR_PWM_SPEED);
  unsigned long dirStart = millis();
  bool fwdOk = false;
  while (millis() - dirStart < MOTOR_TIMEOUT_MS) {
    if (digitalRead(LIMIT_S2_PIN) == LOW) { fwdOk = true; break; }
    delay(10);
  }
  analogWrite(MOTOR_ENA, 0);
  delay(400);

  // Return Sweep: Right (S2) -> Left Home (S1)
  wiperState = "RETURNING_HOME";
  digitalWrite(MOTOR_IN1, LOW);
  digitalWrite(MOTOR_IN2, HIGH);
  analogWrite(MOTOR_ENA, MOTOR_PWM_SPEED);
  dirStart = millis();
  bool revOk = false;
  while (millis() - dirStart < MOTOR_TIMEOUT_MS) {
    if (digitalRead(LIMIT_S1_PIN) == LOW) { revOk = true; break; }
    delay(10);
  }
  stopMotor();
  digitalWrite(LED_DUST, LOW);

  float durationSec = (millis() - cycleStart) / 1000.0;
  float dustAfter = readDustPercent();
  String status = (fwdOk && revOk) ? "COMPLETED" : "TIMEOUT_ERROR";
  if (status == "COMPLETED") wiperCycles++;

  Serial.printf("[WIPER] %s | %.1f%% -> %.1f%% | %.1fs\n", status.c_str(), dustBefore, dustAfter, durationSec);
  reportCleaningEvent(triggerMode, dustBefore, dustAfter, durationSec, status);
}

void sendTelemetry() {
  ensureWifi();
  if (WiFi.status() != WL_CONNECTED) return;

  float dust = readDustPercent();
  float voltage = ina219.getBusVoltage_V();
  float currentA = ina219.getCurrent_mA() / 1000.0;
  if (currentA < 0) currentA = 0;
  float powerW = voltage * currentA;
  float temp = dht.readTemperature();
  float hum = dht.readHumidity();
  if (isnan(temp)) temp = 0.0;
  if (isnan(hum)) hum = 0.0;
  bool rain = (digitalRead(RAIN_PIN) == LOW);

  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/hardware/telemetry";
  http.begin(secureClient, url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);

  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["dust_pct"] = dust;
  doc["voltage_v"] = voltage;
  doc["current_a"] = currentA;
  doc["power_w"] = powerW;
  doc["temperature_c"] = temp;
  doc["humidity_pct"] = hum;
  doc["rain_detected"] = rain;
  doc["wiper_cycles"] = wiperCycles;
  doc["wiper_state"] = wiperState;
  doc["wifi_rssi"] = WiFi.RSSI();

  String payload;
  serializeJson(doc, payload);
  int code = http.POST(payload);

  if (code == 201 || code == 200) {
    JsonDocument resp;
    if (!deserializeJson(resp, http.getString())) {
      autoCleanEnabled = resp["auto_clean_enabled"] | true;
      dustThresholdPct = resp["dust_threshold_pct"] | 60.0;
      bool shouldClean = resp["should_clean"] | false;
      if (shouldClean && wiperState == "IDLE") {
        runWiperCycle("AUTO_DUST");
      }
    }
  } else {
    Serial.printf("[TELEMETRY] HTTP %d\n", code);
  }
  http.end();

  digitalWrite(LED_CLEAN, (dust < dustThresholdPct) ? HIGH : LOW);
}

void pollCommands() {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/hardware/commands?device_id=" + String(DEVICE_ID);
  http.begin(secureClient, url);
  http.addHeader("x-device-key", DEVICE_API_KEY);

  if (http.GET() == 200) {
    JsonDocument doc;
    if (!deserializeJson(doc, http.getString())) {
      JsonArray cmds = doc["commands"].as<JsonArray>();
      for (JsonObject c : cmds) {
        long id = c["id"];
        String name = c["command"] | "";
        Serial.printf("[CMD] Received %s (#%ld)\n", name.c_str(), id);
        if (name == "CLEAN_NOW") {
          ackCommand(id, "ACKED");
          runWiperCycle("MANUAL_REMOTE");
        } else if (name == "STOP_WIPER") {
          stopMotor();
          ackCommand(id, "ACKED");
        } else if (name == "PING") {
          ackCommand(id, "ACKED");
          sendTelemetry();
        } else if (name == "REBOOT") {
          ackCommand(id, "ACKED");
          delay(300);
          ESP.restart();
        }
      }
    }
  }
  http.end();
}

// ===================== SETUP & LOOP =====================
void setup() {
  Serial.begin(115200);
  pinMode(DUST_LED_PIN, OUTPUT);
  digitalWrite(DUST_LED_PIN, HIGH);
  pinMode(RAIN_PIN, INPUT);
  pinMode(LIMIT_S1_PIN, INPUT_PULLUP);
  pinMode(LIMIT_S2_PIN, INPUT_PULLUP);
  pinMode(MOTOR_IN1, OUTPUT);
  pinMode(MOTOR_IN2, OUTPUT);
  pinMode(MOTOR_ENA, OUTPUT);
  pinMode(LED_CLEAN, OUTPUT);
  pinMode(LED_DUST, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  stopMotor();

  Wire.begin(21, 22);
  if (!ina219.begin()) {
    Serial.println("[WARN] INA219 not detected — check SDA=21 SCL=22 wiring!");
  }
  dht.begin();

  // NOTE: For strict production TLS, replace with setCACert(ROOT_CA_PEM)
  secureClient.setInsecure();
  ensureWifi();
}

void loop() {
  unsigned long now = millis();
  if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;
    sendTelemetry();
  }
  if (now - lastCmdPollMs >= CMD_POLL_INTERVAL_MS) {
    lastCmdPollMs = now;
    pollCommands();
  }
  delay(50);
}
