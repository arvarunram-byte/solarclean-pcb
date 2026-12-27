# SolarClean PCB REV 2.0 — Netlist & Wiring Guide (KiCad 9 / 10)

Board Size: **100.0 mm × 80.0 mm**, **2-Layer FR-4 (1.6 mm)**, **1 oz Copper**
Component Mix: **20 SMD (71.4%)** + **8 THT (28.6%)** *(+ 4× M3 mechanical mounting holes)*
Track Widths: **0.8 mm** Power class (`+12V_IN`, `+12V_FUSED`, `+12V_BAT`, `BUCK_SW`, `+5V`, `GND`, `MOTOR_A`, `MOTOR_B`) • **0.25 mm** Signals

## Why 71.4% SMD / 28.6% THT?
- **SMD (20 parts):** Compact ICs (`U1`, `U2 LM2596S-5.0`, `U3 L298P`), Schottky diodes (`D1`, `D2 SS34`), power inductor (`L1 33µH`), capacitors (`C1–C3`), all `0805` resistors (`R1–R8`), `0805` LEDs (`LED1–LED2`), and active piezo buzzer (`BZ1`) — ideal for automated pick-and-place SMT fabrication!
- **THT (8 parts):** High-current screw terminals (`J1`, `J7`), replaceable 5A fuse holder (`F1`), and off-board sensor/switch cable headers (`J2–J6`) for mechanical strain relief and easy field servicing.

## Complete Net Table

| Net Name | Connected Pins | Purpose |
|---|---|---|
| `+12V_IN` | `J1.1`, `F1.1` | Raw 12V from solar charge controller / battery |
| `+12V_FUSED` | `F1.2`, `D1.1` | Overcurrent fused 12V rail |
| `+12V_BAT` | `D1.2`, `C1.1`, `U2.1`, `U3.1` | Reverse-polarity protected 12V bus |
| `BUCK_SW` | `U2.2`, `D2.2`, `L1.1` | LM2596S-5.0 switching node (`33µH` + `SS34`) |
| `+5V` | `L1.2`, `U2.4`, `U1.2`, `J2.1`, `C2.1` | Regulated 5V logic & dust sensor supply |
| `+3V3` | `U1.1`, `J3.1`, `J4.1`, `J5.1`, `C3.1`, `R3.1`, `R4.1`, `R5.1` | Clean 3.3V sensor & pull-up rail |
| `GND` | Common ground plane on `B.Cu` (all modules, sensors, tabs) | Press `B` in KiCad PCB Editor to refill |
| `DUST_RAW` | `J2.2` → `R1.1` | GP2Y1010AU0F 0–5V analog signal |
| `DUST_ADC` | `R1.2`, `R2.1`, `U1.4` (`GPIO34`) | Divided 0–3.3V safe ADC signal |
| `DUST_LED_CTRL` / `DUST_LED` | `U1.5` (`GPIO25`) → `R6` → `J2.3` | Active-LOW IR LED pulse |
| `I2C_SDA` | `U1.6` (`GPIO21`), `J3.3`, `R4.2` | INA219 voltage/current/power data |
| `I2C_SCL` | `U1.7` (`GPIO22`), `J3.4`, `R5.2` | INA219 voltage/current/power clock |
| `DHT_DATA` | `U1.8` (`GPIO4`), `J4.2`, `R3.2` | DHT22 temp/humidity data |
| `RAIN_DO` | `U1.9` (`GPIO32`), `J5.2` | Rain drop output (`LOW` = wet) |
| `LIMIT_S1` / `LIMIT_S2` | `U1.10` (`GPIO18`) / `U1.11` (`GPIO19`) | Left/Right limit switches (`INPUT_PULLUP`) |
| `MOTOR_IN1` / `IN2` / `ENA` | `U1.12/13/14` → `U3.3/4/5` | L298P direction & PWM speed control |
| `MOTOR_A` / `MOTOR_B` | `U3.6/7` → `J7.1/2` | 12V DC geared wiper motor terminals |
| `LED_CLEAN_CTRL` / `LED1_A` | `U1.15` (`GPIO23`) → `R7` → `LED1` | Green optimal indicator (`0805` SMD) |
| `LED_DUST_CTRL` / `LED2_A` | `U1.16` (`GPIO5`) → `R8` → `LED2` | Amber alert indicator (`0805` SMD) |
| `BUZZER_SIG` | `U1.17` (`GPIO13`) → `BZ1.1` | Safety piezo beep (`9.6×9.6mm` SMD) |
