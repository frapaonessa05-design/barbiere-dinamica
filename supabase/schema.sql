-- Schema Supabase — App Barbiere Mirko (Catanzaro Lido)
-- Esegui questo file in Supabase: SQL Editor > New query > incolla > Run.
-- I servizi e le impostazioni sono quelli reali del salone e si cambiano
-- dal pannello admin; il nome e il WhatsApp qui sotto sono i valori iniziali.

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

-- Lista d'attesa: chi chiede uno slot già occupato.
-- status: waiting (in attesa), contacted (contattato dal barbiere),
-- booked (ha poi prenotato), removed (rimosso).
-- Quando una prenotazione viene annullata, lo slot torna libero e il
-- pannello segnala "Slot liberato" con la persona in attesa per quello slot.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  service_id uuid references public.services(id) on delete set null,
  date date not null,
  time text not null,
  status text not null default 'waiting'
    check (status in ('waiting', 'contacted', 'booked', 'removed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_waitlist_date_time on public.waitlist (date, time);
create index if not exists idx_waitlist_phone on public.waitlist (customer_phone);
-- Permessi come per le altre tabelle (se RLS è disattivata, come nel deploy attuale).
grant select, insert, update, delete on public.waitlist to anon, authenticated;

-- Indici utili
create index if not exists idx_bookings_date_time on public.bookings (date, time);
create index if not exists idx_bookings_code on public.bookings (code);
create index if not exists idx_bookings_phone on public.bookings (customer_phone);
create index if not exists idx_blocked_slots_date on public.blocked_slots (date);
create index if not exists idx_services_active on public.services (active);

-- Dati del salone (modificabili dal pannello admin)
insert into public.services (name, duration_minutes, price_cents, active) values
  ('Taglio', 30, 1500, true),
  ('Barba', 20, 1000, true),
  ('Taglio + Barba', 50, 2200, true)
on conflict do nothing;

insert into public.settings (key, value) values
  ('shop_name', 'Barbiere Mirko'),
  ('whatsapp_number', '393293368161'),
  ('opening_hours', '09:00-13:00, 15:00-19:00'),
  ('closed_day', 'Domenica')
on conflict (key) do nothing;

-- NOTA SICUREZZA (leggi prima di andare online):
-- Questo pacchetto è un punto di partenza. Per impostazione predefinita
-- Supabase richiede Row Level Security: se la attivi senza policy,
-- l'app non riuscirà a leggere/scrivere. Per un piccolo salone,
-- puoi lasciare RLS disattivata sulle 5 tabelle in questa prima fase,
-- e attivarla in seguito con policy dedicate (lettura pubblica dei servizi,
-- scrittura prenotazioni e lista d'attesa limitata, scrittura admin solo
-- con service role).
-- Non mettere MAI SUPABASE_SERVICE_ROLE_KEY nel codice visibile nel browser:
-- va solo nelle variabili d'ambiente di Vercel, lato server.
