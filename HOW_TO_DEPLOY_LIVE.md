# 🚀 Live Deployment Guide (Tanglish) — Supabase + GitHub + Render + KiCad 9/10 + ESP32

> **Important:** Indha app la **zero simulations** — ella readings, emails & cleaning events **real Supabase DB + real ESP32 hardware** la irundhu mattum varum!

---

## Step 1: KiCad 9 / 10 la Complete PCB Open Pannunga
1. **https://www.kicad.org/download/windows/** la irundhu **KiCad 9 or 10** download panni install pannunga.
2. KiCad open pannunga → **File → Open Project...**
3. Select pannunga: `c:\Users\swetha\.antigravity-ide\solar-pcb-cleaner\kicad\SolarClean_PCB.kicad_pro`
4. **`SolarClean_PCB.kicad_sch`** double-click panni full schematic paarunga (all symbols embedded — zero errors!).
5. **`SolarClean_PCB.kicad_pcb`** double-click panni **100mm × 80mm 2-layer PCB** paarunga:
   - Press **`B`** → Bottom copper `GND` zone fill aagum!
   - Click **View → 3D Viewer** (`Alt+3`) → 3D PCB board view!
   - Gerber export steps: `kicad/KICAD_GERBER_GUIDE.md`

---

## Step 2: Supabase Database Create Pannunga (Free)
1. **https://supabase.com** → Free account login → **New Project**.
2. Left menu → **SQL Editor** → **New Query**.
3. `database/schema.sql` file content full-ah copy panni paste pannunga → **`Run`** click pannunga!
4. Left menu → **Project Settings** → **API**:
   - Copy **`Project URL`** (`https://xxxx.supabase.co`)
   - Copy **`service_role` key** *(secret — GitHub la podathinga, Render la mattum podunga!)*

---

## Step 3: GitHub Repository Upload Pannunga
1. **https://github.com** → **`+`** → **New repository** → Name: `solarclean-pcb` → **Create**.
2. **uploading an existing file** click panni `solar-pcb-cleaner` folder ulla iruka ella files & folders upload pannunga (`.env` file mattum podathinga!).
3. **`Commit changes`** click pannunga.

---

## Step 4: Render (`onrender.com`) la LIVE Deploy Pannunga (Free!)
1. **https://render.com** → **Sign up with GitHub**.
2. **New +** → **Blueprint** *(or **Web Service**)*.
3. Unga `solarclean-pcb` repository select pannunga → `render.yaml` automatic ah detect aagum!
4. **Environment Variables** la fill pannunga:
   - `SUPABASE_URL` = Step 2 la copy panna URL
   - `SUPABASE_SERVICE_ROLE_KEY` = Step 2 la copy panna `service_role` key
   - `DEVICE_API_KEY` = Render automatic ah generate pannum *(copy panni ESP32 code la podunga!)*
   - **Real Continuous Email (Recommended for Render Free Tier — Resend):**
     - `RESEND_API_KEY` = `resend.com` free API key
     - `EMAIL_FROM` = `SolarClean <onboarding@resend.dev>`
     - `ALERT_TO_DEFAULT` = unga Gmail address
5. **Apply / Deploy** click pannunga → 2 minutes la unga live URL varum (e.g. `https://solarclean-pcb.onrender.com`)!
6. Andha link ah **Phone + Laptop** rendulayum open pannunga! Phone Chrome la **Add to Home Screen** click pannaa real app mari irukum.

---

## Step 5: Real ESP32 Hardware Connect Pannunga
1. Arduino IDE open panni libraries install pannunga:
   - `Adafruit INA219`
   - `DHT sensor library`
   - `ArduinoJson`
2. Open: `firmware/solar_cleaner_esp32/solar_cleaner_esp32.ino`
3. Top la iruka 4 lines edit pannunga:
   - `WIFI_SSID` & `WIFI_PASSWORD`
   - `API_BASE_URL` = unga Render live URL (`https://solarclean-pcb.onrender.com`)
   - `DEVICE_API_KEY` = Render Environment Variable la iruka exact same key
4. KiCad pin map (`kicad/NETLIST_AND_WIRING.md`) padi wire pannitu ESP32 ku **Upload** pannunga.
5. Serial Monitor open pannunga — 10 seconds la live real readings unga **Render Website + Phone + Supabase DB + Email** la varum!
