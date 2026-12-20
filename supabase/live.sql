-- Aggiornamenti in tempo reale (migrazione 'live', 2026-12-20).
-- Ogni cambio manda un avviso privato sul canale 'utente:<id>' (realtime.send, private = true), come le stanze
-- (supabase/stanze.sql). L'avviso non contiene dati: l'app rilegge quello che le serve. Chi ascolta il proprio
-- canale è deciso dalla regola 'stanze: avvisi per me' su realtime.messages.
--   presenze   → 'presenza' agli amici accettati, quando cambia stato o inizio (non a ogni segno di vita)
--   amicizie   → 'amicizie' a tutti e due, per richieste, risposte e rimozioni
--   stato_utente → 'dati' al mio account, così gli altri miei dispositivi sincronizzano subito

create or replace function privato.presenza_avvisa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid := coalesce(new.user_id, old.user_id); a uuid;
begin
  for a in select x from privato.amici_di(u) as x loop
    perform privato.utente_avvisa(a, 'presenza');
  end loop;
  return null;
end $$;

drop trigger if exists presenze_avvisa on public.presenze;
create trigger presenze_avvisa
  after insert or delete or update of stato, inizio on public.presenze
  for each row execute function privato.presenza_avvisa();

create or replace function privato.amicizie_avvisa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform privato.utente_avvisa(coalesce(new.da, old.da), 'amicizie');
  perform privato.utente_avvisa(coalesce(new.a, old.a), 'amicizie');
  return null;
end $$;

drop trigger if exists amicizie_avvisa on public.amicizie;
create trigger amicizie_avvisa
  after insert or delete or update of stato on public.amicizie
  for each row execute function privato.amicizie_avvisa();

create or replace function privato.dati_avvisa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Senza questo controllo ogni scrittura identica rilancia la sincronia: ciclo di scritture.
  if tg_op = 'UPDATE' and old.dati is not distinct from new.dati then
    return null;
  end if;
  perform privato.utente_avvisa(new.user_id, 'dati');
  return null;
end $$;

drop trigger if exists stato_utente_avvisa on public.stato_utente;
create trigger stato_utente_avvisa
  after insert or update on public.stato_utente
  for each row execute function privato.dati_avvisa();
