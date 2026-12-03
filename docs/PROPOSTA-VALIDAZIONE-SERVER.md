# Proposta: validazione lato server del piazzamento e dell'economia dell'ospedale

**Stato: solo proposta.** Nessuna migrazione scritta né applicata, nessun dato reale toccato. Serve l'autorizzazione di Alfonso prima di qualunque modifica al database o di pubblicare una funzione.

## 1. Il problema oggi

L'ospedale dello studente vive nel documento `stato_utente.dati.ospedale` (una riga per utente, `jsonb`, tetto 1 MB). La RLS garantisce che ognuno scriva solo il proprio, ma **il contenuto lo decide il client**. Chi usa un client modificato può scrivere acquisti a prezzo zero, posizioni sul corpo dell'ospedale, più cantieri dei costruttori, un saldo che non esiste.

Oggi la correttezza dipende da tre cose, tutte nel client:
1. le regole pure di `src/core/terreno.js` e `economia.js`, applicate al momento dell'azione;
2. le stesse regole applicate **in lettura** (`occupazione`, `riconcilia`), che riparano dati incoerenti e dichiarano il problema con un avviso;
3. l'unione deterministica `unisciOspedale`, che non perde mai un acquisto.

Questo protegge lo studente onesto da bug e conflitti tra dispositivi. **Non protegge dal barare.** Per il gioco in sé il danno è limitato (nessun dato di studio altrui, nessun costo reale), ma il profilo pubblico (`giocatori`: reparti, punti, livello) si vede in classifica e dagli amici, quindi il barare ha un effetto sugli altri.

I **punti** sono già calcolati dal database dai dati di studio (`privato.punti_base`, `gioco.sql`): non sono dichiarati dal client. Il resto (acquisti, posizioni, cantieri) invece sì.

## 2. Cosa va validato

| Regola | Dove vive oggi | Controllo server |
|---|---|---|
| Il reparto esiste e lo studente può acquistarlo (corso, stadio, livello) | `ospedale.js` | id in elenco noto; prezzo = prezzo di listino |
| Prezzo pagato = listino | `acquistaFocus` | rifiuto se `costo` ≠ listino |
| Saldo non negativo | `contoOspedale` | saldo = punti server − spesa, con la tolleranza dichiarata (vedi 4) |
| Costruttori: massimo per livello `[1,2,2,3,3,4]` | `contoOspedale` | cantieri attivi ≤ costruttori, con la tolleranza dichiarata |
| Durata cantiere = durata di stadio meno sinergie (max 30%) | `progressione.js`, `mappa.js` | `fine − inizio` entro il valore calcolabile |
| Potenziamento: 5 + 2,5 × stadio ore di Focus | `economia.js` | ore Focus lette dai dati di studio già nel documento |
| Posizione: dentro l'area, non su corpo/ingresso, niente sovrapposizioni | `terreno.js` | stessa funzione `validaPosizione` |
| Raggiungibilità dall'ingresso | `accessoGarantito` | stessa funzione |
| Acquisto duplicato (stesso reparto due volte) | id `reparto:<id>` univoco | id già presente = operazione idempotente |

## 3. Soluzione consigliata: una sola copia delle regole

Le regole del terreno sono JavaScript puro e senza dipendenze (`src/core/terreno.js`, `economia.js`, `ospedale.js`). Riscriverle in SQL creerebbe due versioni da tenere allineate: è esattamente il rischio che i test di oggi eliminano.

**Proposta: una Edge Function Supabase (`ospedale-scrivi`) che importa gli stessi moduli `src/core/`.** Deno esegue direttamente ES modules, quindi il codice resta uno solo e i 765 test lo coprono già.

Flusso:
1. Il client invia `{ base: <aggiornato visto>, ospedale: <documento proposto> }` con il JWT dell'utente (niente chiavi di servizio nel client).
2. La funzione apre una **transazione** e legge la riga con `SELECT ... FOR UPDATE`, così due richieste dello stesso utente si mettono in fila.
3. Esegue `unisciOspedale(server, client)` (deterministico), poi `riconcilia`, poi i controlli della tabella sopra.
4. Se tutto è coerente scrive il documento unito e aggiorna `aggiornato`; risponde con il documento finale e gli eventuali avvisi.
5. Se qualcosa è **falsificato** (prezzo diverso dal listino, reparto inesistente, posizione fuori area) risponde `422` con il motivo e non scrive nulla di quella parte.

