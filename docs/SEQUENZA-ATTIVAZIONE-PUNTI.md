# Sequenza definitiva: migrazione, attivazione, rollback (03/12/2026)

Esito dell'audit in sola lettura sul database reale (progetto `medlymate`, Postgres 17.12): nessun problema bloccante. Nulla è stato scritto sul database.

## Audit (letture del 03/12/2026)
- Funzioni attuali identiche a quelle usate nelle prove locali (stesso hash MD5 di `punti_base`, `punti_dal`, `punti_verificati`, `ricalcola_punti`, `bonus_insieme`, `classifica_settimana`). Trigger: `giocatori_punti_verificati` (BEFORE INSERT/UPDATE), `giocatori_nome_cambiato`, `stato_utente_ricalcola_punti`. RLS attiva su tutte le tabelle. Colonne e funzioni nuove non ancora presenti.
- Dati: 10 giocatori, 11 stati, 10 amicizie; 3 in classifica; max 422 punti, livello massimo 3, 2 reparti (1 giocatore). 18 sessioni di 5 utenti (30/11–02/12), 23 voci in `fatti`.
- `studioMin`: 18 su 18 numerici; nessuna stringa, nulla di nullo o di altro tipo, nessun negativo. Una sessione da 180 minuti esatti (il nuovo tetto la lascia intera). Tutte con id, data, inizio e fine validi. Tipi di `fatti` e `sessioni` corretti in tutti gli stati. Nessun dato malformato: il rollback è praticabile sui dati presenti.
- Prova su copia dei dati reali (solo sessioni e fatti, id sostituiti, nessun nome): vecchio sistema 20/30/40/160/220 punti (uguali ai valori di produzione), dopo l'attivazione 20/30/40/160/220 (tutti storici, 0 Focus), livelli uguali, dopo il rollback gli stessi valori e le funzioni tornano con gli stessi hash di produzione.
- Rischi trovati: (1) un utente ha 190 punti salvati contro 192 ricalcolati oggi: il bonus "studio insieme" dipende dalle sessioni degli amici e può cambiare senza che il suo profilo venga ricalcolato. All'attivazione il ricalcolo lo porta a 192 (+2, mai una perdita). (2) Un `stato_utente` senza `giocatori` (utente senza profilo di gioco): non ha punti, non è toccato. (3) Le colonne nuove `punti_storici` e `punti_focus` nascono scrivibili dal client come le altre: prima dell'attivazione non servono a niente, dopo il trigger le riscrive sempre. Nessun rischio di perdita di punti, livelli, sessioni o reparti.
- Correzione minima aggiunta alla proposta (sezione 8): revoca esplicita dei permessi sulle funzioni nuove di `privato` e funzione `public.attivazione_punti_focus()` (sola lettura di T, per l'app); il rollback la elimina. Test locali rifatti: 683/683.

## Sequenza
Prima di ogni passo: rilettura di `select count(*), sum(punti), max(livello), sum(cardinality(reparti)) from public.giocatori` e copia dei valori per utente (id, punti, premi, livello, reparti) da confrontare dopo.

1. **Applicare la migrazione (dormiente)** con `apply_migration` usando `supabase/proposte/punti_focus.sql` (una transazione). Verifiche: colonne `punti_storici`, `punti_focus` presenti con 0; `select privato.attivazione_focus()` è NULL; punti, livelli e reparti di ogni utente identici alla copia; hash di `punti_verificati` cambiato ma con ramo dormiente identico (prova: aggiornare un profilo di prova non cambia i punti); `get_advisors` senza nuovi avvisi. Il sistema continua a funzionare come oggi.
2. **App pronta prima di T.** Pubblicare (con il tuo permesso) la versione dell'app che legge `attivazione_punti_focus()`, calcola il saldo con punti nuovi meno spese dopo T, assegna ai reparti già costruiti costo 0 e usa la regola degli stadi. Finché T è NULL deve comportarsi come oggi. Non attivare T prima: l'app attuale calcola i punti in locale con le vecchie regole.
3. **Attivazione** (solo dopo la tua autorizzazione esplicita e a orario tranquillo): `select privato.attiva_punti_focus();` (ruolo postgres). Imposta T alla mezzanotte italiana del giorno dopo e ricalcola i giocatori. Verifiche: T futuro e a mezzanotte italiana; `punti = punti_storici` per tutti, `punti_focus = 0`; punti, livelli e reparti uguali alla copia (l'unica differenza ammessa è l'eventuale +2 del bonus ricalcolato); seconda chiamata rifiutata; `authenticated` non può attivare.
4. **Dopo T** (giorno seguente): una sessione Focus di prova di un utente di prova vale 1 punto ogni 3 minuti, sessione da 9 minuti 0, due sessioni sovrapposte contate una volta; classifica della settimana coerente; storici invariati.
5. **Monitoraggio** per 48 ore: confronto dei punti storici con la copia iniziale (non devono mai scendere), log del database senza errori del trigger.

## Rollback
- Fino a T: eseguire `supabase/proposte/punti_focus_rollback.sql`: ripristina `punti_verificati` e `classifica_settimana` alle versioni di prima, elimina le funzioni nuove e la lettura di T, lascia le colonne e la tabella di configurazione (inerti). Controllo: hash delle due funzioni uguali a quelli registrati (`punti_verificati` 8500509e…, `classifica_settimana` 8417dbd5…), punti uguali alla copia.
- Dopo T: lo stesso script; le sessioni Focus fatte dopo T tornano a valere con le vecchie regole, quindi i punti possono essere superiori a quelli del nuovo sistema ma non inferiori agli storici. Nessun dato viene cancellato.
- Se un dato `studioMin` non numerico entra prima del rollback, correggerlo prima (le funzioni vecchie lo rifiutano già oggi).

## Non verificato
Migrazione sul database vero (mai eseguita), Safari/iPad/iPhone, app collegata al nuovo sistema.

## Passo 1 eseguito (03/12/2026, ~10:10 UTC)
Migrazione `punti_focus_dormiente` (contenuto di `supabase/proposte/punti_focus.sql` al commit 55288ca) applicata al database reale con `apply_migration`, **dormiente**: T non attivato (`privato.attivazione_focus()` = NULL, riga di configurazione con attivazione e attivata_il vuoti).
Verifiche dopo l'applicazione:
- 10 giocatori: punti, premi, livelli e reparti identici all'audit (es. 422/190/livello 3/2 reparti; 190/20; 40; 30; 20; cinque a 0); `punti_storici` e `punti_focus` a 0 per tutti; 11 stati identici (stesso hash prima e dopo); 3 trigger presenti come prima.
- Funzioni precedenti invariate (hash uguali: `punti_base`, `punti_dal`, `bonus_insieme`, `ricalcola_punti`, `classifica`, `mio_bonus_insieme`); cambiate solo `punti_verificati` e `classifica_settimana` (ramo dormiente identico al precedente).
- Permessi: tutte le funzioni nuove di `privato` eseguibili solo dal proprietario; `public.attivazione_punti_focus()` eseguibile da `authenticated`, non da `anon`, e restituisce NULL. Avvisi di sicurezza: solo quello atteso per questa funzione, come per le altre chiamate dall'app.
- Simulazione sul database reale senza scrivere: storici previsti all'attivazione = punti di oggi per tutti (un utente 190 salvati → 192 ricalcolati, +2 del bonus come da audit); punti Focus da T = 0 per tutti; nessuna assegnazione retroattiva.
