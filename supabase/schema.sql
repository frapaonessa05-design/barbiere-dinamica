-- Schema Supabase — App Barbiere Mirko (Catanzaro Lido)
-- Esegui questo file in Supabase: SQL Editor > New query > incolla > Run.
-- I servizi e le impostazioni sono quelli reali del salone e si cambiano
-- dal pannello admin; il nome e il WhatsApp qui sotto sono i valori iniziali.

-- Servizi
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  duration_minutes integer not null default 30,
  price_cents integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
-- Se la tabella esisteva già senza vincolo unique, aggiungilo ora in modo
-- idempotente (rieseguire lo script non fallisce e non duplica nulla).
do $$ begin
  alter table public.services add constraint services_name_unique unique (name);
exception when duplicate_object then null;
end $$;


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
-- Permessi per TUTTE le tabelle (se RLS è disattivata, come nel deploy attuale).
-- Senza questi GRANT la chiave anon non può leggere servizi/impostazioni
-- né scrivere prenotazioni e lista d'attesa.
grant select, insert, update, delete on public.services to anon, authenticated;
grant select, insert, update, delete on public.bookings to anon, authenticated;
grant select, insert, update, delete on public.blocked_slots to anon, authenticated;
grant select, insert, update, delete on public.settings to anon, authenticated;
grant select, insert, update, delete on public.waitlist to anon, authenticated;

-- Indici utili
create index if not exists idx_bookings_date_time on public.bookings (date, time);
create index if not exists idx_bookings_code on public.bookings (code);
create index if not exists idx_bookings_phone on public.bookings (customer_phone);
create index if not exists idx_blocked_slots_date on public.blocked_slots (date);
create index if not exists idx_services_active on public.services (active);

-- Dati del salone (modificabili dal pannello admin).
-- INSERT ... SELECT ... WHERE NOT EXISTS: rieseguire lo script NON duplica
-- i servizi, anche se la tabella non aveva ancora il vincolo unique(name).
insert into public.services (name, duration_minutes, price_cents, active)
select 'Taglio', 30, 1500, true where not exists (select 1 from public.services where name = 'Taglio');
insert into public.services (name, duration_minutes, price_cents, active)
select 'Barba', 20, 1000, true where not exists (select 1 from public.services where name = 'Barba');
insert into public.services (name, duration_minutes, price_cents, active)
select 'Taglio + Barba', 50, 2200, true where not exists (select 1 from public.services where name = 'Taglio + Barba');

insert into public.settings (key, value) values
  ('shop_name', 'Barbiere Mirko'),
  ('whatsapp_number', '393293368161'),
  ('opening_hours', '09:00-13:00, 15:00-19:00'),
  ('closed_day', 'Domenica')
on conflict (key) do nothing;

-- NOTA SICUREZZA (leggi prima di andare online):
-- Il PIN del pannello è solo un cancello di interfaccia: l'API di login
-- verifica il PIN lato server, ma RLS è DISATTIVATA e la chiave anon può
-- leggere e scrivere le tabelle (servono i GRANT sopra). Chiunque abbia
-- la chiave anon può leggere prenotazioni e telefoni. Non vendere l'app
-- come "sicura" finché è così: prima di un uso su larga scala attiva RLS
-- con policy dedicate (lettura pubblica dei soli servizi, scrittura
-- prenotazioni e lista d'attesa limitata, scrittura admin solo con
-- service role) e tieni SUPABASE_SERVICE_ROLE_KEY solo in Vercel.
-- Non mettere MAI SUPABASE_SERVICE_ROLE_KEY nel codice visibile nel browser:
-- va solo nelle variabili d'ambiente di Vercel, lato server.
