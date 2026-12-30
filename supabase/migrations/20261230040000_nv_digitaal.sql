-- Filter "Digitale veiligheid" (30-12-2026, akkoord eigenaar, keuze A): hack, datalek of digitale oplichting met een gevolg of waarschuwing voor de lezer.
-- Toegepast op 30-12-2026, samen met het eenmalig aanvinken van 11 berichten van de laatste 30 dagen.
alter table public.nv_berichten add column if not exists digitaal boolean not null default false;
create index if not exists nv_berichten_digitaal_idx on public.nv_berichten (gepubliceerd_op desc) where digitaal;
notify pgrst, 'reload schema';
