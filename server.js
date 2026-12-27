"use strict";

require("dotenv").config();
const crypto = require("crypto");
const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = Number(process.env.PORT || 10000);
const DEVICE_ONLINE_WINDOW_MS = 90 * 1000; // Consider ESP32 online if telemetry arrived within 90s

// ===================== SUPABASE CLIENT =====================
const SUPABASE_URL = (process.env.SUPABASE_URL || "").trim();
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

const supabase = supabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

// ===================== EMAIL PROVIDER DETECTION =====================
const EMAIL_FROM = (process.env.EMAIL_FROM || "").trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || "").trim();
const BREVO_API_KEY = (process.env.BREVO_API_KEY || "").trim();
const SMTP_USER = (process.env.SMTP_USER || "").trim();
const SMTP_PASS = (process.env.SMTP_PASS || "").trim();
const ALERT_TO_DEFAULT = (process.env.ALERT_TO_DEFAULT || "").trim();

const smtpTransporter =
  SMTP_USER && SMTP_PASS
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: SMTP_USER, pass: SMTP_PASS }
      })
    : null;

function getEmailProvider() {
  if (RESEND_API_KEY && EMAIL_FROM) return "RESEND";
  if (BREVO_API_KEY && EMAIL_FROM) return "BREVO";
  if (smtpTransporter) return "GMAIL_SMTP";
  return "NONE";
}

// ===================== MIDDLEWARE =====================
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"]
      }
    }
  })
);
app.use(cors());
app.use(express.json({ limit: "256kb" }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false
});
app.use("/api/", apiLimiter);

// Serve production frontend (Phone + Laptop responsive UI)
app.use(express.static(path.join(__dirname, "public")));

// ===================== AUTH HELPERS =====================
function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""));
  const bufB = Buffer.from(String(b || ""));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireSupabase(res) {
  if (!supabase) {
    res.status(503).json({
      error: "Supabase is not configured on this server.",
      hint: "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Render Environment Variables and run database/schema.sql."
    });
    return false;
  }
  return true;
}

function requireDeviceKey(req, res, next) {
  const expected = (process.env.DEVICE_API_KEY || "").trim();
  if (!expected) {
    return res.status(503).json({
      error: "DEVICE_API_KEY is not configured on the server."
    });
  }
  const provided = req.get("x-device-key") || "";
  if (!safeEqual(provided, expected)) {
    return res.status(401).json({ error: "Invalid device API key." });
  }
  next();
}

function requireAdminPinIfSet(req, res, next) {
  const pin = (process.env.ADMIN_PIN || "").trim();
  if (!pin) return next(); // Optional PIN protection
  const provided = req.get("x-admin-pin") || req.body?.adminPin || "";
  if (!safeEqual(provided, pin)) {
    return res.status(401).json({ error: "Invalid Admin PIN." });
  }
  next();
}

// ===================== DB HELPERS =====================
async function getConfig() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("solarclean_device_config")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const { data: inserted, error: insErr } = await supabase
      .from("solarclean_device_config")
      .insert({
        id: 1,
        recipient_email: ALERT_TO_DEFAULT || ""
      })
      .select()
      .single();
    if (insErr) throw insErr;
    return inserted;
  }
  return data;
}

