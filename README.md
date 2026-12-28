# ☀️ SolarClean PCB — Real-Time Production System

**Zero-Simulation**, full-stack **Solar Panel Automatic Dust Cleaner** built with:
- **KiCad 9 / KiCad 10** complete schematic & 2-layer PCB (`100mm × 80mm` FR-4)
- **Supabase PostgreSQL** cloud database (`database/schema.sql`)
- **Node.js + Express** live backend & responsive web app (`onrender.com` ready via `render.yaml`)
- **Real Continuous Email Alerts** (Resend HTTPS / Brevo HTTPS / Gmail SMTP)
- **ESP32-WROOM-32** hardware firmware talking securely over HTTPS (`firmware/solar_cleaner_esp32/`)

---

- **Live Website (Phone + Laptop):** https://arvarunram-byte.github.io/solarclean-pcb/
- **Project Memory & Locked Decisions (Titles, Novelty, Patent Plan, BOM & Roadmap):** [`PROJECT_MEMORY.md`](PROJECT_MEMORY.md)
- **KiCad 9/10 Project ZIP:** https://arvarunram-byte.github.io/solarclean-pcb/SolarClean_PCB_KiCad9.zip
- **BOM PDF (REV 2.0 — 71.4% SMD / 28.6% THT):** https://arvarunram-byte.github.io/solarclean-pcb/SolarClean_PCB_BOM_REV2.pdf

## 📁 Project Structure
```text
solar-pcb-cleaner/
├── server.js                      # Production Render API + Email Scheduler + Static UI Server
├── package.json                   # Node.js dependencies
├── render.yaml                    # 1-click Render Blueprint deployment config
├── .env.example                   # Environment variable template
├── public/                        # Phone + Laptop responsive UI (zero simulations!)
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── manifest.json
├── database/
│   └── schema.sql                 # Production Supabase PostgreSQL schema
├── kicad/                         # Complete KiCad 9 / 10 Hardware Design
│   ├── SolarClean_PCB.kicad_pro
│   ├── SolarClean_PCB.kicad_sch   # Full schematic (embedded symbols)
│   ├── SolarClean_PCB.kicad_pcb   # 2-layer 100x80mm PCB + tracks + GND zone
│   ├── SolarClean_BOM.csv
│   ├── NETLIST_AND_WIRING.md
│   └── KICAD_GERBER_GUIDE.md
├── firmware/
│   └── solar_cleaner_esp32/
│       └── solar_cleaner_esp32.ino # Real ESP32 HTTPS firmware
└── HOW_TO_DEPLOY_LIVE.md          # Step-by-step live deploy guide (Tanglish)
```

## 🔌 REST API Endpoints
- `GET /api/health` — Render health check & provider status
- `GET /api/dashboard/summary` — Live telemetry, history, config & counts from Supabase
- `GET /api/logs?type=sensor|cleaning|email|commands` — Real database tables
- `GET /api/export/csv` — Download real CSV export from Supabase
- `PUT /api/config` — Update device threshold, auto-clean mode & continuous email interval
- `POST /api/alerts/test` — Trigger a real verification email
- `POST /api/device/command` — Queue remote `CLEAN_NOW`, `STOP_WIPER`, or `PING` for ESP32
- `POST /api/hardware/telemetry` *(Header: `x-device-key`)* — ESP32 posts real sensor readings
- `POST /api/hardware/cleaning-event` *(Header: `x-device-key`)* — ESP32 logs real sweep results
- `GET /api/hardware/commands` *(Header: `x-device-key`)* — ESP32 polls queued commands
- `POST /api/hardware/commands/:id/ack` *(Header: `x-device-key`)* — ESP32 acknowledges command
