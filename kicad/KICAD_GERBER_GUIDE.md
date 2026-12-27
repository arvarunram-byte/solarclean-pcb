# How to Open & Export Gerbers in KiCad 9 / KiCad 10

## 1. Install KiCad 9 or 10 (Free)
- Download from **https://www.kicad.org/download/windows/**
- Install with default options.

## 2. Open the Complete Project
1. Launch **KiCad 9 / 10**.
2. Click **File → Open Project...**
3. Select `c:\Users\swetha\.antigravity-ide\solar-pcb-cleaner\kicad\SolarClean_PCB.kicad_pro`
4. Double-click **`SolarClean_PCB.kicad_sch`** to open the full Schematic (all symbols are embedded — zero missing library warnings!).
5. Double-click **`SolarClean_PCB.kicad_pcb`** to open the 100mm × 80mm 2-layer PCB Layout (with Edge.Cuts, 4× M3 holes, footprints, nets, copper traces, silkscreen, and `B.Cu` GND zone!).

## 3. Fill Ground Plane & Run DRC Check
1. Inside **PCB Editor (`pcbnew`)**, press **`B`** on your keyboard to refill the bottom copper `GND` zone.
2. Click **Inspect → Design Rules Checker (DRC) → Run DRC**.
3. Click **View → 3D Viewer** (`Alt+3`) to show a stunning 3D board view to your Ma'am during viva!

## 4. Export Fabrication Gerber + Drill Files (JLCPCB / LionCircuits / PCBWay)
1. In **PCB Editor**, click **File → Fabrication Outputs → Gerbers (.gbr)...**
2. Select Output directory: `kicad/gerbers/`.
3. Ensure checked layers: `F.Cu`, `B.Cu`, `F.Paste`, `B.Paste`, `F.Silkscreen`, `B.Silkscreen`, `F.Mask`, `B.Mask`, `Edge.Cuts`.
4. Click **Plot**.
5. Click **Generate Drill Files...** → Format: `Excellon` → Click **Generate Drill File**.
6. Zip the `gerbers/` folder → upload directly to **JLCPCB / LionCircuits / Robu PCB**!
