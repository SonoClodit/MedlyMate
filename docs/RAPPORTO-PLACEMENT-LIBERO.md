# Rapporto: nuovo sistema di piazzamento dell'Hospital Builder

Branch `integrazione-fase-c`. Vale solo dopo l'attivazione (T). Con T nullo resta il comportamento di prima (anelli fissi): T non è stato toccato.

## Cosa è cambiato rispetto al sistema vecchio

| Prima (zone e slot) | Ora (terreno libero) |
|---|---|
| 9 zone, posti numerati, scelta da elenco | Terreno continuo 32×32 con griglia; si trascina il reparto dove si vuole |
| Posto valido = slot libero | Fantasma verde/rosso, motivo scritto sotto il nome, Conferma disabilitata se non valido |
| Un solo ingombro | Ingombro per reparto: 2×2, 3×2, 3×3 per stadio; sala congressi 4×3; rotazione di 90° |
| Spostamento via nuova scelta di slot | "Sposta il reparto": fantasma, conferma o annulla; livello, potenziamenti, storico e avanzamento restano |
| Sinergie per zona | Sinergia se due reparti finiti sono a ≤2 celle (≤4 se nella stessa area tematica); ricalcolata dalla nuova posizione |
| `mappa.js` con zone/slot | `src/core/terreno.js` (puro, condiviso da interfaccia e dati); `mappa.js` tiene solo `riduzioneDurata` |

Economia invariata: spostare non costa MedlyPoints, costruttori e durate come prima, sinergie -10% ciascuna, massimo -30%.

## Touch e mouse
Il tocco su un reparto lo apre; un dito vicino al fantasma lo trascina (calamita di 38 px); un dito altrove fa pan; due dita zoom e pan (il secondo dito annulla il trascinamento, quindi niente conflitti). Un tap su un punto libero sposta lì il fantasma. Ai bordi la vista scorre da sola. Mouse: sinistro pan/trascina, destro ruota, rotellina zoom. Tastiera: frecce, `R`, Esc. Per chi non vuole trascinare: pulsante Ruota e frecce di una cella nella barra. La barra sta sopra la mappa, la scena si allunga e il pannello non copre l'area.

## Integrità e sincronizzazione
- Le regole (dentro l'area, non su corpo/ingresso, niente sovrapposizioni) sono applicate anche in lettura (`economia.occupazione`): dati corrotti o in conflitto dopo la sincronizzazione vengono spostati al posto valido più vicino in modo deterministico, e `riconcilia` riscrive il risultato, così posizione mostrata e salvata coincidono.
- Acquisti simultanei dello stesso reparto e spostamenti concorrenti: unione per id con regola di spareggio deterministica (stesso esito su ogni dispositivo).
- Raggiungibilità dall'ingresso (BFS) verificata al momento del piazzamento.

## Verifiche
- **Test automatici**: `npm test` 746/746. Nuovi: `test/terreno.test.js` (22 test: ingombri, validazione, rotazione, accesso, acquisto, spostamento, sinergie, concorrenza e unione, riconciliazione, ricarica JSON, 60 casi casuali con dati corrotti, `trovaPosto`). Test sostituiti, non modificati per farli passare: `test/hospital-mappa.test.js` eliminato e `test/mappa.test.js` ridotto, perché provavano l'API zone/slot rimossa; `hospital-ciclo` e `economia-ospedale` adattati alla nuova API.
- **Build**: `npm run build --prefix app` riuscita.
- **Collaudo nel browser** (`docs/collaudo/collaudo-placement.mjs`, Playwright **Chromium**, Supabase simulato): desktop 20/20, iPad emulato 21/21, iPhone emulato 21/21. Acquisto con posizione salvata, posti non validi bloccati con motivo, rotazione, pan che non muove il fantasma, pinch, spostamento senza nuovo acquisto e con livello/storico conservati. Corretto un difetto emerso: il pulsante "Costruisci 200" veniva tagliato su 390 px.
- **Non eseguito**: Safari/iPhone/iPad reali (solo emulazione Chromium: il tocco vero, il pinch di iOS e le prestazioni su GPU mobile vanno provati su dispositivo); prova con due contesti browser in contemporanea (la concorrenza è coperta solo dai test del core); l'annullamento dalla barra con costruttore libero (nel collaudo i costruttori erano occupati; annulla è comunque Esc/Annulla senza scrivere nulla); prestazioni con 42 reparti.

## Limiti dichiarati
- **Validazione lato server**: senza migrazioni non c'è un controllo nel database. La validità è garantita dal codice puro condiviso, dalle regole applicate in lettura e da `riconcilia`. Proposta (non applicata, serve autorizzazione): funzione SQL/Edge Function che riceve `{id, c, r, rot}`, rilegge lo stato in `stato_utente` e rifiuta con le stesse regole di `terreno.js`.
- I sentieri sono una regola di raggiungibilità, non strade disegnate. I reparti speciali si piazzano da soli. Giardino ed eliporto non occupano celle.
- L'ospedale di un amico usa ancora la disposizione ad anelli (il profilo pubblico non contiene posizioni).
- Un reparto spostato rifà l'animazione di arrivo.
- Nessuna migrazione, nessun dato reale toccato, nessun merge né pubblicazione in produzione.
