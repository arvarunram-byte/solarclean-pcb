# 🧠 SolarClean PCB — Permanent Project Memory & Decisions

> **Last Updated:** 2026-12-28
> **Repository:** https://github.com/arvarunram-byte/solarclean-pcb
> **Live Website (Phone + Laptop):** https://arvarunram-byte.github.io/solarclean-pcb/
> **Live Backend API (Supabase Edge):** https://iydpxrgouggyqkuzztea.supabase.co/functions/v1/solarclean-api/health
> **KiCad 9/10 Project ZIP:** https://arvarunram-byte.github.io/solarclean-pcb/SolarClean_PCB_KiCad9.zip
> **BOM PDF (2-Page A4, REV 2.0):** https://arvarunram-byte.github.io/solarclean-pcb/SolarClean_PCB_BOM_REV2.pdf

---

## 1. Confirmed Final Project Direction
- **Domain:** Solar Panel Maintenance & Custom Mixed-Technology Controller PCB (6th Semester / EEE / Publication & Patent track)
- **Strict Naming Rule:** Project titles MUST include **`PCB`** and MUST **NOT** mention `"ESP32"`.
- **Approved / Top Project Titles:**
  - *Primary Paper Title:* **Design and Development of a Self-Calibrating, Net-Energy-Aware Solar Panel Cleaning PCB Controller with Autonomous Fault Diagnostics**
  - *Short/Report Alternative 1:* **Design and Development of an Automated Solar Panel Cleaning PCB with Real-Time Health Monitoring and Alert System**
  - *Short/Report Alternative 2:* **Design and Development of a Smart Solar Care PCB for Autonomous Dust Removal and Cloud-Based Performance Tracking**
  - *Unique Short Brand Option:* **SunSweep PCB: Automated Dust Detection and Self-Cleaning Solar Panel Monitoring System**

---

## 2. Final Locked Feature Set (Easy + Unique + Publishable — Zero Water Mess!)

| # | Feature | Extra Cost | Status / Notes |
|---|---|---|---|
| **1** | **Automatic Dry Dust Cleaning** | ₹0 (included) | Optical dust sensor (`GP2Y1010AU0F`) + rain-safe wiper sweep + limit switches (`S1`, `S2`) |
| **2** | **Cloud Database + Continuous Email Alerts** | ₹0 (included) | Live **Supabase PostgreSQL** (`solarclean_*` tables) + continuous email alerts (`Resend` / `Brevo` HTTPS or `SMTP`) |
| **3 ⭐** | **Self-Calibrating Clean Baseline (`BH1750` Lux Sensor)** | **+₹100** | Shares existing **`J3` I2C header** (`SDA=GPIO21`, `SCL=GPIO22`, addr `0x23`; `INA219` is `0x40`). Auto-learns clean `k_clean = Power ÷ Lux` after every clean sweep — distinguishes **Clouds vs. Dust vs. Panel Aging** with NO second reference solar panel! |
| **4 ⭐** | **4-Gate Net-Energy Check + Self-Recovering Fault Codes (`E01–E05`)** | **₹0** | Pure lightweight firmware logic: cleans ONLY when ① real soiling loss (not cloud), ② net energy positive (`E_gain > α × E_wipe`), ③ thermal guard (`T < 45°C`), ④ rain DRY & battery safe (`V_bat >= 11.8V`). Includes current-signature jam detection with auto-reverse retry & fault alert email (`E01–E05`). |

*(Explicitly skipped: water pump / mist spray — kept 100% dry for reliability, zero leaks, and clean live demos.)*

---

## 3. Prior-Art Summary & Publication / Patent Strategy
- **What already exists separately in literature/patents:**
  - Predictive soiling / optimal scheduling using heavy ML (`CNN-LSTM-Attention`, `Azure Cloud ML`, `Markov Decision Processes`).
  - Individual automotive/solar wiper motor stall current cutoffs (`EP0803413A2`, `CN102490690B`).
  - Large utility-scale thermal shock / net-energy models.
- **Our Defensible Differentiator (The Gap):**
  - **Zero-ML, Edge-Light Closed-Loop Method** on a single compact **71.4% SMD mixed-technology PCB** (on-board cost ₹726, +₹100 `BH1750` = **₹826**).
  - Combines **Self-Calibrating Clean Baseline** (no 2nd reference panel) + **4-Gate Net-Energy Interlock** + **Unified `E01–E05` Fault Self-Recovery & Cloud Audit Trail** in one low-cost controller.
- **CRITICAL Patent Rule (Remember!):**
  - **File Provisional Patent (Indian Patent / College IPR Cell — Form 1 & Form 2) BEFORE publishing any paper or presenting publicly**, to avoid public-disclosure rejection!
  - Always perform a formal prior-art check via **Google Patents / InPASS** before filing.

