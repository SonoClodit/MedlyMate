-- Migrazione 'preferenze_notifiche' (2026-12-06): ogni studente può spegnere singoli tipi di notifica.
-- spente = elenco dei tipi spenti (mattino, esami, amici-studiano, amicizie, stanze, novita; vedi src/core/tipiNotifica.js).
-- Senza riga si riceve tutto. Le funzioni invia-programmate, avvisa-amici e avvisa-novita (service role) la leggono
-- prima di mandare; l'utente legge e scrive solo la propria riga.
create table if not exists public.preferenze_notifiche (
  user_id uuid primary key references auth.users (id) on delete cascade,
  spente text[] not null default '{}' check (spente <@ array['mattino','esami','amici-studiano','amicizie','stanze','novita']::text[]),
  aggiornata timestamptz not null default now()
);
alter table public.preferenze_notifiche enable row level security;
create policy "preferenze: le leggo" on public.preferenze_notifiche for select to authenticated using (user_id = (select auth.uid()));
create policy "preferenze: le creo" on public.preferenze_notifiche for insert to authenticated with check (user_id = (select auth.uid()));
create policy "preferenze: le cambio" on public.preferenze_notifiche for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
