# Collegamento del nuovo sistema all'app: rapporto delle verifiche (03/12/2026)

Branch `integrazione-fase-c`. T (attivazione) resta **NULL** nel database reale; nessuna migrazione applicata, nessun merge, nessun deploy in produzione.

## Che cosa è stato collegato
- `src/core/economia.js` (nuovo, puro, con test): `attivo(T, adesso)`, `contoOspedale`, `negozioFocus`, `acquistaFocus`, `potenziaFocus`, `costruitiFocus`. Con T nullo o non ancora raggiunto `contoOspedale` delega alle regole di sempre (`statoOspedale`, `saldo`).
- Dopo T: saldo spendibile = punti da Focus meno le spese fatte dopo T (acquisti marcati `focus: true`); i punti storici contano per livello e classifica (livello = 1 + (storici + Focus) / 200, come il database) e non si spendono; i reparti già costruiti restano senza costo; lo stadio è il maggiore tra quello ereditato con la regola di prima (sui soli acquisti di prima, livello dagli storici) e quello per principali (`stadioRaggiunto`), quindi nessuno scende.
- Ogni reparto nuovo è un progetto a tempo: serve un costruttore libero (1, 2, 2, 3, 3, 4 per stadio), il costo si addebita all'avvio, il reparto conta (stadi, prerequisiti, profilo pubblico) solo a lavori finiti. Prerequisito, stadio, saldo e costruttori sono controllati in quest'ordine; un acquisto rifiutato non cambia nulla. Le sinergie (posizioni di `mappa.js` più le eventuali posizioni scelte in `ospedale.mappa`) accorciano il progetto fino al 30%.
- Potenziamenti (`potenziaFocus`): livelli 2 e 3, Focus richiesto dopo la costruzione, un costruttore libero, un solo lavoro per reparto.
- `unisciOspedale` e `unisciStati` uniscono `progetti` per id e `mappa` per reparto (nessun progetto perso tra dispositivi).
- App: `app/src/dati/economia.js` (`useEconomia`), `leggiAttivazione()` in `dati/gioco.js` (RPC di sola lettura `attivazione_punti_focus`, in cache col profilo); `useOspedale`, negozio "Costruisci" (stati In costruzione / servono principali / costruttori), scheda "Cantieri" in Ospedale, testi dei punti in Riepilogo Focus e Oggi, profilo pubblico (solo reparti finiti e stadio del nuovo sistema, `indiceStadio` in `profiloPubblico`).

## Verifiche (che cosa è automatico, simulato o reale)
Automatiche: `npm test` 710 su 710 (dagli 683 di partenza: 17 in `economia-ospedale.test.js`, 9 in `economia-coerenza.test.js`, 1 sul profilo pubblico); `vite build` riuscito. Coerenza simulata (Medicina e Odontoiatria, punti illimitati, attese per i costruttori): tutti i 22 principali si raggiungono comprando solo principali (nessun secondario blocca nulla), anche tutto il catalogo si raggiunge, ogni acquisto rispetta il proprio prerequisito, a ogni avvio i cantieri non superano i costruttori dello stadio, i 33 prerequisiti non si aggirano da un ospedale vuoto, chi aveva reparti e stadio non perde nulla.
Simulate (Chromium con Supabase finto, nessuna chiamata reale): con T nullo i testi visibili di Ospedale, Turno, Percorso e Piano sono **identici byte per byte** a quelli del commit precedente (`4c48f38`); con T simulato nel passato: saldo = solo punti Focus (320 su 1220 totali, 900 storici non spendibili), livello 7, stadio ereditato (poliambulatorio), acquisto di un reparto da 200 punti → saldo 120, cantiere "Igiene orale 12 h", secondo acquisto bloccato finché il costruttore è occupato, profilo inviato senza il reparto in costruzione. Script: `prove/economia.mjs` (fuori dal repository).
Reali: database `punti_focus_dormiente` applicato il 03/12 (T NULL, 10 giocatori, somma punti 702 invariata, storici/Focus a zero) come da `docs/SEQUENZA-ATTIVAZIONE-PUNTI.md`.

## Non fatto / limiti (da dire chiaramente)
- **Mappa a zone**: i dati e le sinergie sono usati per le durate, ma la scena 3D non è stata ridisegnata per le zone e non c'è ancora un'interfaccia per spostare i reparti; i reparti stanno ancora sugli anelli di prima.
- **Potenziamenti**: motore pronto e testato, nessun pulsante nell'interfaccia (serve anche il conteggio dei minuti Focus dopo la costruzione per reparto).
- Il Riepilogo Focus mostra i punti come minuti / 3 per sessione (il conteggio vero è cumulativo e arrotondato una volta sul totale: può differire di 1 punto).
- Chi non ha un profilo di gioco dopo T usa come storici i punti calcolati dal codice di prima (non sono mai spendibili, ma il livello può salire un po' per vecchi calcoli).
- Nessuna prova su Safari, iPhone o iPad (qui c'è solo Chromium); nessuna prova con il database reale dopo T, che resta NULL. Non provati Realtime e notifiche.
- Il server non rifiuta un `reparti` incoerente mandato dall'app (il profilo pubblico è dichiarato dall'app, come prima).

## Prima di attivare T (serve nuova autorizzazione)
Passo 3 di `docs/SEQUENZA-ATTIVAZIONE-PUNTI.md` e pubblicazione dell'app (solo dopo il permesso): se l'app nuova è pubblicata prima di T non cambia nulla per gli studenti; se T è attivato con l'app vecchia, i punti del database cambiano ma l'app vecchia mostra ancora il saldo di prima, quindi l'app va pubblicata prima di T.
