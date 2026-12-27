(() => {
  "use strict";

  const ICONS = {
    dashboard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>`,
    mail: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>`,
    database: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>`,
    cpu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
    moon: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    sun: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>`,
    refresh: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>`,
    wiper: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 18h18"/><path d="M5 18 14 5"/></svg>`,
    dust: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="9" r="1.5"/><circle cx="15" cy="7" r="2"/><circle cx="17" cy="15" r="1.5"/><circle cx="9" cy="16" r="1.5"/></svg>`,
    zap: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    gauge: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`,
    activity: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
    temp: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>`
  };

  const TAB_META = {
    dashboard: ["Live Monitor", "Real-time ESP32 telemetry • Zero simulated data"],
    email: ["Email & Alerts", "Continuous server-side email alerts on Render"],
    database: ["Supabase DB", "Real PostgreSQL sensor, cleaning & command logs"],
    hardware: ["KiCad & ESP32", "KiCad 9/10 PCB files, ESP32 pin map & Render API"]
  };

  const state = {
    summary: null,
    activeDbTab: "sensor",
    configHydrated: false
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

  function toast(msg, type = "info") {
    const el = document.createElement("div");
    el.className = `toast ${type === "ok" ? "ok" : type === "err" ? "err" : ""}`;
    el.textContent = msg;
    $("toastStack").appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  function hydrateIcons() {
    document.querySelectorAll("[data-icon]").forEach(el => {
      const k = el.getAttribute("data-icon");
      if (ICONS[k]) el.innerHTML = ICONS[k];
    });
  }

  function buildSolarCells() {
    const g = $("solarCells");
    g.innerHTML = "";
    const cw = 512 / 8, ch = 162 / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("x", 64 + c * cw + 2);
        rect.setAttribute("y", 34 + r * ch + 2);
        rect.setAttribute("width", cw - 4);
        rect.setAttribute("height", ch - 4);
        rect.setAttribute("rx", 3);
        rect.setAttribute("fill", "#0c4a6e");
        rect.setAttribute("stroke", "#38bdf8");
        rect.setAttribute("stroke-opacity", "0.35");
        g.appendChild(rect);
      }
    }
    const rain = $("rainLayer");
    rain.innerHTML = "";
    for (let i = 0; i < 36; i++) {
      const x = 68 + ((i * 39) % 500);
      const y = 34 + ((i * 47) % 140);
      const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      l.setAttribute("x1", x); l.setAttribute("y1", y);
      l.setAttribute("x2", x - 7); l.setAttribute("y2", y + 18);
      l.setAttribute("stroke", "#bae6fd"); l.setAttribute("stroke-width", "1.5");
      rain.appendChild(l);
    }
  }

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("solarclean_theme", t);
    $("themeLabel").textContent = t === "dark" ? "Light Mode" : "Dark Mode";
    const ico = t === "dark" ? ICONS.sun : ICONS.moon;
    document.querySelector("#themeToggleDesktop [data-icon]").innerHTML = ico;
    document.querySelector("#themeToggleMobile [data-icon]").innerHTML = ico;
    drawChart();
  }

  function switchTab(id) {
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    $(`tab-${id}`).classList.add("active");
    document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("active", b.getAttribute("data-tab") === id));
    $("pageTitle").textContent = TAB_META[id][0];
    $("pageSubtitle").textContent = TAB_META[id][1];
    if (id === "database") loadDbTable(state.activeDbTab);
    if (id === "email") loadEmailLogs();
    if (id === "dashboard") setTimeout(drawChart, 40);
  }

  function adminHeaders() {
    const h = { "Content-Type": "application/json" };
    const pin = $("adminPinInput").value.trim();
    if (pin) h["x-admin-pin"] = pin;
    return h;
  }

  function agoText(ts) {
    if (!ts) return "Never";
    const sec = Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 1000));
    if (sec < 60) return `${sec}s ago`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    return new Date(ts).toLocaleString();
  }

  // ===================== LIVE API FETCH =====================
  async function loadSummary() {
    try {
      const res = await fetch("/api/dashboard/summary");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "API error");
      state.summary = data;
      renderSummary(data);
    } catch (err) {
      const isGhPages = location.hostname.endsWith("github.io");
      $("systemBanner").hidden = false;
      if (isGhPages) {
        $("systemBanner").innerHTML = "<b>Live Frontend Ready (GitHub Pages)!</b> Supabase tables (<code>solarclean_*</code>) are created at <code>iydpxrgouggyqkuzztea.supabase.co</code>. To activate live API, continuous email alerts &amp; ESP32 hardware control, click <a href=\"https://render.com/deploy?repo=https://github.com/arvarunram-byte/solarclean-pcb\" target=\"_blank\" rel=\"noopener\"><b>Deploy Backend on Render →</b></a>";
        $("sideDbDot").className = "dot dot-amber";
        $("sideDbText").textContent = "DB: Tables Ready (Render Needed)";
        $("sideMailText").textContent = "Email: Set on Render";
      } else {
        $("systemBanner").textContent = `Cannot reach backend API: ${err.message}. Check Render service logs and Supabase env vars.`;
      }
    }
  }

  function renderSummary(d) {
    const banner = $("systemBanner");
    if (!d.supabaseConfigured) {
      banner.hidden = false;
      banner.innerHTML = "<b>Setup Required:</b> Connect <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> in Render Environment Variables and run <code>database/schema.sql</code> in Supabase SQL Editor.";
    } else if (!d.latest) {
      banner.hidden = false;
      banner.innerHTML = "<b>Supabase Connected!</b> Waiting for real telemetry from your ESP32 PCB (<code>POST /api/hardware/telemetry</code>). Zero simulated data is shown.";
    } else {
      banner.hidden = true;
    }

    $("adminPinWrap").hidden = !d.adminPinRequired;

    // Sidebar & top connection badges
    $("sideDbDot").className = `dot ${d.supabaseConfigured ? "dot-green" : "dot-red"}`;
    $("sideDbText").textContent = d.supabaseConfigured ? "DB: Supabase Live" : "DB: Not Configured";
    $("sideHwDot").className = `dot ${d.hardwareOnline ? "dot-green" : "dot-gray"}`;
    $("sideHwText").textContent = d.hardwareOnline ? "ESP32: Online" : "ESP32: Offline";
    $("topHwDot").className = `dot ${d.hardwareOnline ? "dot-green" : "dot-gray"}`;
    $("topHwText").textContent = d.hardwareOnline ? "ESP32 Online" : "Waiting for ESP32";

    const mailOk = d.emailProvider !== "NONE";
    $("sideMailDot").className = `dot ${mailOk ? "dot-green" : "dot-amber"}`;
    $("sideMailText").textContent = `Email: ${d.emailProvider}`;
    $("emailProvChip").className = `status-chip ${mailOk ? "chip-online" : "chip-warn"}`;
    $("emailProvChip").textContent = mailOk ? `${d.emailProvider} READY` : "NOT CONFIGURED";

    // Stats
    $("stDb").textContent = d.supabaseConfigured ? "Connected" : "Not configured";
    $("stEmailProv").textContent = d.emailProvider;
    $("stReadings").textContent = d.stats.totalReadings;
    $("stCleans").textContent = d.stats.totalCleans;
    $("stEmails").textContent = d.stats.totalEmails;
    $("stPending").textContent = d.stats.pendingCommands;
    $("navDbCount").textContent = d.stats.totalReadings;
    $("lastRefreshTag").textContent = new Date().toLocaleTimeString();

    // Config hydrate once (so typing isn't overwritten during auto-refresh)
    if (d.config && !state.configHydrated) {
      $("cfgDeviceName").value = d.config.device_name || "";
      $("cfgThreshold").value = d.config.dust_threshold_pct ?? 60;
      $("cfgAutoClean").checked = Boolean(d.config.auto_clean_enabled);
      $("emRecipient").value = d.config.recipient_email || "";
      $("emInterval").value = String(d.config.email_interval_sec || 300);
      $("emEnabled").checked = Boolean(d.config.alerts_enabled);
      $("emPeriodic").checked = d.config.notify_periodic !== false;
      $("emHighDust").checked = d.config.notify_high_dust !== false;
      $("emCleanDone").checked = d.config.notify_clean_done !== false;
      $("emRain").checked = d.config.notify_rain !== false;
      state.configHydrated = true;
    }

    if (d.config) {
      $("autoModeTag").textContent = d.config.auto_clean_enabled ? "AUTO ON" : "AUTO OFF";
      $("navEmailBadge").textContent = d.config.alerts_enabled ? "ON" : "OFF";
      $("navEmailBadge").classList.toggle("on", Boolean(d.config.alerts_enabled));
      $("emLastSent").textContent = d.config.last_email_sent_at ? new Date(d.config.last_email_sent_at).toLocaleString() : "Never";
    }

    // Real sensor metrics
    const r = d.latest;
    const chip = $("panelStateChip");
    if (!r) {
      $("lastSeenText").textContent = "No hardware telemetry received yet";
      ["mDust", "mPower", "mVoltage", "mCurrent", "mTemp", "mCycles"].forEach(id => $(id).textContent = "--");
      $("mHum").textContent = "Humidity: --";
      $("mRain").textContent = "Rain: --";
      $("stRssi").textContent = "--";
      $("svgDustHud").textContent = "Dust: --";
      $("svgPowerHud").textContent = "Power: -- • -- V";
      $("dustOverlay").setAttribute("opacity", "0");
      $("rainLayer").setAttribute("opacity", "0");
      chip.className = "status-chip chip-offline";
      chip.textContent = "NO SIGNAL";
    } else {
      const thresh = Number(d.config?.dust_threshold_pct ?? 60);
      $("lastSeenText").textContent = `Device: ${r.device_id} • Last reading ${agoText(r.created_at)}`;
      $("mDust").textContent = `${r.dust_pct}%`;
      $("mDustSub").textContent = `Threshold: ${thresh}%`;
      $("mPower").textContent = `${r.power_w} W`;
      $("mVoltage").textContent = `${r.voltage_v} V`;
      $("mCurrent").textContent = `${r.current_a} A`;
      $("mTemp").textContent = `${r.temperature_c}°C`;
      $("mHum").textContent = `Humidity: ${r.humidity_pct}%`;
      $("mCycles").textContent = `${r.wiper_cycles}`;
      $("mRain").textContent = `Rain: ${r.rain_detected ? "DETECTED" : "DRY"}`;
      $("stRssi").textContent = r.wifi_rssi !== null ? `${r.wifi_rssi} dBm` : "--";
      $("svgDustHud").textContent = `Dust: ${r.dust_pct}%`;
      $("svgPowerHud").textContent = `${r.power_w} W • ${r.voltage_v} V`;
      $("dustOverlay").setAttribute("opacity", Math.min(0.72, (Number(r.dust_pct) / 100) * 0.72).toFixed(2));
      $("rainLayer").setAttribute("opacity", r.rain_detected ? "0.75" : "0");

      if (!d.hardwareOnline) {
        chip.className = "status-chip chip-offline";
        chip.textContent = "OFFLINE (STALE)";
      } else if (r.wiper_state && r.wiper_state !== "IDLE") {
        chip.className = "status-chip chip-clean";
        chip.textContent = r.wiper_state;
      } else if (r.rain_detected) {
        chip.className = "status-chip chip-clean";
        chip.textContent = "RAIN PAUSE";
      } else if (Number(r.dust_pct) >= thresh) {
        chip.className = "status-chip chip-danger";
        chip.textContent = "DUST HIGH";
      } else {
        chip.className = "status-chip chip-online";
        chip.textContent = "OPTIMAL";
      }
    }

    drawChart();
  }

  function drawChart() {
    const canvas = $("trendChart");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = 220;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const grid = dark ? "rgba(148,163,184,0.16)" : "rgba(15,23,42,0.08)";
    const muted = dark ? "#94a3b8" : "#64748b";
    ctx.clearRect(0, 0, w, h);

    const pts = state.summary?.history || [];
    if (pts.length < 2) {
      ctx.fillStyle = muted;
      ctx.font = "13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Waiting for at least 2 real ESP32 readings from Supabase...", w / 2, h / 2);
      return;
    }

    const pad = { top: 18, right: 16, bottom: 26, left: 36 };
    const cw = w - pad.left - pad.right, ch = h - pad.top - pad.bottom;
    const maxVal = Math.max(100, ...pts.map(p => Math.max(Number(p.dust_pct), Number(p.power_w))));

    ctx.strokeStyle = grid;
    ctx.fillStyle = muted;
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      const val = Math.round((maxVal / 4) * i);
      const y = pad.top + ch - (i / 4) * ch;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
      ctx.fillText(val, pad.left - 6, y + 4);
    }

    const plot = (key, color) => {
      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = pad.left + (i / (pts.length - 1)) * cw;
        const y = pad.top + ch - (Number(p[key]) / maxVal) * ch;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineJoin = "round"; ctx.stroke();
    };
    plot("power_w", "#0284c7");
    plot("dust_pct", "#f59e0b");

    ctx.fillStyle = muted; ctx.textAlign = "left";
    ctx.fillText(new Date(pts[0].created_at).toLocaleTimeString(), pad.left, h - 7);
    ctx.textAlign = "right";
    ctx.fillText(new Date(pts[pts.length - 1].created_at).toLocaleTimeString(), w - pad.right, h - 7);
  }

  // ===================== SAVE CONFIG & COMMANDS =====================
  async function saveConfig() {
    const payload = {
      device_name: $("cfgDeviceName").value.trim() || "SolarClean-ESP32-01",
      dust_threshold_pct: Number($("cfgThreshold").value || 60),
      auto_clean_enabled: $("cfgAutoClean").checked,
      recipient_email: $("emRecipient").value.trim(),
      email_interval_sec: Number($("emInterval").value || 300),
      alerts_enabled: $("emEnabled").checked,
      notify_periodic: $("emPeriodic").checked,
      notify_high_dust: $("emHighDust").checked,
      notify_clean_done: $("emCleanDone").checked,
      notify_rain: $("emRain").checked
    };
    try {
      const res = await fetch("/api/config", { method: "PUT", headers: adminHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      toast("Settings saved to Supabase!", "ok");
      state.configHydrated = false;
      loadSummary();
    } catch (err) {
      toast(err.message, "err");
    }
  }

  async function sendDeviceCommand(command) {
    try {
      const res = await fetch("/api/device/command", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ command })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Command failed");
      toast(`Queued ${command} in Supabase for ESP32!`, "ok");
      loadSummary();
    } catch (err) {
      toast(err.message, "err");
    }
  }

  async function sendTestEmail() {
    try {
      const res = await fetch("/api/alerts/test", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ recipient_email: $("emRecipient").value.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test failed");
      toast(
        data.status === "SENT" ? `Real email SENT via ${data.provider}!` : `Status: ${data.status} — ${data.errorMessage || ""}`,
        data.status === "SENT" ? "ok" : "err"
      );
      loadEmailLogs();
    } catch (err) {
      toast(err.message, "err");
    }
  }

  // ===================== TABLES =====================
  async function loadEmailLogs() {
    try {
      const res = await fetch("/api/logs?type=email&limit=40");
      const data = await res.json();
      if (!res.ok) {
        $("emailLogBody").innerHTML = `<tr><td colspan="7" class="empty-cell">${esc(data.error)}</td></tr>`;
        return;
      }
      const rows = data.rows || [];
      if (rows.length === 0) {
        $("emailLogBody").innerHTML = `<tr><td colspan="7" class="empty-cell">No email delivery logs yet.</td></tr>`;
        return;
      }
      $("emailLogBody").innerHTML = rows.map(r => `<tr>
        <td>${new Date(r.created_at).toLocaleString()}</td>
        <td>${esc(r.recipient_email)}</td>
        <td><code>${esc(r.trigger_reason)}</code></td>
        <td>${esc(r.provider)}</td>
        <td>${esc(r.subject)}</td>
        <td><span class="status-chip ${r.status === "SENT" ? "chip-online" : "chip-danger"}">${esc(r.status)}</span></td>
        <td>${esc(r.error_message || "—")}</td>
      </tr>`).join("");
    } catch (err) {
      $("emailLogBody").innerHTML = `<tr><td colspan="7" class="empty-cell">${esc(err.message)}</td></tr>`;
    }
  }

  async function loadDbTable(type) {
    const head = $("dbTableHead"), body = $("dbTableBody");
    const cols = {
      sensor: ["created_at", "device_id", "dust_pct", "power_w", "voltage_v", "current_a", "temperature_c", "rain_detected", "wiper_cycles"],
      cleaning: ["created_at", "device_id", "trigger_mode", "dust_before", "dust_after", "duration_sec", "status"],
      email: ["created_at", "recipient_email", "trigger_reason", "provider", "status", "error_message"],
      commands: ["created_at", "device_id", "command", "status", "acked_at", "note"]
    }[type];
    head.innerHTML = `<tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr>`;
    body.innerHTML = `<tr><td colspan="${cols.length}" class="empty-cell">Loading real rows from Supabase...</td></tr>`;

    try {
      const res = await fetch(`/api/logs?type=${type}&limit=60`);
      const data = await res.json();
      if (!res.ok) {
        body.innerHTML = `<tr><td colspan="${cols.length}" class="empty-cell">${esc(data.error)}</td></tr>`;
        return;
      }
      const rows = data.rows || [];
      if (rows.length === 0) {
        body.innerHTML = `<tr><td colspan="${cols.length}" class="empty-cell">Table is empty (no fake data seeded).</td></tr>`;
        return;
      }
      body.innerHTML = rows.map(r => `<tr>${cols.map(c => {
        const val = r[c];
        return `<td>${c.endsWith("_at") && val ? new Date(val).toLocaleString() : esc(val ?? "—")}</td>`;
      }).join("")}</tr>`).join("");
    } catch (err) {
      body.innerHTML = `<tr><td colspan="${cols.length}" class="empty-cell">${esc(err.message)}</td></tr>`;
    }
  }

  // ===================== EVENTS & INIT =====================
  function bindEvents() {
    document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => switchTab(b.getAttribute("data-tab"))));
    const toggleTheme = () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
    $("themeToggleDesktop").addEventListener("click", toggleTheme);
    $("themeToggleMobile").addEventListener("click", toggleTheme);
    $("btnRefreshNow").addEventListener("click", () => { loadSummary(); toast("Refreshed from Supabase", "ok"); });
    $("btnSaveQuickConfig").addEventListener("click", saveConfig);
    $("btnSaveEmailCfg").addEventListener("click", saveConfig);
    $("btnSendTestEmail").addEventListener("click", sendTestEmail);
    $("btnReloadEmailLogs").addEventListener("click", loadEmailLogs);
    $("btnRefreshDb").addEventListener("click", () => loadDbTable(state.activeDbTab));
    $("btnCmdClean").addEventListener("click", () => sendDeviceCommand("CLEAN_NOW"));
    $("btnCmdStop").addEventListener("click", () => sendDeviceCommand("STOP_WIPER"));
    $("btnCmdPing").addEventListener("click", () => sendDeviceCommand("PING"));

    $("dbTabs").querySelectorAll(".pill-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        $("dbTabs").querySelectorAll(".pill-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        state.activeDbTab = tab.getAttribute("data-db");
        loadDbTable(state.activeDbTab);
      });
    });

    window.addEventListener("resize", () => {
      if ($("tab-dashboard").classList.contains("active")) drawChart();
    });
  }

  function init() {
    hydrateIcons();
    buildSolarCells();
    bindEvents();
    applyTheme(localStorage.getItem("solarclean_theme") || "light");
    loadSummary();
    setInterval(loadSummary, 5000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
