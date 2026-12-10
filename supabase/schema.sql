-- Schema Supabase — App Barbiere dinamica (demo anonima)
-- Esegui questo file in Supabase: SQL Editor > New query > incolla > Run.
-- Non contiene dati reali. I servizi di esempio sono generici e modificabili dal pannello.

-- Servizi
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration_minutes integer not null default 30,
  price_cents integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Prenotazioni
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null,
  customer_phone text not null,
  service_id uuid references public.services(id) on delete set null,
  date date not null,
  time text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- Orari bloccati dal barbiere
create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  time text not null,
  reason text,
  created_at timestamptz not null default now(),
  unique (date, time)
);

-- Impostazioni del salone (nome, WhatsApp, orari)
create table if not exists public.settings (
  key text primary key,
  value text not null
);

-- Indici utili
create index if not exists idx_bookings_date_time on public.bookings (date, time);
create index if not exists idx_bookings_code on public.bookings (code);
create index if not exists idx_bookings_phone on public.bookings (customer_phone);
create index if not exists idx_blocked_slots_date on public.blocked_slots (date);
create index if not exists idx_services_active on public.services (active);

-- Dati di esempio generici (modificabili dal pannello admin)
insert into public.services (name, duration_minutes, price_cents, active) values
  ('Taglio', 30, 1500, true),
  ('Barba', 20, 1000, true),
  ('Taglio + Barba', 50, 2200, true)
on conflict do nothing;

insert into public.settings (key, value) values
  ('shop_name', 'Barber Shop Demo'),
  ('whatsapp_number', ''),
  ('opening_hours', '09:00-13:00, 15:00-19:00'),
  ('closed_day', 'Domenica')
on conflict (key) do nothing;

-- NOTA SICUREZZA (leggi prima di andare online):
-- Questo pacchetto è un punto di partenza. Per impostazione predefinita
-- Supabase richiede Row Level Security: se la attivi senza policy,
-- l'app non riuscirà a leggere/scrivere. Per una demo o un piccolo salone,
-- puoi lasciare RLS disattivato sulle 4 tabelle in questa prima fase,
-- e attivarlo in seguito con policy dedicate (lettura pubblica dei servizi,
-- scrittura prenotazioni limitata, scrittura admin solo con service role).
-- Non mettere MAI SUPABASE_SERVICE_ROLE_KEY nel codice visibile nel browser:
-- va solo nelle variabili d'ambiente di Vercel, lato server.
