-- Vedi anche supabase/gioco.sql: profili di gioco, amicizie e segnalazioni (2026-11-25).
-- Schema applicato al progetto Supabase 'medlymate' (rrvpprlqzjbsazarjtpz) il 2026-11-24 come migrazione 'schema_iniziale': 8 tabelle (profili, esami, tirocini, lezioni_viste, lezioni_utente, esclusioni, blocchi_fatti, registri_studio), tutte con RLS 'solo i miei dati'.

-- Migrazione 'stato_utente' (2026-11-24): l'app salva per ogni utente un solo documento con i dati sincronizzati
-- (impostazioni, appelli, moduli, fatti, pianoGiorno: le stesse chiavi di localStorage). Le 8 tabelle dello schema
-- iniziale per ora non sono usate (vuote).
create table public.stato_utente (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dati jsonb not null default '{}'::jsonb,
  aggiornato timestamptz not null default now(),
  constraint stato_utente_dati_oggetto check (jsonb_typeof(dati) = 'object'),
  constraint stato_utente_dimensione check (pg_column_size(dati) < 1000000)
);
alter table public.stato_utente enable row level security;
create policy "solo i miei dati" on public.stato_utente for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.stato_utente from anon;
grant select, insert, update, delete on public.stato_utente to authenticated;
