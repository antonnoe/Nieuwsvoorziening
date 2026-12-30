-- Reservekopie van berichten en bronnen vóór het herstel van vreemde bronnen (30-12-2026). Mag na 31-01-2027 weg.
create table if not exists public.nv_herstel_20261230 (bericht_id uuid primary key, bericht jsonb not null, bronnen jsonb not null, gemaakt_op timestamptz not null default now());
alter table public.nv_herstel_20261230 enable row level security;
