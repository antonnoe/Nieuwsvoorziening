-- Bison Futé heeft geen feed; de pagina met verkeersverwachtingen wordt rechtstreeks gelezen (lib/motor/bisonfute.ts). Herhaalbaar.
update public.nv_bronnen
set feed = 'https://www.bison-fute.gouv.fr/previsions-detaillees,10740.html',
    status = 'ACTIVE', actief = true,
    notitie = 'Geen feed: de pagina met verkeersverwachtingen wordt rechtstreeks gelezen (lib/motor/bisonfute.ts, 16-12-2026).'
where id = 'bison-fute';
