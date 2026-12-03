# Migrazione proposta: MedlyPoints solo da Focus (BOZZA, NON APPLICATA)

Stato: scritta il 03/12/2026 leggendo le funzioni attuali del database (`privato.punti_base`, `punti_dal`, `punti_verificati`, `ricalcola_punti`). **Nessuna parte è stata eseguita.** Serve l'autorizzazione esplicita dell'utente. Il comportamento è lo stesso di `src/core/puntifocus.js` (1 punto ogni 3 minuti, minimo 10, tetti 180 e 480, sovrapposizioni contate una volta, sessioni distinte per `id`).

## Cosa cambia per lo studente
- I punti guadagnati finora diventano **Punti storici**: congelati al valore dell'istante `T`, contano per il livello e la classifica "sempre", non si spendono.
- Il **saldo spendibile** parte da 0 a `T` e cresce solo con il Focus effettivo iniziato da `T` in poi.
- Reparti già costruiti: restano (ereditati, livello 1, nessun costo nuovo). Nessun dato di studio, sessione o acquisto viene cancellato o modificato.
- Il livello pubblico = 1 + (storici + nuovi) / 200: nessuno scende di livello.

## Passi (additivi, reversibili)
1. Colonne nuove in `public.giocatori`: `punti_storici integer not null default 0`, `punti_focus integer not null default 0`. Nessuna colonna esistente viene toccata.
2. Costante `privato.attivazione_focus()` = `T` (timestamptz).
3. Funzione `privato.punti_focus(u uuid) returns integer`: legge `stato_utente.dati->'sessioni'` come `punti_base`, sceglie le sessioni con `inizio >= T` (ms), le ordina per `inizio`, toglie i duplicati per `id`, calcola per ognuna `min(studioMin, durata, minuti non coperti dalle sessioni precedenti, 180)`, applica il tetto di 480 minuti al giorno in ordine cronologico, scarta sotto i 10 minuti e somma `floor(minuti/3)`.
4. Congelamento, una sola volta e idempotente: `update public.giocatori set punti_storici = punti where punti_storici = 0` eseguito prima di cambiare il trigger.
5. Nuovo trigger `punti_verificati`: `punti_focus := privato.punti_focus(new.user_id)`, `punti := punti_storici + punti_focus`, `livello := 1 + punti / 200`, `premi := 0`. `bonus_insieme`, `punti_base` e `punti_dal` restano nel database ma non entrano più nel totale (rimozione solo con approvazione).
6. `classifica_settimana`: punti della settimana = `punti_focus` delle sessioni dal lunedì (stesso calcolo con data di inizio).

## Prova prima dell'approvazione finale
Eseguire tutto in una transazione annullata con almeno tre utenti di prova: (a) sessione interrotta, (b) stessa sessione duplicata, (c) due sessioni sovrapposte, (d) sessione iniziata prima di `T`, (e) 600 minuti in un giorno, (f) studio autonomo e ore a mano (0 punti). Confrontare ogni risultato con `puntiFocus()` di `src/core/puntifocus.js` sugli stessi dati: devono coincidere.

## Rollback
Ripristinare la definizione precedente di `punti_verificati` (testo riportato in `supabase/gioco.sql`); le colonne nuove si possono lasciare senza effetti.
