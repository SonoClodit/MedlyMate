-- ROLLBACK della proposta punti_focus.sql (non applicata). Ripristina le definizioni di oggi e rimette il sistema "dormiente".
-- Dopo il rollback i punti tornano calcolati con le vecchie regole sui dati di studio, che non sono mai stati modificati.
-- Le colonne punti_storici e punti_focus possono restare (non hanno effetti); per toglierle: alter table ... drop column.
update privato.punti_focus_config set attivazione = null, attivata_il = null where singleton;   -- (1) disattiva: il trigger torna identico a prima

create or replace function privato.punti_verificati() returns trigger
language plpgsql security definer set search_path to '' as $f$
declare b record; insieme integer;
begin
  select * into b from privato.punti_base(new.user_id);
  insieme := privato.bonus_insieme(new.user_id);
  if current_setting('mm.ricalcolo', true) = '1' then
    new.premi := least(coalesce(old.premi, 0), b.tetto_premi);
  else
    new.premi := greatest(0, least(coalesce(new.punti, 0) - b.base - insieme, b.tetto_premi));
  end if;
  new.punti := b.base + insieme + new.premi;
  new.livello := 1 + new.punti / 200;
  return new;
end $f$;

create or replace function public.classifica_settimana(chi text)
returns table(user_id uuid, nome_utente text, nome_ospedale text, punti integer, livello integer, reparti integer, sono_io boolean)
language sql stable security definer set search_path to '' as $f$
  with lunedi as (select date_trunc('week', (now() at time zone 'Europe/Rome'))::date as dal)
  select g.user_id,
         case when privato.mm_in_revisione(g.user_id) and g.user_id <> auth.uid() then null else g.nome_utente end,
         case when privato.mm_in_revisione(g.user_id) and g.user_id <> auth.uid() then null else g.nome_ospedale end,
         privato.punti_dal(g.user_id, (select dal from lunedi)) + privato.bonus_insieme(g.user_id, (select dal from lunedi)) as punti,
         g.livello, cardinality(g.reparti), g.user_id = auth.uid()
  from public.giocatori g
  where auth.uid() is not null and case
    when chi = 'amici' then g.user_id = auth.uid() or g.user_id in (select privato.mm_amici())
    else g.in_classifica or g.user_id = auth.uid() end
  order by 4 desc, g.nome_utente
  limit 51;
$f$;

-- (2) ricalcola i totali con le vecchie regole
select set_config('mm.ricalcolo', '1', true);
update public.giocatori set aggiornato = now();
select set_config('mm.ricalcolo', '', true);
-- (3) togliere le funzioni nuove, solo se non servono più
drop function if exists public.attivazione_punti_focus();
drop function if exists privato.attiva_punti_focus();
drop function if exists privato.punti_focus(uuid, numeric);
drop function if exists privato.punti_base_tra(uuid, date, date);
drop function if exists privato.bonus_insieme_tra(uuid, date, date);
