# Rapporto di collaudo finale: Hospital Builder (03/12/2026)

Branch `integrazione-fase-c`. T resta NULL nel database reale. Nessuna migrazione, nessun merge, nessun deploy in produzione, nessun dato reale toccato (tutte le prove usano un Supabase finto in memoria).

## 1. Verifica del codice
Riesaminati: `economia.js`, `mappa.js`, `ospedale.js` (unione), `sincronia.js`, `puntifocus.js`, `gioco.js`, `app/src/dati/economia.js` e `gioco.js`, `App.jsx`, `Ospedale.jsx`, `Oggi.jsx`, `Riepilogo.jsx`, `scena.js`, `Ospedale3D.jsx`.
- **T nullo = comportamento di prima**: con T nullo `useEconomia` restituisce il percorso di sempre, `useOspedale` usa il ramo di prima, la scena usa gli anelli (nessun `mappa`), Oggi e Riepilogo mostrano i testi di prima (`nuovoSistema()` falso). Testi di Ospedale, Turno, Percorso e Piano identici byte per byte al commit `4c48f38` (prova di prima, ripetuta sul codice di questi commit non necessaria: nessuna di queste parti è stata toccata dopo). Aggiunto test: l'unione di due ospedali senza progetti né mappa non crea chiavi nuove.
- **Bug trovato e corretto (blocco al rilascio, ora risolto)**: due dispositivi che acquistano lo stesso reparto prima di sincronizzare avevano acquisto unico ma **due cantieri** (id diversi per l'orario), quindi due costruttori occupati e, per le posizioni, risultati diversi a seconda di quale dispositivo univa. Ora `unisciOspedale` tiene un solo cantiere per reparto (e un solo potenziamento per reparto e livello, il più vecchio, a parità l'id minore) e per ogni reparto la posizione più recente, uguale su ogni dispositivo. Test aggiunti (4).
- Punti, saldo storico, costruttori, potenziamenti, sinergie, posizioni: coperti dai test del motore (`npm test`: 740 su 740) e dal ciclo simulato per Medicina e Odontoiatria.

## 2. Dispositivi
| Prova | Esito |
|---|---|
| Chromium desktop 1280×800 (Playwright, mouse) | **Superato**: 19 controlli su 19 |
| Emulazione iPad 820×1180 in Chromium (touch, user agent iPad) | **Superato** 14 su 14, ma **non è Safari** |
| Emulazione iPhone 390×844 in Chromium (touch, user agent iPhone) | **Superato** 14 su 14, ma **non è Safari** |
| **Safari su iPadOS reale** | **NON ESEGUIBILE**: nessun dispositivo disponibile. Non considerare superato |
| **Safari su iPhone reale** | **NON ESEGUIBILE**: idem. Non considerare superato |
| WebKit di Playwright | non installato in questo ambiente |

Controlli fatti (script `docs/collaudo/collaudo-browser.mjs`): nessun overflow orizzontale; scena 3D disegnata; trascinare la scena non scorre la pagina; acquisto con scelta di zona e posto (posto segnato con `aria-pressed`, scritto in `mappa`); un cantiere occupa un costruttore; foglio del reparto dentro lo schermo; spostamento registrato nel posto scelto senza costo; conteggio dei cantieri aggiornato; nessun errore di pagina. Screenshot in `scratchpad/collaudo/` (non nel repository).

## 3. Sincronia a due dispositivi (due contesti Chromium, server finto condiviso)
Acquisto contemporaneo dello stesso reparto in posti diversi, rete riunita: **un solo acquisto, un solo cantiere, stessa posizione e stesso saldo (80) su entrambi, nessun doppio addebito, nessun errore**. Superato dopo la correzione. Non provato con il Supabase reale né con Realtime.
Nota di comportamento (non nuova): due dispositivi offline che spendono entrambi tutto il saldo possono sommare spese oltre i punti guadagnati; il saldo mostrato si ferma a 0 (regola di sempre), nessun dato si perde.

## 4. Preview
- Commit del codice: `ec460f8` (correzione dell'unione); commit con script e rapporto: `bb682c7`. `890cf28` (rapporto dei blocchi) ha avuto la sua Preview READY. Un ultimo commit solo di documentazione chiude questo rapporto: il codice è quello di `ec460f8`.
- Preview di `bb682c7`: https://medlymate-mxlfz7cxw-alfonsoderosa333-1924.vercel.app (alias `medlymate-git-integrazione-fase-c-alfonsoderosa333-1924.vercel.app`), build **READY** in circa 10 secondi.
- Corrispondenza: la pagina servita carica gli stessi file con gli stessi hash della build locale dello stesso codice (`index-BrLzJilv.js`, `index-DSI0kUmS.css`, `base-DHw1vIj7.js`, `use-reduced-motion-DwdwY1ex.js`, `preload-helper-CQVn7PnU.js`, `rolldown-runtime-WkwZ5CU-.js`).
- Test sulla Preview: **non eseguibili da qui** (gli host Vercel non si raggiungono da questo ambiente se non tramite lo strumento MCP, che legge solo pagine). Gli stessi test nel browser sono stati eseguiti sulla build locale identica (`vite preview`).

## 6. Checklist per il rilascio (da NON eseguire senza nuova autorizzazione)
1. Collaudo su Safari iPhone e iPad reali sulla Preview, con un ambiente in cui T sia nel passato (o un account di prova): mappa, scelta del posto, spostamento, fogli, touch, scroll, installazione sulla Home.
2. Decidere se risolvere prima del rilascio i miglioramenti 1 e 3 della sezione 5.
3. Autorizzazione esplicita alla pubblicazione in produzione (merge o push sul branch di produzione `claude/intelligent-davinci-t9s71x`).
4. Dopo la pubblicazione, controllare con T ancora NULL che Ospedale, Turno, Percorso e Piano siano identici a prima (stessa prova di `prove/economia.mjs`).
5. Controllare il database reale (sola lettura): `attivazione_punti_focus()` NULL, 10 giocatori, somma punti invariata.
6. Autorizzazione esplicita per T: Passo 3 di `docs/SEQUENZA-ATTIVAZIONE-PUNTI.md` (solo dopo che l'app è pubblicata).
7. Dopo T: provare con un account di prova un acquisto, uno spostamento e un potenziamento, e verificare il saldo; tenere pronto il piano di ritorno descritto nella sequenza di attivazione.

## 5. Criticità residue
**Blocchi al rilascio**: nessuno noto dopo la correzione, **a condizione** di fare il collaudo su Safari iPhone/iPad reali (non eseguito) prima di pubblicare.
**Miglioramenti non indispensabili**:
1. Su iPad in verticale il foglio di scelta del posto copre il centro della scena: il posto scelto, evidenziato in oro, non si vede mentre si sceglie (si vede a foglio chiuso e nell'elenco).
2. I posti non si scelgono toccando la scena, ma dall'elenco.
3. L'orologio dell'app batte al minuto: un lavoro finito, in particolare uno spostamento istantaneo, risulta "in corso" fino a 60 secondi.
4. Il server non convalida le posizioni né i cantieri dichiarati dall'app (come per i reparti del profilo pubblico).
5. Prestazioni della scena con tutti i reparti non misurate su dispositivi veri.
