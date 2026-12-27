# SolarClean PCB — Netlist & Wiring Guide (KiCad 9 / 10)

Board Size: **100.0 mm × 80.0 mm**, **2-Layer FR-4 (1.6 mm thickness)**, **1 oz copper**
Power Class Track Width: **0.8 mm** (`+12V_IN`, `+12V_BAT`, `+5V`, `GND`, `MOTOR_A`, `MOTOR_B`)
Signal Class Track Width: **0.3 mm** (all sensor/GPIO lines)

## Complete Net Table

| Net Name | Connected Pins | Purpose |
|---|---|---|
| `+12V_IN` | `J1.1`, `F1.1` | Raw 12V from solar charge controller / battery |
| `+12V_FUSED` | `F1.2`, `D1.A` | Overcurrent fused 12V rail |
| `+12V_BAT` | `D1.K`, `C1.+`, `U2.IN+`, `U3.12V` | Reverse-polarity protected 12V bus (powers buck & L298N motor driver) |
| `+5V` | `U2.OUT+`, `U1.5V`, `J2.1`, `C2.+`, `C3.1`, `BZ1.+` | Regulated 5V logic & dust sensor supply |
| `+3V3` | `U1.3V3`, `J3.1`, `J4.1`, `J5.1`, `R3.1`, `R4.1`, `R5.1` | Clean 3.3V sensor & pull-up rail |
| `GND` | Common star ground (`J1.2`, `U2.IN-/OUT-`, `U1.GND`, `U3.GND`, all sensors & LEDs) | Filled copper ground plane on `B.Cu` |
| `DUST_RAW` | `J2.2` → `R1.1` | GP2Y1010AU0F 0–5V analog dust signal |
| `DUST_ADC` | `R1.2`, `R2.1`, `U1.GPIO34` | Voltage-divided 0–3.3V safe ADC signal to ESP32 |
| `DUST_LED` | `U1.GPIO25` → `R6.1` → `J2.3` | Active-LOW 280µs IR LED trigger pulse |
| `I2C_SDA` | `U1.GPIO21`, `J3.3`, `R4.2` | INA219 voltage/current/power sensor data |
| `I2C_SCL` | `U1.GPIO22`, `J3.4`, `R5.2` | INA219 voltage/current/power sensor clock |
| `DHT_DATA` | `U1.GPIO4`, `J4.2`, `R3.2` | DHT22 temperature/humidity 1-wire data |
| `RAIN_DO` | `U1.GPIO32`, `J5.2` | Rain drop comparator digital output (LOW = wet) |
| `LIMIT_S1` | `U1.GPIO18`, `J6.1` | Left home micro limit switch (`INPUT_PULLUP`) |
| `LIMIT_S2` | `U1.GPIO19`, `J6.3` | Right end micro limit switch (`INPUT_PULLUP`) |
| `MOTOR_IN1` | `U1.GPIO26`, `U3.IN1` | L298N forward control (Left → Right) |
| `MOTOR_IN2` | `U1.GPIO27`, `U3.IN2` | L298N reverse control (Right → Left) |
| `MOTOR_ENA` | `U1.GPIO14`, `U3.ENA` | L298N PWM motor speed control |
| `MOTOR_A` | `U3.OUT1`, `J7.1` | 12V geared wiper motor terminal A |
| `MOTOR_B` | `U3.OUT2`, `J7.2` | 12V geared wiper motor terminal B |
| `LED_CLEAN` | `U1.GPIO23` → `R7.1` → `LED1.A` | Green LED ON when panel clean & online |
| `LED_DUST` | `U1.GPIO5` → `R8.1` → `LED2.A` | Amber LED ON when dust high / cleaning |
| `BUZZER` | `U1.GPIO13`, `BZ1.SIG` | Safety piezo beep before wiper moves |

## Important Safety Notes
1. **NEVER connect GP2Y1010AU0F `Vo` directly to ESP32 `GPIO34`!** The 10kΩ (`R1`) / 20kΩ (`R2`) divider protects the 3.3V ADC input.
2. **Use `INPUT_PULLUP`** in firmware for `GPIO18` (Limit S1) & `GPIO19` (Limit S2); connect each switch common pin to `GND` (`J6.2` and `J6.4`).
3. Keep the **ESP32 PCB antenna end** clear of top/bottom copper pour so Wi-Fi stays strong outdoors!