### Planned Paper Graphs & Tables (Zero Extra Hardware!)
1. **Cloud vs. Dust Discrimination:** Shadow/cloudy test proving **0 false triggers** vs. real dust trigger.
2. **Before vs. After Power Recovery (%):** Real `ΔW` and `+%` gain logged in Supabase after every sweep.
3. **Fault Injection Test Table (`E01–E05`):**
   - `E01_WIPER_JAM` (current spike / limit-switch timeout → stop, short reverse, retry 1×, lockout + alert)
   - `E02_RAIN_PAUSE` (rain sensor LOW → safe pause)
   - `E03_LOW_BAT` (`V_bat < 11.4V` → lockout to preserve MCU/alerts)
   - `E04_PANEL_FAULT` (high lux, ~0A current → shading/open-circuit alert)
   - `E05_SENSOR_ERR` (DHT22 NaN / I2C disconnect → diagnostic alert)
4. **Comparison Table:** *Uncleaned vs. Fixed-Timer vs. Proposed 4-Gate Controller* (Net Wh/day!).

---

## 4. Hardware & KiCad 9/10 Design (REV 2.0)
- **Board:** `100.0 mm × 80.0 mm`, 2-Layer FR-4 (`1.6 mm`, `1 oz Cu`), Power tracks `0.8 mm`, Signal tracks `0.25 mm`, filled `B.Cu` `GND` zone.
- **Component Mix:** **20 SMD (`71.4%`, ₹592)** + **8 THT (`28.6%`, ₹134)** + 4× M3 mechanical mounting holes.
  - **On-Board PCB Total (REV 2.0):** **₹726**
  - **External Hardware + PCB Fab:** **₹4,375**
  - **Complete Prototype Grand Total:** **₹5,101** *(+₹100 when adding `BH1750` → **₹5,201** approx.)*
- **Note:** Open `kicad/SolarClean_PCB.kicad_pro` in KiCad 9 or 10 (`B` to refill GND zone, `Alt+3` for 3D Viewer).

---

## 5. Live Cloud Infrastructure (Zero Simulations!)
- **GitHub Pages (Live Frontend):** `https://arvarunram-byte.github.io/solarclean-pcb/`
  - Auto-deployed via `.github/workflows/pages.yml` from `./public`.
- **Supabase Project (Active, Mumbai `ap-south-1`):**
  - URL: `https://iydpxrgouggyqkuzztea.supabase.co`
  - Shared safely inside free-tier active project **`roz-budget`** (`iydpxrgouggyqkuzztea`) using dedicated conflict-free **`solarclean_*`** tables (all RLS enabled):
    - `public.solarclean_device_config`
    - `public.solarclean_sensor_logs`
    - `public.solarclean_cleaning_events`
    - `public.solarclean_email_logs`
    - `public.solarclean_device_commands`
- **Supabase Edge Function (Live HTTPS Backend):**
  - `solarclean-api` (`verify_jwt: false`, uses `x-device-key` auth for `/hardware/*` endpoints)
  - URL: `https://iydpxrgouggyqkuzztea.supabase.co/functions/v1/solarclean-api`
- **Pending Optional Secrets (for live ESP32 + live Gmail/Resend delivery):**
  - Add in Supabase Dashboard → Edge Functions → Secrets: `DEVICE_API_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`.

---

## 6. Confirmed Additional Features (Updated 2026-12-30)
1. **Dual Cleaning Mechanism:** Two-stage dual-edge cleaning assembly combining a replaceable **soft microfiber strip** (gently traps fine dry dust/pollen) and a heat-resistant **flexible silicone blade** (clears heavier grit and morning dew cleanly, streak-free and waterless).
2. **Intelligent Dust Accumulation Detection:** Smart sensing combining optical dust readings with power/sunlight trend checks and persistence verification so cleaning occurs only during genuine dust accumulation (avoiding wasted cycles during clouds, evening, or brief shadows).
3. **Safe Motor Control — Object Detection, Home-Park & Shutdown:** If any foreign object (stone, twig, leaf, debris) falls onto the wiper/rail, continuous wiping is **strictly prevented** to avoid scratching the solar glass. The controller detects the abnormal current spike/timeout, immediately stops forward travel, **reverses the wiper safely back to its starting (home) position (`S1`)**, **shuts down the motor (safe lockout)**, sounds the warning buzzer/LED, logs the fault in Supabase, and sends an instant alert email.

## 7. Pending Next Upgrades (On Request)
- [ ] Add `BH1750` columns (`lux`, `soiling_ratio`, `clean_baseline`, `net_gain_wh`, `fault_code`) to Supabase & Edge Function
- [ ] Upgrade live website UI with **4-Gate Status Card**, **Before/After % Recovery**, and **`E01–E05` Fault Diagnostics**
- [ ] Update ESP32 firmware with `BH1750` + self-calibrating baseline + 4-Gate check + jam reverse-retry
- [ ] Update `SolarClean_BOM_REV2.pdf` → `REV 3.0` (with `+₹100 BH1750`)
- [ ] Generate **1–2 Page HOD Approval + IPR Novelty Abstract PDF**
