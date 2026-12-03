-- Prova della migrazione punti_focus.sql su un Postgres locale con quattro utenti di prova (nessun dato reale).
-- u0: nessun dato. u1: dati incompleti. u2: punti e premi, reparti già costruiti. u3: amico di u2, sessioni sovrapposte.
\set ON_ERROR_STOP on
\pset format aligned
create or replace function pg_temp.sess(id text, inizio timestamptz, minuti numeric, studio numeric, giorno text default null) returns jsonb language sql as $$
  select jsonb_build_object('id', id, 'data', coalesce(giorno, (inizio at time zone 'Europe/Rome')::date::text), 'inizio', (extract(epoch from inizio)*1000)::bigint,
    'fine', (extract(epoch from inizio + minuti * interval '1 minute')*1000)::bigint, 'studioMin', studio) $$;

insert into auth.users values ('00000000-0000-0000-0000-000000000000'),('11111111-0000-0000-0000-000000000001'),('22222222-0000-0000-0000-000000000002'),('33333333-0000-0000-0000-000000000003');
select set_config('test.uid','22222222-0000-0000-0000-000000000002',false);
insert into public.amicizie values ('22222222-0000-0000-0000-000000000002','33333333-0000-0000-0000-000000000003','accettata');

-- stato di studio PRIMA dell'attivazione (sessioni dei giorni scorsi)
insert into public.stato_utente(user_id, dati) values
 ('11111111-0000-0000-0000-000000000001', '{"sessioni":[{"id":"x"},null,{"studioMin":30}],"fatti":"non-un-oggetto"}'),
 ('22222222-0000-0000-0000-000000000002', jsonb_build_object(
   'fatti', jsonb_build_object('E|1', jsonb_build_object('esameId','E','minuti',60,'data',(now()-interval '5 days')::date::text), 'E|autonomo|a', jsonb_build_object('esameId','E','minuti',999,'data',(now()-interval '2 days')::date::text,'manuale',true,'autonomo',true)),
   'sessioni', jsonb_build_array(pg_temp.sess('s1', now()-interval '4 days', 60, 55), pg_temp.sess('s2', now()-interval '3 days', 100, 95), pg_temp.sess('s3', now()-interval '1 day', 40, 30)))),
 ('33333333-0000-0000-0000-000000000003', jsonb_build_object(
   'sessioni', jsonb_build_array(pg_temp.sess('t1', now()-interval '3 days', 100, 95), pg_temp.sess('t2', now()-interval '2 days', 30, 28))));
insert into public.giocatori(user_id, nome_utente, nome_ospedale, reparti, punti, in_classifica) values
 ('00000000-0000-0000-0000-000000000000','u0','Zero','{}',0,true),
 ('11111111-0000-0000-0000-000000000001','u1','Uno','{}',0,true),
 ('22222222-0000-0000-0000-000000000002','u2','Due','{laboratorio,giardino,radiologia}',400,true),   -- 400 dichiarati dal client: premi derivati
 ('33333333-0000-0000-0000-000000000003','u3','Tre','{laboratorio,medicina-generale}',0,true);
update public.giocatori set aggiornato = now();

create temp table prima as select user_id, punti, premi, livello, reparti from public.giocatori;
\echo === PRIMA (vecchio sistema) ===
select left(user_id::text,2) u, punti, premi, livello, reparti from prima order by 1;

\echo === 0. con attivazione NULL il comportamento è invariato (la migrazione è dormiente) ===
select (select count(*) from public.giocatori g join prima p using (user_id) where g.punti = p.punti and g.livello = p.livello) = 4 as invariato;
select privato.attivazione_focus() is null as dormiente;

\echo === ATTIVAZIONE ===
select privato.attiva_punti_focus() as t \gset
select :'t'::timestamptz > now() as t_nel_futuro, (:'t'::timestamptz at time zone 'Europe/Rome')::time = '00:00' as t_a_mezzanotte_italiana;
\echo === DOPO (T attivo, nessuna sessione nuova ancora) ===
select left(g.user_id::text,2) u, g.punti, g.punti_storici, g.punti_focus, g.premi, g.livello, g.reparti from public.giocatori g order by 1;
\echo === Nessuna perdita: storici = punti di prima, livello >= prima, reparti identici ===
select bool_and(g.punti_storici = p.punti) as storici_uguali_ai_punti_di_prima, bool_and(g.livello >= p.livello) as livello_non_scende,
       bool_and(g.reparti = p.reparti) as reparti_identici, bool_and(g.punti_focus = 0) as nessun_punto_nuovo_retroattivo
from public.giocatori g join prima p using (user_id);

