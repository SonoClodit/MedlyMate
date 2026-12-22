-- PROPOSTA DA APPROVARE, NON APPLICATA al database di produzione. Provata solo in un Postgres locale
-- (supabase/prove/attivazione-punti-2026-12-01.md). Rollback: attivazione-punti-2026-12-01-rollback.sql.
--
-- Presuppone la migrazione 'punti_focus_dormiente' (supabase/proposte/punti_focus.sql) già installata con attivazione NULL.
-- Va eseguita dal proprietario delle tabelle (ruolo postgres). È un unico blocco: o riesce tutta o non cambia nulla.
--
-- Decisioni approvate:
--  A. T = 1 dicembre 2026, mezzanotte italiana, fissa qui sotto. Non si usa privato.attiva_punti_focus(), che mette T a domani
--     e non accetta date passate. T è nel passato: da T in poi contano solo i minuti di Focus, anche per i giorni già trascorsi,
--     quindi un utente può avere MENO punti (e un livello più basso) di quelli che vede oggi nel database.
--  B. Timbri e sigilli (giocatori.premi) vanno a zero, dopo una copia in privato.backup_premi_2026_12.
--  C. Il bonus «studio insieme» non conta più dal 1 dicembre. Non serve cambiare funzioni: lo dà già il ramo attivo di
--     privato.punti_verificati e di public.classifica_settimana (migrazione installata). Lì, con T valorizzata:
--       punti = punti_base_tra(.., < 1 dic) + bonus_insieme_tra(.., < 1 dic) + premi (0) + punti_focus(da T)
--     privato.bonus_insieme_tra è chiamata solo con limite superiore 1 dicembre (data della sessione), e
--     privato.punti_focus non ha nessun bonus. Il bonus maturato fino al 30 novembre resta nei punti storici.
--     public.mio_bonus_insieme() continua a restituire il totale di sempre, ma il database non lo somma più ai punti.
--
-- Una sola esecuzione: il segno in privato.attivazioni_punti resta anche dopo il rollback. Per rifarla serve cancellarlo a mano.

do $attivazione$
declare
  t constant timestamptz := timestamp '2026-12-01 00:00:00' at time zone 'Europe/Rome';
  adesso_t timestamptz;
begin
  -- 0. Controlli. La riga di configurazione resta bloccata: due esecuzioni insieme vanno in fila.
  select attivazione into adesso_t from privato.punti_focus_config where singleton for update;
  if not found then raise exception 'Manca la riga di privato.punti_focus_config: la migrazione non è installata'; end if;
  if adesso_t is not null then raise exception 'I punti da Focus sono già attivi dal %: non faccio nulla', adesso_t; end if;

  create table if not exists privato.attivazioni_punti (nome text primary key, eseguita_il timestamptz not null default now());
  revoke all on privato.attivazioni_punti from public, anon, authenticated;
  if exists (select 1 from privato.attivazioni_punti where nome = '2026-12-01') then
    raise exception 'Questa attivazione è già stata eseguita una volta: non faccio nulla';
  end if;
  insert into privato.attivazioni_punti (nome) values ('2026-12-01');

  -- nessun profilo cambia tra la copia e l'azzeramento
  lock table public.giocatori in share row exclusive mode;

  -- 1. Copia di sicurezza. Se la tabella esiste già si aggiungono righe con la data di oggi: le vecchie non si toccano.
  --    La cancellazione dell'account porta via anche la copia.
  create table if not exists privato.backup_premi_2026_12 (
    user_id uuid not null references auth.users on delete cascade,
    punti integer not null,
    premi integer not null,
    livello integer not null,
    salvato_il timestamptz not null default now(),
    primary key (user_id, salvato_il)
  );
  revoke all on privato.backup_premi_2026_12 from public, anon, authenticated;
  insert into privato.backup_premi_2026_12 (user_id, punti, premi, livello)
    select user_id, punti, premi, livello from public.giocatori;

  -- 2. Premi a zero, mentre T è ancora NULL. Con attivazione NULL e mm.ricalcolo spento il trigger calcola
  --    premi = punti dichiarati - studio - bonus (mai sotto 0): dichiarando 0 i premi diventano 0.
  --    (Dopo l'attivazione il trigger tiene i premi vecchi e un semplice «set premi = 0» non avrebbe effetto.)
  perform set_config('mm.ricalcolo', '', true);
  update public.giocatori set punti = 0;
  if exists (select 1 from public.giocatori where premi <> 0) then raise exception 'Premi non azzerati: annullo tutto'; end if;

  -- 3. Attivazione con la data approvata.
  update privato.punti_focus_config set attivazione = t, attivata_il = now() where singleton and attivazione is null;

  -- 4. Ricalcolo dei totali con il trigger nuovo, come fa privato.attiva_punti_focus().
  perform set_config('mm.ricalcolo', '1', true);
  update public.giocatori set aggiornato = now();
  perform set_config('mm.ricalcolo', '', true);

  if exists (select 1 from public.giocatori where premi <> 0 or punti <> punti_storici + punti_focus or livello <> 1 + punti / 200) then
    raise exception 'Totali incoerenti dopo il ricalcolo: annullo tutto';
  end if;
end $attivazione$;