async function getLatestReading() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("solarclean_sensor_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// ===================== REAL EMAIL DISPATCHER =====================
function parseFromAddress(raw) {
  const m = raw.match(/^(.*?)<([^>]+)>$/);
  if (m) return { name: m[1].trim(), email: m[2].trim() };
  return { name: "SolarClean PCB", email: raw };
}

async function sendRealEmail({ to, subject, text, reason }) {
  const provider = getEmailProvider();
  let status = "NOT_CONFIGURED";
  let errorMessage = null;

  if (!to || !to.includes("@")) {
    status = "FAILED";
    errorMessage = "Recipient email address is missing or invalid.";
  } else if (provider === "RESEND") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`
        },
        body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, text })
      });
      if (res.ok) {
        status = "SENT";
      } else {
        status = "FAILED";
        errorMessage = `Resend HTTP ${res.status}: ${await res.text()}`;
      }
    } catch (err) {
      status = "FAILED";
      errorMessage = err.message;
    }
  } else if (provider === "BREVO") {
    try {
      const sender = parseFromAddress(EMAIL_FROM);
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": BREVO_API_KEY
        },
        body: JSON.stringify({
          sender,
          to: [{ email: to }],
          subject,
          textContent: text
        })
      });
      if (res.ok) {
        status = "SENT";
      } else {
        status = "FAILED";
        errorMessage = `Brevo HTTP ${res.status}: ${await res.text()}`;
      }
    } catch (err) {
      status = "FAILED";
      errorMessage = err.message;
    }
  } else if (provider === "GMAIL_SMTP") {
    try {
      await smtpTransporter.sendMail({
        from: EMAIL_FROM || `"SolarClean PCB" <${SMTP_USER}>`,
        to,
        subject,
        text
      });
      status = "SENT";
    } catch (err) {
      status = "FAILED";
      errorMessage = err.message;
    }
  } else {
    errorMessage = "No email provider configured (set RESEND_API_KEY, BREVO_API_KEY, or SMTP_USER/SMTP_PASS).";
  }

  if (supabase) {
    await supabase.from("solarclean_email_logs").insert({
      recipient_email: to || "unset",
      trigger_reason: reason,
      provider,
      subject,
      status,
      error_message: errorMessage
    });
    if (status === "SENT") {
      await supabase
        .from("solarclean_device_config")
        .update({ last_email_sent_at: new Date().toISOString() })
        .eq("id", 1);
    }
  }

  return { status, provider, errorMessage };
}

function formatReportBody(cfg, latest, reason, extraNote = "") {
  const lines = [
    `SolarClean PCB — Live Hardware Alert`,
    `Reason: ${reason}`,
    extraNote ? `Details: ${extraNote}` : null,
    `Device: ${cfg?.device_name || "SolarClean-ESP32-01"}`,
    `------------------------------------------`
  ];
  if (latest) {
    lines.push(
      `Dust Level      : ${latest.dust_pct}% (Threshold: ${cfg?.dust_threshold_pct ?? 60}%)`,
      `Solar Power     : ${latest.power_w} W`,
      `Voltage         : ${latest.voltage_v} V`,
      `Current         : ${latest.current_a} A`,
      `Temperature     : ${latest.temperature_c} °C`,
      `Humidity        : ${latest.humidity_pct}%`,
      `Rain Detected   : ${latest.rain_detected ? "YES (Wiper Paused)" : "NO"}`,
      `Wiper Cycles    : ${latest.wiper_cycles}`,
      `Wiper State     : ${latest.wiper_state}`,
      `Reading Time    : ${new Date(latest.created_at).toLocaleString()}`
    );
  } else {
    lines.push("No hardware telemetry received yet. Power on your ESP32 board.");
  }
  lines.push(`------------------------------------------`, `Timestamp: ${new Date().toLocaleString()}`);
  return lines.filter(Boolean).join("\n");
}

// ===================== IN-MEMORY COOLDOWNS =====================
let lastHighDustAlertMs = 0;
let lastRainAlertMs = 0;

// ===================== HEALTH CHECK (RENDER) =====================
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "solarclean-pcb",
    supabaseConfigured,
    emailProvider: getEmailProvider(),
    deviceKeyConfigured: Boolean((process.env.DEVICE_API_KEY || "").trim()),
    adminPinRequired: Boolean((process.env.ADMIN_PIN || "").trim()),
    uptimeSec: Math.round(process.uptime())
  });
});

// ===================== PUBLIC DASHBOARD SUMMARY =====================
app.get("/api/dashboard/summary", async (_req, res) => {
  if (!supabaseConfigured) {
    return res.json({
      supabaseConfigured: false,
      emailProvider: getEmailProvider(),
      adminPinRequired: Boolean((process.env.ADMIN_PIN || "").trim()),
      hardwareOnline: false,
      config: null,
      latest: null,
      history: [],
      stats: { totalReadings: 0, totalCleans: 0, totalEmails: 0, pendingCommands: 0 }
    });
  }

  try {
    const [cfg, latest, histRes, cleansRes, emailsRes, cmdRes, sensorCountRes] = await Promise.all([
      getConfig(),
      getLatestReading(),
      supabase
        .from("solarclean_sensor_logs")
        .select("created_at,dust_pct,power_w,voltage_v,current_a,temperature_c")
        .order("created_at", { ascending: false })
        .limit(40),
      supabase.from("solarclean_cleaning_events").select("id", { count: "exact", head: true }),
      supabase.from("solarclean_email_logs").select("id", { count: "exact", head: true }),
      supabase
        .from("solarclean_device_commands")
        .select("id", { count: "exact", head: true })
        .eq("status", "PENDING"),
      supabase.from("solarclean_sensor_logs").select("id", { count: "exact", head: true })
    ]);

    const lastSeenMs = latest ? new Date(latest.created_at).getTime() : 0;
    const hardwareOnline = Boolean(latest && Date.now() - lastSeenMs <= DEVICE_ONLINE_WINDOW_MS);

    res.json({
      supabaseConfigured: true,
      emailProvider: getEmailProvider(),
      adminPinRequired: Boolean((process.env.ADMIN_PIN || "").trim()),
      hardwareOnline,
      lastSeenMs: lastSeenMs || null,
      config: cfg,
      latest,
      history: (histRes.data || []).reverse(),
      stats: {
        totalReadings: sensorCountRes.count || 0,
        totalCleans: cleansRes.count || 0,
        totalEmails: emailsRes.count || 0,
        pendingCommands: cmdRes.count || 0
      }
    });
  } catch (err) {
    console.error("[SUMMARY ERROR]", err.message);
    res.status(500).json({ error: "Database query failed.", details: err.message });
  }
});

// ===================== LOGS & CSV EXPORT =====================
app.get("/api/logs", async (req, res) => {
  if (!requireSupabase(res)) return;
  const type = String(req.query.type || "sensor");
  const limit = Math.min(200, Math.max(10, Number(req.query.limit || 60)));

  try {
    let table = "solarclean_sensor_logs";
    if (type === "cleaning") table = "solarclean_cleaning_events";
    else if (type === "email") table = "solarclean_email_logs";
    else if (type === "commands") table = "solarclean_device_commands";

    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    res.json({ type, rows: data || [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/export/csv", async (_req, res) => {
  if (!requireSupabase(res)) return;
  try {
    const { data, error } = await supabase
      .from("solarclean_sensor_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;

    const header = [
      "id", "created_at", "device_id", "dust_pct", "power_w",
      "voltage_v", "current_a", "temperature_c", "humidity_pct",
      "rain_detected", "wiper_cycles", "wiper_state", "wifi_rssi"
    ];
    const rows = (data || []).map(r => header.map(k => r[k] ?? "").join(","));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="solarclean_real_logs_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send([header.join(","), ...rows].join("\n"));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== CONFIG & ALERTS =====================
app.put("/api/config", requireAdminPinIfSet, async (req, res) => {
  if (!requireSupabase(res)) return;
  const b = req.body || {};

  const intervalSec = Number(b.email_interval_sec ?? 300);
  const threshold = Number(b.dust_threshold_pct ?? 60);
  if (Number.isNaN(intervalSec) || intervalSec < 30 || intervalSec > 86400) {
    return res.status(400).json({ error: "email_interval_sec must be between 30 and 86400." });
  }
  if (Number.isNaN(threshold) || threshold < 15 || threshold > 95) {
    return res.status(400).json({ error: "dust_threshold_pct must be between 15 and 95." });
  }

  try {
    const update = {
      updated_at: new Date().toISOString(),
      device_name: String(b.device_name || "SolarClean-ESP32-01").slice(0, 64),
      recipient_email: String(b.recipient_email || "").trim().slice(0, 160),
      email_interval_sec: Math.round(intervalSec),
      alerts_enabled: Boolean(b.alerts_enabled),
      notify_periodic: b.notify_periodic !== false,
      notify_high_dust: b.notify_high_dust !== false,
      notify_clean_done: b.notify_clean_done !== false,
      notify_rain: b.notify_rain !== false,
      auto_clean_enabled: b.auto_clean_enabled !== false,
      dust_threshold_pct: threshold
    };

    const { data, error } = await supabase
      .from("solarclean_device_config")
      .upsert({ id: 1, ...update })
      .select()
      .single();
    if (error) throw error;
    res.json({ ok: true, config: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/alerts/test", requireAdminPinIfSet, async (req, res) => {
  if (!requireSupabase(res)) return;
  try {
    const cfg = await getConfig();
    const to = String(req.body?.recipient_email || cfg.recipient_email || "").trim();
    if (!to || !to.includes("@")) {
      return res.status(400).json({ error: "Save a valid recipient email first." });
    }
    const latest = await getLatestReading();
    const subject = `[SolarClean PCB] Test Alert — Live System Check`;
    const text = formatReportBody(cfg, latest, "TEST_ALERT", "Manual verification email from SolarClean live dashboard.");
    const result = await sendRealEmail({ to, subject, text, reason: "TEST_ALERT" });
    res.json({ ok: result.status === "SENT", ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== REMOTE COMMANDS (WEB -> ESP32) =====================
app.post("/api/device/command", requireAdminPinIfSet, async (req, res) => {
  if (!requireSupabase(res)) return;
  const cmd = String(req.body?.command || "").toUpperCase();
  const allowed = ["CLEAN_NOW", "STOP_WIPER", "REBOOT", "PING"];
  if (!allowed.includes(cmd)) {
    return res.status(400).json({ error: `Invalid command. Allowed: ${allowed.join(", ")}` });
  }
  try {
    const { data, error } = await supabase
      .from("solarclean_device_commands")
      .insert({
        device_id: String(req.body?.device_id || "ESP32-01").slice(0, 64),
        command: cmd,
        status: "PENDING",
        note: String(req.body?.note || "Sent from live web dashboard").slice(0, 200)
      })
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ ok: true, command: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================== HARDWARE API (ESP32 <-> RENDER) =====================
app.post("/api/hardware/telemetry", requireDeviceKey, async (req, res) => {
  if (!requireSupabase(res)) return;
  const b = req.body || {};
  const dust = Number(b.dust_pct);
  const voltage = Number(b.voltage_v);
  const current = Number(b.current_a);
  const power = Number.isFinite(Number(b.power_w)) ? Number(b.power_w) : +(voltage * current).toFixed(2);
  const temp = Number(b.temperature_c);

  if ([dust, voltage, current, temp].some(v => !Number.isFinite(v))) {
    return res.status(400).json({
      error: "dust_pct, voltage_v, current_a, and temperature_c must be valid numbers."
    });
  }

  try {
    const row = {
      device_id: String(b.device_id || "ESP32-01").slice(0, 64),
      dust_pct: Math.min(100, Math.max(0, +dust.toFixed(2))),
      power_w: Math.max(0, +power.toFixed(2)),
      voltage_v: Math.max(0, +voltage.toFixed(2)),
      current_a: Math.max(0, +current.toFixed(3)),
      temperature_c: +temp.toFixed(2),
      humidity_pct: Number.isFinite(Number(b.humidity_pct)) ? +Number(b.humidity_pct).toFixed(2) : 0,
      rain_detected: Boolean(b.rain_detected),
      wiper_cycles: Number.isFinite(Number(b.wiper_cycles)) ? Math.max(0, Math.round(Number(b.wiper_cycles))) : 0,
      wiper_state: String(b.wiper_state || "IDLE").slice(0, 32),
      wifi_rssi: Number.isFinite(Number(b.wifi_rssi)) ? Math.round(Number(b.wifi_rssi)) : null
    };

    const { error } = await supabase.from("solarclean_sensor_logs").insert(row);
    if (error) throw error;

    const cfg = await getConfig();
    const highDust = row.dust_pct >= Number(cfg.dust_threshold_pct);
    const shouldClean = Boolean(cfg.auto_clean_enabled && highDust && !row.rain_detected);

    // Trigger High Dust Email (10-min cooldown)
    if (cfg.alerts_enabled && cfg.notify_high_dust && highDust && Date.now() - lastHighDustAlertMs > 600000) {
      lastHighDustAlertMs = Date.now();
      sendRealEmail({
        to: cfg.recipient_email,
        subject: `[SolarClean PCB] HIGH DUST ALERT (${row.dust_pct}%)`,
        text: formatReportBody(cfg, { ...row, created_at: new Date().toISOString() }, "HIGH_DUST_ALERT", shouldClean ? "Auto-wiper command authorized." : "Auto-clean disabled or rain detected."),
        reason: "HIGH_DUST_ALERT"
      }).catch(e => console.error("[EMAIL ERR]", e.message));
    }

    // Trigger Rain Alert (30-min cooldown)
    if (cfg.alerts_enabled && cfg.notify_rain && row.rain_detected && Date.now() - lastRainAlertMs > 1800000) {
      lastRainAlertMs = Date.now();
      sendRealEmail({
        to: cfg.recipient_email,
        subject: `[SolarClean PCB] Rain Detected — Wiper Paused`,
        text: formatReportBody(cfg, { ...row, created_at: new Date().toISOString() }, "RAIN_DETECTED", "Automatic cleaning paused safely during rain."),
        reason: "RAIN_DETECTED"
      }).catch(e => console.error("[EMAIL ERR]", e.message));
    }

    res.status(201).json({
      ok: true,
      should_clean: shouldClean,
      auto_clean_enabled: cfg.auto_clean_enabled,
      dust_threshold_pct: Number(cfg.dust_threshold_pct)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/hardware/cleaning-event", requireDeviceKey, async (req, res) => {
  if (!requireSupabase(res)) return;
  const b = req.body || {};
  try {
    const row = {
      device_id: String(b.device_id || "ESP32-01").slice(0, 64),
      trigger_mode: ["AUTO_DUST", "MANUAL_REMOTE", "MANUAL_LOCAL"].includes(b.trigger_mode)
        ? b.trigger_mode
        : "AUTO_DUST",
      dust_before: Number(b.dust_before || 0),
      dust_after: Number(b.dust_after || 0),
      duration_sec: Number(b.duration_sec || 0),
      status: ["COMPLETED", "ABORTED_RAIN", "TIMEOUT_ERROR"].includes(b.status)
        ? b.status
        : "COMPLETED"
    };
    const { error } = await supabase.from("solarclean_cleaning_events").insert(row);
    if (error) throw error;

    const cfg = await getConfig();
    if (cfg.alerts_enabled && cfg.notify_clean_done && cfg.recipient_email) {
      const latest = await getLatestReading();
      sendRealEmail({
        to: cfg.recipient_email,
        subject: `[SolarClean PCB] Cleaning ${row.status} (${row.dust_before}% → ${row.dust_after}%)`,
        text: formatReportBody(cfg, latest, "CLEANING_EVENT", `Mode: ${row.trigger_mode}, Duration: ${row.duration_sec}s, Dust: ${row.dust_before}% -> ${row.dust_after}%`),
        reason: "CLEANING_DONE"
      }).catch(e => console.error("[EMAIL ERR]", e.message));
    }

    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/hardware/commands", requireDeviceKey, async (req, res) => {
  if (!requireSupabase(res)) return;
  const deviceId = String(req.query.device_id || "ESP32-01");
  try {
    const { data, error } = await supabase
      .from("solarclean_device_commands")
      .select("id, command, created_at, note")
      .eq("device_id", deviceId)
      .eq("status", "PENDING")
      .order("created_at", { ascending: true })
      .limit(5);
    if (error) throw error;
    res.json({ ok: true, commands: data || [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/hardware/commands/:id/ack", requireDeviceKey, async (req, res) => {
  if (!requireSupabase(res)) return;
  const id = Number(req.params.id);
  const status = req.body?.status === "FAILED" ? "FAILED" : "ACKED";
  try {
    const { error } = await supabase
      .from("solarclean_device_commands")
      .update({ status, acked_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback SPA routing
app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ===================== CONTINUOUS EMAIL SCHEDULER (TASK 1) =====================
setInterval(async () => {
  if (!supabase || getEmailProvider() === "NONE") return;
  try {
    const cfg = await getConfig();
    if (!cfg || !cfg.alerts_enabled || !cfg.notify_periodic || !cfg.recipient_email) return;

    const lastMs = cfg.last_email_sent_at ? new Date(cfg.last_email_sent_at).getTime() : 0;
    const dueMs = Number(cfg.email_interval_sec || 300) * 1000;
    if (Date.now() - lastMs < dueMs) return;

    const latest = await getLatestReading();
    const subject = latest
      ? `[SolarClean PCB] Live Report — Dust ${latest.dust_pct}% | ${latest.power_w} W`
      : `[SolarClean PCB] Live Report — Waiting for ESP32`;
    const text = formatReportBody(cfg, latest, "PERIODIC_REPORT", "Scheduled continuous status email from Render server.");
    await sendRealEmail({ to: cfg.recipient_email, subject, text, reason: "PERIODIC_REPORT" });
  } catch (err) {
    console.error("[SCHEDULER ERROR]", err.message);
  }
}, 20000); // Check every 20 seconds

// ===================== START SERVER =====================
app.listen(PORT, () => {
  console.log(`SolarClean PCB Live Server running on port ${PORT}`);
  console.log(`Supabase: ${supabaseConfigured ? "CONFIGURED" : "NOT CONFIGURED"}`);
  console.log(`Email Provider: ${getEmailProvider()}`);
});