Alternativa più leggera, da usare solo per i controlli strutturali: un `CHECK`/trigger SQL su `stato_utente` (dimensione, tipi, `acquisti` senza id duplicati). Non basta da solo: non conosce le regole del terreno.

## 4. Il vincolo che rende il problema diverso da un normale "valida e rifiuta"

L'app è **offline-first**: due dispositivi possono comprare e spostare senza rete, poi sincronizzarsi. Un server che rifiuta ciò che il client ha già mostrato come fatto produrrebbe l'esperienza peggiore (un reparto pagato che sparisce). Per questo le regole di oggi non annullano mai un acquisto concorrente: lo **dichiarano** (`debito`, `costruttoriOltre`, avvisi di conflitto).

Quindi il server deve distinguere:

- **Incoerenza onesta** (due dispositivi, stesso saldo, due acquisti): si accetta e si dichiara, come oggi. Il debito si copre con i punti futuri.
- **Falsificazione** (prezzo ≠ listino, reparto non esistente, posizione impossibile in sé, debito oltre un tetto ragionevole): si rifiuta.

Soglia proposta per il debito tollerato: la somma dei prezzi dei reparti acquistabili con un solo saldo da più dispositivi, cioè non oltre il prezzo massimo di listino (870) per dispositivo. Il tetto va confermato da Alfonso perché è una regola economica.

## 5. Richieste concorrenti e doppi acquisti

- **Serializzazione:** `SELECT ... FOR UPDATE` sulla riga dell'utente (la chiave è già `user_id`).
- **Versione ottimistica:** il client invia l'`aggiornato` che ha visto. Se il server è andato avanti, la funzione non rifiuta: **unisce** (le operazioni sono già commutative per id) e restituisce il risultato, che il client adotta.
- **Idempotenza:** ogni acquisto ha id `reparto:<id>` e ogni cantiere `cantiere:<id>:<timestamp>`. Rinviare la stessa richiesta (rete instabile) non crea un secondo acquisto né un secondo cantiere.
- **Saldo mai negativo senza dichiararlo:** il server ricalcola `saldo = punti_base − spesa` dai dati di studio, non da un campo inviato. Se l'operazione lo porta sotto zero oltre la tolleranza viene rifiutata; entro la tolleranza viene scritta con `debito`.

## 6. Posizioni degli amici (esperienza)

Oggi l'ospedale di un amico si disegna col piano regolatore (`PIANO_BASE`) perché il profilo pubblico `giocatori` non contiene posizioni. Per mostrare la vera disposizione servirebbe una colonna, per esempio `giocatori.mappa jsonb` con `{id: {c, r, rot}}`, popolata **dalla stessa funzione** (così arriva già validata) e con un `CHECK` sulla dimensione. Anche questo è una migrazione: non applicata.

## 7. Cosa NON cambia

Nessuna regola economica nuova, nessun cambio ai MedlyPoints (1 punto ogni 3 minuti effettivi di Focus, 200 punti per livello), costruttori `[1,2,2,3,3,4]`, spostamenti e progetti senza punti, potenziamenti 5 + 2,5 × stadio ore, sinergie −10% con massimo −30%. T resta nullo finché non lo attiva Alfonso.

## 8. Piano di attuazione (dopo l'autorizzazione)

1. Adattare i moduli `src/core/` perché si importino sia dall'app sia dalla funzione (già puri; da verificare gli alias `@core`).
2. Scrivere la funzione `ospedale-scrivi` con test su un progetto Supabase di prova, **non** su quello reale.
3. Migrazione: funzione SQL di appoggio per il blocco transazionale, eventuale colonna `giocatori.mappa`, `CHECK` strutturali. Con script di annullamento (come `proposte/punti_focus_rollback.sql`).
4. Client: la sincronizzazione dell'ospedale passa dalla funzione; il resto dello stato resta su `stato_utente`.
5. Prova su Preview con T ancora nullo, poi decisione sull'attivazione.

## 9. Rischi e limiti

- La funzione aggiunge una chiamata e un punto di guasto: se non risponde, il client deve poter continuare offline e riprovare (le operazioni sono idempotenti).
- Il server vede il documento intero, non le singole operazioni: la validazione è sul risultato, non sul gesto. Per un controllo per-operazione servirebbe un registro di operazioni, cambio più grande e non necessario ora.
- Non è stato possibile provare nulla di questo: nessun progetto di prova a disposizione e nessuna autorizzazione a toccare quello reale.
