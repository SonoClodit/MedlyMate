-- Copia minima dello schema di produzione (03/12/2026), solo per provare la migrazione in un Postgres locale.
-- Le funzioni sono quelle lette dal database (privato.punti_base, punti_dal, punti_verificati, ricalcola_punti, bonus_insieme,
-- public.classifica_settimana). Non si applica a Supabase.
create schema if not exists auth; create schema if not exists privato; create schema if not exists extensions;
create table auth.users (id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create table public.amicizie (da uuid, a uuid, stato text);
create table public.stato_utente (user_id uuid primary key default auth.uid() references auth.users, dati jsonb not null default '{}', aggiornato timestamptz not null default now());
create table public.giocatori (
  user_id uuid primary key default auth.uid() references auth.users, nome_utente text not null, nome_ospedale text not null default '',
  facciata text not null default 'acciaio', stadio text not null default 'ambulatorio', reparti text[] not null default '{}',
  punti integer not null default 0, premi integer not null default 0, livello integer not null default 1,
  in_classifica boolean not null default false, aggiornato timestamptz not null default now());
create function privato.mm_amici() returns setof uuid language sql stable as $$ select case when da = auth.uid() then a else da end from public.amicizie where stato='accettata' and auth.uid() in (da, a) $$;
create function privato.mm_in_revisione(u uuid) returns boolean language sql stable as $$ select false $$;

CREATE OR REPLACE FUNCTION privato.punti_base(u uuid)
 RETURNS TABLE(base integer, tetto_premi integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  with d as (select coalesce((select dati from public.stato_utente where user_id = u), '{}'::jsonb) as dati),
  fatti as (
    select f.key as id, f.value as v
    from d, jsonb_each(case when jsonb_typeof(d.dati->'fatti') = 'object' then d.dati->'fatti' else '{}'::jsonb end) f
  ),
  piano as (
    select v->>'data' as giorno from fatti
    where id not like 'manuale|%' and coalesce((v->>'manuale')::boolean, false) = false and id not like '%|focus|%'
  ),
  sessioni as (
    select s.value as v
    from d, jsonb_array_elements(case when jsonb_typeof(d.dati->'sessioni') = 'array' then d.dati->'sessioni' else '[]'::jsonb end) s
    where jsonb_typeof(s.value) = 'object'
  ),
  piano_giorno as (select least(count(*), 16) as n from piano group by giorno),
  focus_giorno as (
    select least(count(*) filter (where coalesce((v->>'studioMin')::numeric, 0) >= 10), 12) as n,
           least(count(*) filter (where coalesce((v->>'studioMin')::numeric, 0) >= 90), 12) as profonde
    from sessioni group by v->>'data'
  ),
  giorni as (
    select v->>'data' as g from fatti
    where id not like 'manuale|%' and coalesce((v->>'manuale')::boolean, false) = false
      and coalesce((v->>'minuti')::numeric, 0) > 0 and v->>'data' ~ '^\d{4}-\d{2}-\d{2}$'
    union
    select v->>'data' from sessioni where coalesce((v->>'studioMin')::numeric, 0) > 0 and v->>'data' ~ '^\d{4}-\d{2}-\d{2}$'
  ),
  esami as (
    select v->>'esameId' as e from fatti where coalesce(v->>'esameId', '') <> '' and coalesce((v->>'minuti')::numeric, 0) > 0
    union
    select a->>'esameId' from sessioni, jsonb_array_elements(case when jsonb_typeof(v->'perAttivita') = 'array' then v->'perAttivita' else '[]'::jsonb end) a
    where coalesce(a->>'esameId', '') <> '' and coalesce((a->>'minuti')::numeric, 0) > 0
  )
  select (coalesce((select sum(n) from piano_giorno), 0) * 10
        + coalesce((select sum(n) from focus_giorno), 0) * 15
        + coalesce((select sum(profonde) from focus_giorno), 0) * 10
        + (select count(*) from giorni) * 5)::integer,
         ((select count(*) from esami) * 110)::integer;
$function$;

CREATE OR REPLACE FUNCTION privato.punti_dal(u uuid, dal date)
 RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  with d as (select coalesce((select dati from public.stato_utente where user_id = u), '{}'::jsonb) as dati),
  fatti as (
    select f.key as id, f.value as v
    from d, jsonb_each(case when jsonb_typeof(d.dati->'fatti') = 'object' then d.dati->'fatti' else '{}'::jsonb end) f
    where f.value->>'data' ~ '^\d{4}-\d{2}-\d{2}$' and (f.value->>'data')::date >= dal
  ),
  piano as (
    select v->>'data' as giorno from fatti
    where id not like 'manuale|%' and coalesce((v->>'manuale')::boolean, false) = false and id not like '%|focus|%'
  ),
  sessioni as (
    select s.value as v
    from d, jsonb_array_elements(case when jsonb_typeof(d.dati->'sessioni') = 'array' then d.dati->'sessioni' else '[]'::jsonb end) s
    where jsonb_typeof(s.value) = 'object' and s.value->>'data' ~ '^\d{4}-\d{2}-\d{2}$' and (s.value->>'data')::date >= dal
  ),
  piano_giorno as (select least(count(*), 16) as n from piano group by giorno),
  focus_giorno as (
    select least(count(*) filter (where coalesce((v->>'studioMin')::numeric, 0) >= 10), 12) as n,
           least(count(*) filter (where coalesce((v->>'studioMin')::numeric, 0) >= 90), 12) as profonde
    from sessioni group by v->>'data'
  ),
  giorni as (
    select v->>'data' as g from fatti
    where id not like 'manuale|%' and coalesce((v->>'manuale')::boolean, false) = false and coalesce((v->>'minuti')::numeric, 0) > 0
    union
    select v->>'data' from sessioni where coalesce((v->>'studioMin')::numeric, 0) > 0
  )
  select (coalesce((select sum(n) from piano_giorno), 0) * 10
        + coalesce((select sum(n) from focus_giorno), 0) * 15
        + coalesce((select sum(profonde) from focus_giorno), 0) * 10
        + (select count(*) from giorni) * 5)::integer;
$function$;

CREATE OR REPLACE FUNCTION privato.bonus_insieme(u uuid, dal date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  with sess as (
    select st.user_id, (s.value->>'id') as id,
           to_timestamp((s.value->>'inizio')::numeric / 1000) as da,
           to_timestamp((s.value->>'fine')::numeric / 1000) as a,
           coalesce((s.value->>'studioMin')::numeric, 0) as studio,
           s.value->>'data' as giorno
    from public.stato_utente st,
         jsonb_array_elements(case when jsonb_typeof(st.dati->'sessioni') = 'array' then st.dati->'sessioni' else '[]'::jsonb end) s
    where jsonb_typeof(s.value) = 'object' and (s.value->>'inizio') ~ '^\d+(\.\d+)?$' and (s.value->>'fine') ~ '^\d+(\.\d+)?$'
      and coalesce((s.value->>'studioMin')::numeric, 0) >= 25
      and (st.user_id = u or st.user_id in (
        select case when f.da = u then f.a else f.da end from public.amicizie f where f.stato = 'accettata' and u in (f.da, f.a)))
  ),
  mie as (select * from sess where user_id = u and (dal is null or (giorno ~ '^\d{4}-\d{2}-\d{2}$' and giorno::date >= dal))),
  premiate as (
    select distinct m.id, m.studio from mie m join sess o on o.user_id <> u
    where least(m.a, o.a) - greatest(m.da, o.da) >= interval '25 minutes'
  )
  select coalesce(sum(ceil((15 + case when studio >= 90 then 10 else 0 end) * 0.10)), 0)::integer from premiate;
$function$;

CREATE OR REPLACE FUNCTION privato.punti_verificati()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION privato.ricalcola_punti()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  perform set_config('mm.ricalcolo', '1', true);
  update public.giocatori set aggiornato = now() where user_id = new.user_id;
  perform set_config('mm.ricalcolo', '', true);
  return null;
end $function$;

create trigger giocatori_punti_verificati before insert or update on public.giocatori for each row execute function privato.punti_verificati();
create trigger stato_utente_ricalcola_punti after insert or update on public.stato_utente for each row execute function privato.ricalcola_punti();

CREATE OR REPLACE FUNCTION public.classifica_settimana(chi text)
 RETURNS TABLE(user_id uuid, nome_utente text, nome_ospedale text, punti integer, livello integer, reparti integer, sono_io boolean)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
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
$function$;