\echo === seconda attivazione rifiutata, T unico ===
do $$ begin perform privato.attiva_punti_focus(); raise exception 'NON DOVEVA RIUSCIRE'; exception when others then raise notice 'rifiutata: %', sqlerrm; end $$;
do $$ begin insert into privato.punti_focus_config(singleton) values (false); raise exception 'NON DOVEVA RIUSCIRE'; exception when check_violation then raise notice 'seconda riga rifiutata'; end $$;
select has_function_privilege('authenticated','privato.attiva_punti_focus()','execute') as authenticated_puo_attivare;

\echo === DOPO T: sessioni nuove (inizio >= T) di u2 e u3, sovrapposte, più una sessione vecchia sincronizzata in ritardo e un doppione ===
update public.stato_utente set dati = jsonb_set(dati, '{sessioni}', dati->'sessioni' || jsonb_build_array(
    pg_temp.sess('n1', :'t'::timestamptz + interval '10 hours', 60, 60),
    pg_temp.sess('n1', :'t'::timestamptz + interval '10 hours', 60, 60),                          -- doppione
    pg_temp.sess('n2', :'t'::timestamptz + interval '10 hours 30 minutes', 60, 60),               -- sovrapposta a metà con n1 (altro dispositivo)
    pg_temp.sess('n3', :'t'::timestamptz + interval '1 day 9 hours', 200, 200),                   -- tetto 180
    pg_temp.sess('n4', :'t'::timestamptz + interval '1 day 15 hours', 9, 9),                       -- sotto 10 minuti
    pg_temp.sess('v1', :'t'::timestamptz - interval '3 hours', 50, 50)))                          -- iniziata prima di T, arrivata dopo
  where user_id = '22222222-0000-0000-0000-000000000002';
update public.stato_utente set dati = jsonb_set(dati, '{sessioni}', dati->'sessioni' || jsonb_build_array(pg_temp.sess('m1', :'t'::timestamptz + interval '2 days 8 hours', 25, 25)))
  where user_id = '33333333-0000-0000-0000-000000000003';
select left(g.user_id::text,2) u, g.punti, g.punti_storici, g.punti_focus, g.livello from public.giocatori g order by 1;
update public.stato_utente set dati = jsonb_set(dati, '{sessioni}', dati->'sessioni' || '[{"id":"y","inizio":"abc","fine":5,"studioMin":"xyz"},{"id":"z","inizio":1,"fine":2,"studioMin":null}]'::jsonb) where user_id='11111111-0000-0000-0000-000000000001';
select 'dati malformati dopo T: nessun errore, punti_focus u1 =' as nota, punti_focus from public.giocatori where user_id='11111111-0000-0000-0000-000000000001';
update public.stato_utente set dati = jsonb_set(dati, '{sessioni}', (dati->'sessioni') - 3 - 3) where user_id='11111111-0000-0000-0000-000000000001';   -- ripulisce (le vecchie regole non reggono valori non numerici: limite già presente oggi)
\echo === Spiegazione dei 20 punti: la sessione v1 (50 min, iniziata prima di T, sincronizzata dopo) vale con le vecchie regole 15 (sessione Focus da 10 min) + 5 (giorno con studio, giorno nuovo) ===
select (select punti_storici from public.giocatori where user_id='22222222-0000-0000-0000-000000000002')
       as storici_u2_con_v1,
       (select punti from prima where user_id='22222222-0000-0000-0000-000000000002') as punti_prima,
       (select punti_storici from public.giocatori where user_id='22222222-0000-0000-0000-000000000002')
     - (select punti from prima where user_id='22222222-0000-0000-0000-000000000002') as differenza,
       privato.punti_base_tra('22222222-0000-0000-0000-000000000002', ((:'t'::timestamptz at time zone 'Europe/Rome')::date - 1), ((:'t'::timestamptz at time zone 'Europe/Rome')::date)) as vecchie_regole_sul_giorno_di_v1;
\echo === Controllo di partizione: la sessione v1 (prima di T) va nello storico, non nei punti nuovi ===
select (select punti_storici from public.giocatori where user_id='22222222-0000-0000-0000-000000000002') > (select punti from prima where user_id='22222222-0000-0000-0000-000000000002') as v1_in_ritardo_conta_nello_storico,
       privato.punti_focus('22222222-0000-0000-0000-000000000002', extract(epoch from :'t'::timestamptz)*1000) as focus_u2_atteso_calcolato_ora;
\echo === Il giorno dopo la stessa sessione rimane contata una volta sola (ricalcolo, non incremento) ===
update public.giocatori set aggiornato = now(); update public.giocatori set aggiornato = now();
select left(user_id::text,2) u, punti, punti_storici, punti_focus from public.giocatori order by 1;
\echo === Classifica della settimana (dopo T) ===
select nome_utente, punti from public.classifica_settimana('tutti') order by 2 desc, 1;

\echo === ROLLBACK ===
\i supabase/proposte/punti_focus_rollback.sql
select left(g.user_id::text,2) u, g.punti, g.livello, g.reparti from public.giocatori g order by 1;
select privato.attivazione_focus() is null as di_nuovo_dormiente;
