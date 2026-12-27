-- =====================================================================
-- SolarClean PCB — Production Supabase PostgreSQL Schema (NO fake data!)
-- Run this ONCE in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

-- 1. Live System Configuration (single row id = 1)
create table if not exists public.solarclean_device_config (
  id integer primary key default 1 check (id = 1),
  updated_at timestamptz not null default now(),
  device_name text not null default 'SolarClean-ESP32-01',
  recipient_email text not null default '',
  email_interval_sec integer not null default 300 check (email_interval_sec between 30 and 86400),
  alerts_enabled boolean not null default false,
  notify_periodic boolean not null default true,
  notify_high_dust boolean not null default true,
  notify_clean_done boolean not null default true,
  notify_rain boolean not null default true,
  auto_clean_enabled boolean not null default true,
  dust_threshold_pct numeric(5,2) not null default 60.0 check (dust_threshold_pct between 15 and 95),
  last_email_sent_at timestamptz
);

insert into public.solarclean_device_config (id)
values (1)
on conflict (id) do nothing;

-- 2. Real Hardware Sensor Telemetry Readings (sent by ESP32 via Render API)
create table if not exists public.solarclean_sensor_logs (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  device_id text not null default 'ESP32-01',
  dust_pct numeric(5,2) not null,
  power_w numeric(7,2) not null,
  voltage_v numeric(6,2) not null,
  current_a numeric(6,3) not null,
  temperature_c numeric(5,2) not null,
  humidity_pct numeric(5,2) not null default 0,
  rain_detected boolean not null default false,
  wiper_cycles integer not null default 0,
  wiper_state text not null default 'IDLE',
  wifi_rssi integer
);

create index if not exists idx_solarclean_sensor_logs_created_at
  on public.solarclean_sensor_logs (created_at desc);

-- 3. Real Wiper Cleaning Events (recorded after physical sweep completes)
create table if not exists public.solarclean_cleaning_events (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  device_id text not null default 'ESP32-01',
  trigger_mode text not null check (trigger_mode in ('AUTO_DUST', 'MANUAL_REMOTE', 'MANUAL_LOCAL')),
  dust_before numeric(5,2) not null,
  dust_after numeric(5,2) not null,
  duration_sec numeric(5,2) not null,
  status text not null default 'COMPLETED' check (status in ('COMPLETED', 'ABORTED_RAIN', 'TIMEOUT_ERROR'))
);

create index if not exists idx_solarclean_cleaning_events_created_at
  on public.solarclean_cleaning_events (created_at desc);

-- 4. Continuous Email Delivery Log
create table if not exists public.solarclean_email_logs (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  recipient_email text not null,
  trigger_reason text not null,
  provider text not null,
  subject text not null,
  status text not null check (status in ('SENT', 'FAILED', 'NOT_CONFIGURED')),
  error_message text
);

create index if not exists idx_solarclean_email_logs_created_at
  on public.solarclean_email_logs (created_at desc);

-- 5. Remote Command Queue (Phone/Laptop -> Render -> ESP32)
create table if not exists public.solarclean_device_commands (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  device_id text not null default 'ESP32-01',
  command text not null check (command in ('CLEAN_NOW', 'STOP_WIPER', 'REBOOT', 'PING')),
  status text not null default 'PENDING' check (status in ('PENDING', 'ACKED', 'FAILED')),
  acked_at timestamptz,
  note text
);

create index if not exists idx_solarclean_device_commands_status
  on public.solarclean_device_commands (status, created_at asc);

-- Security: Enable Row Level Security (Render backend uses SUPABASE_SERVICE_ROLE_KEY)
alter table public.solarclean_device_config enable row level security;
alter table public.solarclean_sensor_logs enable row level security;
alter table public.solarclean_cleaning_events enable row level security;
alter table public.solarclean_email_logs enable row level security;
alter table public.solarclean_device_commands enable row level security;
