# Rapporto finale migrazione MedlyPoints solo Focus (03/12/2026)

Stato: **non applicata** al database condiviso. Proposta in `supabase/proposte/punti_focus.sql`, rollback in `punti_focus_rollback.sql`, prove in `supabase/prove/` su PostgreSQL 16 locale (nessun contatto con Supabase). Commit e3f3bb5 su `integrazione-fase-c`.

## Prima / dopo sui tre utenti di prova (più uno vuoto)
| Utente | Caso | Punti prima | Dopo attivazione | di cui storici / Focus | Livello | Reparti |
|---|---|---|---|---|---|---|
| u0 | nessun dato | 0 | 0 | 0 / 0 | 1 | invariati |
| u1 | dati incompleti | 15 | 15 | 15 / 0 | 1 | invariati |
| u2 | punti, premi 110, 3 reparti | 198 | 198 | 198 / 0 | 1 | invariati |
| u3 | amico di u2, sessioni sovrapposte | 53 | 53 | 53 / 0 | 1 | invariati |
Dopo sessioni nuove (dopo T): u2 308 (218 storici + 90 Focus), u3 61 (53 + 8): nessun punto perso, il livello non scende, i reparti sono identici.

**Perché u2 passa da 198 a 218 storici (+20).** Sono due scenari diversi della stessa prova. Alla riga "198 → 198" non c'è ancora nessuna sessione nuova. Poi la prova aggiunge a u2 una sessione `v1` di 50 minuti iniziata 3 ore *prima* di T e arrivata dopo l'attivazione (altro dispositivo sincronizzato in ritardo). Essendo di prima di T conta nello storico con le vecchie regole: 15 punti (sessione Focus da almeno 10 minuti) + 5 (giorno con studio, giorno nuovo) = 20. Il test lo verifica (`vecchie_regole_sul_giorno_di_v1 = 20`, differenza 20). I 90 Focus sono i soli punti nuovi: n1+n2 sovrapposte a metà = 90 minuti non sovrapposti (30 punti), n3 limitata a 180 minuti (60 punti), n4 sotto 10 minuti esclusa. Nessun punto è perso né contato due volte.

## Verifiche fatte (automatiche, locali)
- 683/683 test, build ok. `puntiFocus` JS e `privato.punti_focus` SQL identici su 300 casi casuali con sovrapposizioni, duplicati e arrotondamenti (`supabase/prove/equivalenza.mjs`).
- Minuti residui cumulati (un solo arrotondamento sul totale), sovrapposizioni parziali ripartite in proporzione, tetto 180 min per sessione e 480 al giorno, minimo 10 min, id duplicati contati una volta.
- Migrazione dormiente finché non si esegue `privato.attiva_punti_focus()`: con attivazione NULL il comportamento è identico a oggi.
- Dati vuoti, incompleti (sessione senza data, `fatti` non oggetto), malformati dopo T: nessun errore nel trigger.

## T (istante di attivazione)
Una sola riga di configurazione; valorizzabile una volta (la seconda attivazione è rifiutata); l'utente `authenticated` non può attivarla; T = mezzanotte italiana del giorno dopo l'attivazione, quindi sempre nel futuro e mai retroattivo. Vecchie regole contano i giorni `data` < giorno di T, le nuove le sessioni con `inizio` ≥ T: i due insiemi non hanno buchi né sovrapposizioni. Una sessione di prima di T sincronizzata in ritardo resta storica, non genera punti nuovi.

## Doppio conteggio
`punti = punti_storici + punti_focus`; i premi (timbri, sigilli) sono congelati all'attivazione; un solo percorso di calcolo nel trigger; il ricalcolo è idempotente (ricalcola, non incrementa), verificato ripetendolo.

## Rollback (`punti_focus_rollback.sql`)
Ripristina le funzioni e i trigger di prima e rimette la migrazione dormiente. Provato: punti tornano al vecchio calcolo, reparti e livelli non cambiano, nessun dato cancellato. Limiti: dopo il rollback i punti si ricalcolano con le vecchie regole sui dati attuali (quindi le sessioni Focus fatte dopo T tornano a valere con le vecchie regole); le vecchie funzioni falliscono se `studioMin` è non numerico (fragilità già presente oggi, non introdotta qui): se succede, correggere il dato prima del rollback.

## Scrittura locale (D1)
`scrivi()` ora restituisce false se localStorage fallisce; lo studio autonomo mostra "Non sono riuscito a salvare: riprova" e non conferma. Verificato in Chromium (non WebKit né Safari): doppio e triplo tocco 1 registrazione, ricarica 1, nuova registrazione volontaria 2, dopo 2,3 s 3, scrittura forzata fallita: 0 su disco e riprova riuscita con 1.

## Non verificato
Safari/iPad/iPhone (servono i dispositivi; WebKit non è installato qui e non equivarrebbe a Safari iOS). Esecuzione sul database vero di Supabase. Collegamento dell'app (saldo, regole degli stadi, mappa, costruzione) al nuovo sistema.

## Prossimo passo, dopo la tua autorizzazione
Applicare la migrazione, attivare T, collegare l'app (saldo = punti nuovi − spese dopo T, reparti già costruiti a costo 0, regola degli stadi per principali).
