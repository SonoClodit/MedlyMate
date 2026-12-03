-- PROPOSTA (03/12/2026) — NON APPLICATA al database condiviso. Provata solo in un Postgres locale (supabase/prove/).
-- MedlyPoints solo dal Focus effettivo: 1 punto ogni 3 minuti, minimo 10 minuti, tetti 180 per sessione e 480 al giorno.
-- Stesso comportamento di src/core/puntifocus.js. La migrazione è additiva e DORMIENTE: installata così com'è, il comportamento
-- resta identico a quello di oggi (attivazione null). Il passaggio al nuovo sistema è un passo separato: privato.attiva_punti_focus().

-- 1. Colonne nuove (nessuna colonna esistente viene toccata)
alter table public.giocatori add column if not exists punti_storici integer not null default 0;
alter table public.giocatori add column if not exists punti_focus integer not null default 0;

-- 2. Un solo valore di T, scritto una volta sola, mai modificabile
create table if not exists privato.punti_focus_config (
  singleton boolean primary key default true check (singleton),
  attivazione timestamptz,          -- T: inizio del nuovo sistema (mezzanotte italiana del giorno dopo l'attivazione)
  attivata_il timestamptz           -- quando è stata chiamata attiva_punti_focus()
);
insert into privato.punti_focus_config (singleton) values (true) on conflict do nothing;
revoke all on privato.punti_focus_config from public, anon, authenticated;

create or replace function privato.attivazione_focus() returns timestamptz
language sql stable security definer set search_path to '' as $$ select attivazione from privato.punti_focus_config where singleton $$;

-- numero letto da testo, 0 se non è un numero (i dati arrivano dal client: un valore sbagliato non deve bloccare il salvataggio)
create or replace function privato.num(t text) returns numeric language sql immutable set search_path to '' as $$
  select case when t ~ '^\d+(\.\d+)?$' then t::numeric else 0 end $$;

-- 3. Vecchie regole limitate a un intervallo di giorni [dal, fino): servono a tenere i punti storici fino a T, senza buchi né doppi conteggi.
create or replace function privato.punti_base_tra(u uuid, dal date, fino date) returns integer
language sql stable security definer set search_path to '' as $f$
  with d as (select coalesce((select dati from public.stato_utente where user_id = u), '{}'::jsonb) as dati),
  fatti as (
    select f.key as id, f.value as v
    from d, jsonb_each(case when jsonb_typeof(d.dati->'fatti') = 'object' then d.dati->'fatti' else '{}'::jsonb end) f
    where (dal is null and not coalesce(f.value->>'data' ~ '^\d{4}-\d{2}-\d{2}$', false))   -- senza data valida: contava con le vecchie regole, resta nello storico
       or (f.value->>'data' ~ '^\d{4}-\d{2}-\d{2}$' and (dal is null or (f.value->>'data')::date >= dal) and (fino is null or (f.value->>'data')::date < fino))
  ),
  piano as (
    select v->>'data' as giorno from fatti
    where id not like 'manuale|%' and coalesce(v->>'manuale','') <> 'true' and id not like '%|focus|%'
  ),
  sessioni as (
    select s.value as v
    from d, jsonb_array_elements(case when jsonb_typeof(d.dati->'sessioni') = 'array' then d.dati->'sessioni' else '[]'::jsonb end) s
    where jsonb_typeof(s.value) = 'object'
      and ((dal is null and not coalesce(s.value->>'data' ~ '^\d{4}-\d{2}-\d{2}$', false))
        or (s.value->>'data' ~ '^\d{4}-\d{2}-\d{2}$' and (dal is null or (s.value->>'data')::date >= dal) and (fino is null or (s.value->>'data')::date < fino)))
  ),
  piano_giorno as (select least(count(*), 16) as n from piano group by giorno),
  focus_giorno as (
    select least(count(*) filter (where privato.num(v->>'studioMin') >= 10), 12) as n,
           least(count(*) filter (where privato.num(v->>'studioMin') >= 90), 12) as profonde
    from sessioni group by v->>'data'
  ),
  giorni as (
    select v->>'data' as g from fatti
    where id not like 'manuale|%' and coalesce(v->>'manuale','') <> 'true'
      and privato.num(v->>'minuti') > 0 and v->>'data' ~ '^\d{4}-\d{2}-\d{2}$'
    union
    select v->>'data' from sessioni where privato.num(v->>'studioMin') > 0 and v->>'data' ~ '^\d{4}-\d{2}-\d{2}$'
  )
  select (coalesce((select sum(n) from piano_giorno), 0) * 10
        + coalesce((select sum(n) from focus_giorno), 0) * 15
        + coalesce((select sum(profonde) from focus_giorno), 0) * 10
        + (select count(*) from giorni) * 5)::integer;
$f$;

create or replace function privato.bonus_insieme_tra(u uuid, dal date, fino date) returns integer
language sql stable security definer set search_path to '' as $f$
  with sess as (
    select st.user_id, (s.value->>'id') as id,
           to_timestamp(privato.num(s.value->>'inizio') / 1000) as da, to_timestamp(privato.num(s.value->>'fine') / 1000) as a,
           privato.num(s.value->>'studioMin') as studio, s.value->>'data' as giorno
    from public.stato_utente st,
         jsonb_array_elements(case when jsonb_typeof(st.dati->'sessioni') = 'array' then st.dati->'sessioni' else '[]'::jsonb end) s
    where jsonb_typeof(s.value) = 'object' and (s.value->>'inizio') ~ '^\d+(\.\d+)?$' and (s.value->>'fine') ~ '^\d+(\.\d+)?$'
      and privato.num(s.value->>'studioMin') >= 25
      and (st.user_id = u or st.user_id in (
        select case when f.da = u then f.a else f.da end from public.amicizie f where f.stato = 'accettata' and u in (f.da, f.a)))
  ),
  mie as (select * from sess where user_id = u and (dal is null and fino is null or (giorno ~ '^\d{4}-\d{2}-\d{2}$'
          and (dal is null or giorno::date >= dal) and (fino is null or giorno::date < fino)))),
  premiate as (
    select distinct m.id, m.studio from mie m join sess o on o.user_id <> u
    where least(m.a, o.a) - greatest(m.da, o.da) >= interval '25 minutes'
  )
  select coalesce(sum(ceil((15 + case when studio >= 90 then 10 else 0 end) * 0.10)), 0)::integer from premiate;
$f$;

-- 4. Punti da Focus (stesso algoritmo di src/core/puntifocus.js): sessioni distinte per id, con inizio >= da_ms; minuti propri =
--    min(studioMin, durata, 180); la parte già coperta da sessioni precedenti (altro dispositivo) non conta, in proporzione;
--    tetto di 480 minuti al giorno; sotto 10 minuti la sessione non è valida; i minuti si cumulano e si arrotonda una volta sola.
create or replace function privato.punti_focus(u uuid, da_ms numeric) returns integer
language plpgsql stable security definer set search_path to '' as $f$
declare r record; cum numeric := 0; max_fine numeric := null; giorni jsonb := '{}'::jsonb;
        a numeric; b numeric; durata numeric; proprio numeric; libero numeric; occupato numeric; minuti numeric; gia numeric; giorno text;
begin
  for r in
    select * from (
      select distinct on (q.id) q.* from (
        select s.value->>'id' as id, (s.value->>'inizio')::numeric as inizio, (s.value->>'fine')::numeric as fine,
               (s.value->>'studioMin')::numeric as studio, s.value->>'data' as data_s, s.ordinality as ord
        from public.stato_utente st,
             jsonb_array_elements(case when jsonb_typeof(st.dati->'sessioni') = 'array' then st.dati->'sessioni' else '[]'::jsonb end) with ordinality as s(value, ordinality)
        where st.user_id = u and jsonb_typeof(s.value) = 'object' and coalesce(s.value->>'id', '') <> ''
          and (s.value->>'inizio') ~ '^\d+(\.\d+)?$' and (s.value->>'fine') ~ '^\d+(\.\d+)?$' and (s.value->>'studioMin') ~ '^\d+(\.\d+)?$'
      ) q where q.fine > q.inizio and q.studio > 0 and q.inizio >= da_ms
      order by q.id, q.ord
    ) z order by z.inizio, z.id collate "C"
  loop
    a := r.inizio / 60000; b := r.fine / 60000; durata := b - a;
    occupato := case when max_fine is null then 0 else greatest(0, least(b, max_fine) - a) end;
    libero := durata - occupato;
    max_fine := greatest(coalesce(max_fine, b), b);
    proprio := least(r.studio, durata, 180);
    continue when proprio < 10;
    minuti := round(proprio * (libero / durata), 3);
    giorno := coalesce(r.data_s, ((to_timestamp(r.inizio / 1000) at time zone 'Europe/Rome')::date)::text);
    gia := coalesce((giorni->>giorno)::numeric, 0);
    minuti := greatest(0, least(minuti, 480 - gia));
    continue when minuti <= 0;
    giorni := jsonb_set(giorni, array[giorno], to_jsonb(round(gia + minuti, 3)));
    cum := round(cum + minuti, 3);
  end loop;
  return floor(cum / 3 + 0.000000001)::integer;
end $f$;

-- 5. Il trigger dei punti: con attivazione null è IDENTICO a quello di oggi. Dopo l'attivazione:
--    punti = storici (vecchie regole fino al giorno T escluso, più premi già dichiarati, congelati) + Focus nuovo da T in poi.
create or replace function privato.punti_verificati() returns trigger
language plpgsql security definer set search_path to '' as $f$
declare b record; insieme integer; t timestamptz := privato.attivazione_focus(); fino date;
begin
  if t is null then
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
  end if;
  fino := (t at time zone 'Europe/Rome')::date;
  -- dopo l'attivazione il client non può più dichiarare premi: restano quelli già assegnati (già entro il tetto)
  new.premi := case when tg_op = 'UPDATE' then coalesce(old.premi, 0) else 0 end;
  new.punti_storici := privato.punti_base_tra(new.user_id, null, fino) + privato.bonus_insieme_tra(new.user_id, null, fino) + new.premi;
  new.punti_focus := privato.punti_focus(new.user_id, extract(epoch from t) * 1000);
  new.punti := new.punti_storici + new.punti_focus;
  new.livello := 1 + new.punti / 200;
  return new;
end $f$;

-- 6. Classifica della settimana: prima di T come oggi; dopo, vecchie regole fino a T più Focus nuovo dal lunedì (o da T)
create or replace function public.classifica_settimana(chi text)
returns table(user_id uuid, nome_utente text, nome_ospedale text, punti integer, livello integer, reparti integer, sono_io boolean)
language sql stable security definer set search_path to '' as $f$
  with lunedi as (select date_trunc('week', (now() at time zone 'Europe/Rome'))::date as dal),
       t as (select privato.attivazione_focus() as t)
  select g.user_id,
         case when privato.mm_in_revisione(g.user_id) and g.user_id <> auth.uid() then null else g.nome_utente end,
         case when privato.mm_in_revisione(g.user_id) and g.user_id <> auth.uid() then null else g.nome_ospedale end,
         case when (select t from t) is null
           then privato.punti_dal(g.user_id, (select dal from lunedi)) + privato.bonus_insieme(g.user_id, (select dal from lunedi))
           else privato.punti_base_tra(g.user_id, (select dal from lunedi), ((select t from t) at time zone 'Europe/Rome')::date)
              + privato.bonus_insieme_tra(g.user_id, (select dal from lunedi), ((select t from t) at time zone 'Europe/Rome')::date)
              + privato.punti_focus(g.user_id, greatest(extract(epoch from (select t from t)), extract(epoch from (((select dal from lunedi))::timestamp at time zone 'Europe/Rome'))) * 1000)
         end as punti,
         g.livello, cardinality(g.reparti), g.user_id = auth.uid()
  from public.giocatori g
  where auth.uid() is not null and case
    when chi = 'amici' then g.user_id = auth.uid() or g.user_id in (select privato.mm_amici())
    else g.in_classifica or g.user_id = auth.uid() end
  order by 4 desc, g.nome_utente
  limit 51;
$f$;

-- 7. Attivazione: un solo passo, una volta sola, mai nel passato. T = mezzanotte italiana del giorno dopo la chiamata, così il confine
--    cade tra due giorni interi (le vecchie regole contano per giorno) e nessuna sessione cade in due sistemi o in nessuno.
create or replace function privato.attiva_punti_focus() returns timestamptz
language plpgsql security definer set search_path to '' as $f$
declare t timestamptz;
begin
  if (select attivazione from privato.punti_focus_config where singleton) is not null then
    raise exception 'Il nuovo sistema dei punti è già attivo dal %', (select attivazione from privato.punti_focus_config where singleton);
  end if;
  t := (date_trunc('day', now() at time zone 'Europe/Rome') + interval '1 day') at time zone 'Europe/Rome';
  update privato.punti_focus_config set attivazione = t, attivata_il = now() where singleton and attivazione is null;
  perform set_config('mm.ricalcolo', '1', true);
  update public.giocatori set aggiornato = now();      -- ricalcola i totali con il trigger nuovo: i punti storici restano uguali
  perform set_config('mm.ricalcolo', '', true);
  return t;
end $f$;
revoke all on function privato.attiva_punti_focus() from public, anon, authenticated;

-- 8. Permessi: le funzioni nuove in `privato` come quelle esistenti (solo il proprietario); l'unica funzione che l'app può chiamare è la lettura di T.
revoke all on function privato.attivazione_focus() from public, anon, authenticated;
revoke all on function privato.num(text) from public, anon, authenticated;
revoke all on function privato.punti_base_tra(uuid, date, date) from public, anon, authenticated;
revoke all on function privato.bonus_insieme_tra(uuid, date, date) from public, anon, authenticated;
revoke all on function privato.punti_focus(uuid, numeric) from public, anon, authenticated;
create or replace function public.attivazione_punti_focus() returns timestamptz
language sql stable security definer set search_path to '' as $$ select privato.attivazione_focus() $$;
revoke all on function public.attivazione_punti_focus() from public, anon;
grant execute on function public.attivazione_punti_focus() to authenticated;
