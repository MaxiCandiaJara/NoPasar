-- ============================================
-- TerritoryApp — Supabase Schema (v2)
-- Geographic structure: Territory → Streets → No Pasar
-- Run this in your Supabase SQL Editor
-- ============================================

-- Drop old tables if migrating (comment out if fresh install)
drop table if exists solicitudes cascade;
drop table if exists no_pasar cascade;
drop table if exists streets cascade;
drop table if exists territories cascade;

-- TERRITORIES
create table territories (
  id uuid default gen_random_uuid() primary key,
  nombre text not null,
  numero int not null unique,
  imagen_url text,
  created_at timestamptz default now()
);

-- STREETS (belong to a territory)
create table streets (
  id uuid default gen_random_uuid() primary key,
  territory_id uuid references territories(id) on delete cascade not null,
  nombre text not null,
  created_at timestamptz default now()
);

-- NO_PASAR (house numbers on a street)
create table no_pasar (
  id uuid default gen_random_uuid() primary key,
  street_id uuid references streets(id) on delete cascade not null,
  numero text not null,
  created_at timestamptz default now()
);

-- SOLICITUDES (reports linked to a street)
create table solicitudes (
  id uuid default gen_random_uuid() primary key,
  street_id uuid references streets(id) on delete cascade not null,
  nombre_informante text not null,
  numero text not null,
  tipo text not null check (tipo in ('agregar', 'eliminar')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  created_at timestamptz default now()
);

-- AUDIT LOG (history of changes for undo/revert)
create table audit_log (
  id uuid default gen_random_uuid() primary key,
  table_name text not null,
  record_id uuid not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  performed_by text,
  reverted boolean default false,
  created_at timestamptz default now()
);

-- ============================================
-- Row Level Security (RLS)
-- ============================================

alter table territories enable row level security;
alter table streets enable row level security;
alter table no_pasar enable row level security;
alter table solicitudes enable row level security;
alter table audit_log enable row level security;

-- Public read on territories, streets, no_pasar
create policy "Public read territories"
  on territories for select using (true);

create policy "Public read streets"
  on streets for select using (true);

create policy "Public read no_pasar"
  on no_pasar for select using (true);

-- Public insert on solicitudes (anonymous report form)
create policy "Public insert solicitudes"
  on solicitudes for insert with check (true);

-- Public read on solicitudes
create policy "Public read solicitudes"
  on solicitudes for select using (true);

-- Authenticated full access on all tables
create policy "Auth full access territories"
  on territories for all using (auth.role() = 'authenticated');

create policy "Auth full access streets"
  on streets for all using (auth.role() = 'authenticated');

create policy "Auth full access no_pasar"
  on no_pasar for all using (auth.role() = 'authenticated');

create policy "Auth full access solicitudes"
  on solicitudes for all using (auth.role() = 'authenticated');

-- Audit log: authenticated full access
create policy "Auth full access audit_log"
  on audit_log for all using (auth.role() = 'authenticated');

-- ============================================
-- Storage bucket for territory images
-- ============================================

-- Create the bucket if it doesn't exist
insert into storage.buckets (id, name, public)
values ('territory-images', 'territory-images', true)
on conflict (id) do nothing;

-- Storage RLS Policies
-- Allow public read access to the bucket
create policy "Public Access"
  on storage.objects for select
  using ( bucket_id = 'territory-images' );

-- Allow authenticated users to upload/modify/delete images
create policy "Auth Upload"
  on storage.objects for insert
  with check ( bucket_id = 'territory-images' and auth.role() = 'authenticated' );

create policy "Auth Update"
  on storage.objects for update
  using ( bucket_id = 'territory-images' and auth.role() = 'authenticated' );

create policy "Auth Delete"
  on storage.objects for delete
  using ( bucket_id = 'territory-images' and auth.role() = 'authenticated' );
