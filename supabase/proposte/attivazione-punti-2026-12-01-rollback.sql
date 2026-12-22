-- ROLLBACK di attivazione-punti-2026-12-01.sql. NON applicato. Eseguire come proprietario delle tabelle (postgres).
-- Disattiva la regola nuova (T torna NULL) e ripristina i premi dalla copia. La migrazione 'punti_focus_dormiente' resta
-- installata; i dati di studio non sono mai stati toccati; la copia e il segno di esecuzione restano.
-- Si può rieseguire: i premi non vengono mai abbassati.
--
-- Attenzione (vedi supabase/prove/attivazione-punti-2026-12-01.md):
--  * l'app considera attiva la regola dal 1 dicembre anche se il database restituisce NULL (ATTIVAZIONE_PREDEFINITA):
--    questo script da solo non riporta l'app alle vecchie regole;
--  * con T NULL il prossimo salvataggio del profilo dall'app ricalcola i premi dal totale che l'app dichiara.

do $rollback$
begin
  if to_regclass('privato.backup_premi_2026_12') is null then raise exception 'Manca la copia dei premi: non faccio nulla'; end if;
  perform 1 from privato.punti_focus_config where singleton for update;
  lock table public.giocatori in share row exclusive mode;

  -- 1. Disattiva: il trigger e la classifica tornano alle regole di prima.
  update privato.punti_focus_config set attivazione = null, attivata_il = null where singleton;

  -- 2. Ricalcola tutti con le vecchie regole (anche chi si è iscritto dopo l'attivazione).
  perform set_config('mm.ricalcolo', '1', true);
  update public.giocatori set aggiornato = now();
  perform set_config('mm.ricalcolo', '', true);

  -- 3. Ripristina i premi: con mm.ricalcolo spento il trigger li ricava dal totale dichiarato (studio + bonus + premi),
  --    sempre entro il tetto di 110 per esame studiato. Se ci sono più copie vale il valore più alto.
  update public.giocatori g
     set punti = (select base from privato.punti_base(g.user_id)) + privato.bonus_insieme(g.user_id) + greatest(g.premi, b.premi)
    from (select user_id, max(premi) as premi from privato.backup_premi_2026_12 group by user_id) b
   where b.user_id = g.user_id;
end $rollback$;
