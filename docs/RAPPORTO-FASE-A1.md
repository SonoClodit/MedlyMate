# Rapporto di consegna: Fase A.1 (stabilizzazione)

Branch `integrazione-fase-c`, partenza da codice `27a4d4d` e documentazione `45a7ea4` (verificato: HEAD = `45a7ea4`). **T è NULL.** Nessuna attivazione dei nuovi MedlyPoints, nessun reset o ricalcolo dei punti, nessuna migrazione Supabase, nessuna modifica ai dati reali, nessun merge, nessun deploy in produzione, sistema economico invariato.

Convenzione: **ESEGUITO** = girato davvero (`node --test`, oppure Chromium emulato con Supabase simulato). **NON ESEGUIBILE** = non provato qui. Ruoli: Opus ha definito i criteri e rivisto le correzioni; Sonnet ha coordinato e implementato; Haiku ha eseguito audit e test indipendenti (agenti davvero avviati).

## 1. Verifiche iniziali
- Il rapporto Fase A scriveva «14:30–16:00, sempre di 90 minuti»: **impreciso**. 90 minuti è il tetto già esistente (`SESSIONE_MAX`), non una durata fissa: il check-in dell'energia lo porta a 45 / 60 / 90 e un blocco corto resta corto. Non è stato cambiato l'algoritmo di pianificazione approvato.
- Apprendimento pasti: la specifica dice 7 giorni, il codice usava le ultime 7 **registrazioni** (mediana). Sono equivalenti solo con un pasto al giorno; in A.1 il modello è rimasto su 7 registrazioni, ma con finestra di validità di 28 giorni (solo se c'è un'abitudine impostata) e con un solo pasto per fascia al giorno, così 7 registrazioni corrispondono a 7 giorni distinti.
- Il catalogo ha 41 reparti + 3 speciali: «42 reparti» nei rapporti precedenti era approssimato; la prova di carico usa 41 reparti + 1 speciale (42 edifici), e `collaudo-42` resta come misura.

## 2. Problemi trovati e correzioni

**Pasti e Focus (motore, test scritti prima)**
1. Giorni futuri: il modello dei pasti usava come riferimento il giorno stesso e poteva tornare ai valori di base. Ora i giorni futuri usano oggi come riferimento (`pastiDelGiorno(imp, data, rif)`).
2. «Non ora» contava come «No»: faceva scattare la regola dei 3 giorni senza pasto. Ora «No» è esplicito (`pastiSaltati`, `segnaPastoSaltato`), «Non ora»/chiusura segnano solo la domanda già fatta oggi; la serie si ferma dopo 3 «No» consecutivi.
3. Cambiare pranzo/cena di solito dal Profilo non aveva effetto immediato sul modello: `cambiaAbituale` azzera le registrazioni della fascia (non quella di oggi) e imposta il nuovo orario.
4. Doppio pasto per fascia nello stesso giorno (dispositivi diversi): `occupazioniDaGiorni` tiene un solo pasto per fascia, con la stessa `fasciaDi` della riga del turno; i pasti fuori fascia non si toccano (correzione chiesta da Opus, con test).
5. Sincronia: `pastiChiesti`, `pastiNo`, `pastiSaltati` si uniscono come insiemi (nessuna perdita tra due dispositivi).
6. `traslaPiano`: se un pezzo comincia prima della nuova ora di inizio non si trasla (si ricalcola), e le pause restano solo tra due pezzi. Sono due guardie difensive **senza test dedicato**: lo scenario riportato da Opus non è stato riprodotto e, togliendole, i test restano verdi (verificato da Opus). Le due guardie sono dichiarate come non coperte.
7. Mantenute: nessuna domanda durante Focus, nessuna oltre 3 ore dalla fine prevista, stop dopo 3 giorni senza pasto, nessuna notifica.

**Hospital Builder / scena 3D**
1. Annullare uno spostamento: ora il reparto è «sollevato» (non rimosso) e scivola dal fantasma al posto originale con un piccolo rimbalzo; niente lampo, niente anello di costruzione, niente caduta dall'alto. Con «riduci movimento» nessuna animazione.
2. Telefono: iniziare uno spostamento con pressione lunga non fa più scorrere la mappa né cambia l'altezza della sezione (prima: scroll +64 px e altezza +158 px; ora 0 / 0).
3. Sinergie ora **visibili**: archi dorati con impulsi, tende di luce, piastra dorata a terra, anello e lampo di attivazione, avviso «Sinergia attivata: …», conteggio durante l'anteprima, aggiornamento dopo spostamento e dopo costruzione. Numeri e punti invariati.
4. Cantieri: gru, altezza progressiva dal tempo, completamento con crescita sul posto, edificio definitivo, costruttori liberi aggiornati, stato uguale dopo ricarica e su un secondo dispositivo.
5. Prestazioni: ciclo a riposo alleggerito sulle scene pesanti (rotazione ferma a ~30 fps, velocità invariata, nessun taglio durante animazioni/trascinamenti), geometrie compattate con `mergeVertices` (memoria JS più bassa).

## 3. Architettura finale (modifiche A.1)
`src/core/abitudini.js` (`modelloDi`, `segnaPastoSaltato`, `cambiaAbituale`, `serieSenzaPasto` su `pastiSaltati`), `occupazioni.js` (un pasto per fascia), `oggi.js` (guardie `traslaPiano`), `sincronia.js` (`INSIEMI`, `unisciInsieme`), `scenaLogica.js` (logica pura di rientro, sinergie, cantieri, test in `test/scena-logica.test.js`), `DomandaPasto.jsx`, `Configurazione.jsx`, `ospedale3d/scena.js`, `Ospedale3D.jsx`, `oggetti.js`, `schermate/Ospedale.jsx`. `recuperiDa`, `stato.js`, economia e `terreno.js` non toccati.

## 4. Sessioni adattive e primo Focus (verifica)
Scenari testati in `test/sessioni-adattive.test.js` (16 test): avvio presto, tardi, molto tardi, con impegni, con pasti, con sessioni già fatte, tempo insufficiente. Le sessioni fatte e il Focus in corso non si toccano; ciò che non entra resta non pianificato (il piano è un suggerimento). Limiti noti, non corretti perché cambiano il comportamento approvato: un Focus avviato su un blocco diverso dal primo o libero registra comunque il ritardo; un anticipo o un ritardo sotto i 5 minuti consuma l'unico ricalcolo del giorno; con ritardo grande e tempo insufficiente il piano ricade su `collocaStudio` e le durate possono cambiare; i minuti di un Focus libero non creano sessioni fisse `blocco#n`; codice morto: `registraRitardo`, `modificaPastoRicorrente`, una seconda `SESSIONE_ENERGIA`; registrazioni senza data non scadono mai.

## 5. Test automatici (ESEGUITO)
`npm test`: **878/878** (erano 818). Nuovi file: `fase-a1-correzioni` (7), `pasti-casi-limite` (31), `sessioni-adattive` (16), più casi in `pasti-apprendimento`, `pasti`, `scena-logica`. `npm run build --prefix app`: riuscita.

## 6. Test nel browser (ESEGUITO, Chromium emulato, Supabase simulato)
- `collaudo-pasti`: desktop / iPad / iPhone 6/6 per formato.
- Regressione sulla build finale, desktop / iPad / iPhone: piazzamento 20 / 21 / 21, sincronia 12 / 12 / 12, 42 edifici 3 / 3 / 3, account 10 / 10 / 10, accesso 14 / 14 / 14, accessibilità axe 17 / 17 / 17, Focus 9 / 9 / 9, modalità prova 7 / 7 / 7 (dettaglio iPhone in fondo se differente).
- `collaudo-hospital-ui`: desktop 36/36, iPad 39/39, iPhone 38/39 (la prova mancante è un limite della sonda: i punti toccati non cadono su una cella occupata; fallisce uguale sulla build di base).
- `collaudo-sinergie` (sinergie e cantieri con dati di prova): desktop 17/17, iPhone 17/17, iPad ok. Screenshot guardati a occhio: sinergie a riposo, zoom, fantasma, attivazione (iPhone e desktop), montaggio del completamento di un cantiere, montaggio dell'annulla.

## 7. Responsive (ESEGUITO per le misure; Chromium, non Safari)
`collaudo-responsive` su 30 schermate (desktop 1280, iPad 820, iPhone 390): scroll orizzontale 0 ovunque, nessun errore di pagina.
- iPad Oggi senza sovrapposizioni: **OK** (0 coppie sovrapposte, libretto sotto il turno).
- iPad Piano centrato e largo: **OK** (margini 24/24, contenuto 772 px su 820).
- iPhone Oggi, scheda ospedale con padding e freccia allineata: **OK a occhio**; il nome lungo si tronca con puntini (voluto).
- iPhone Piano centrato senza vuoto a destra: **OK** (margini 16/16, 358 su 390).
Osservazioni minori: «Scegli gli appelli» in Oggi è un link alto 18 px; il chip «Informazioni» nel Profilo è tagliato al bordo (riga scorrevole voluta); la verifica della sovrapposizione «Traguardi 2 di 6» nel Profilo è probabilmente un'etichetta nascosta e non è visibile. Guardate a occhio solo 5 schermate più 2 viewport: Esami, Andamento, Focus, Ospedale, Community e Profilo su iPhone sono misurate ma non riviste, e Community è vuota e Focus senza sessione attiva.

## 8. Verifica delle sinergie
Con `?prova=hospital` e coppie attive calcolate da `coppieSinergia`: i segnali visivi compaiono a riposo, durante l'anteprima di un fantasma, all'attivazione e dopo la costruzione o lo spostamento. Non è una verifica della sola logica: sono stati guardati gli screenshot.

## 9. Prestazioni con 42 edifici (GL software SwiftShader, NON una GPU reale)
| voce | prima | dopo |
|---|---|---|
| chiamate di disegno / fotogramma | ~750 | ~745 |
| triangoli / fotogramma | ~176k | ~177k |
| rotazione a riposo, ms (fps) | 83,3 (11,5) | 83,3 (11,6) |
| trascinamento camera, ms | 100 | 100 |
| trascinamento fantasma, ms | 116,6 | 116,6 |
| primo disegno | 976 ms | 865–1282 ms |
| caricamento completo | 2015 ms | 1918–2385 ms |
| memoria JS (MB) | 40,7 → 49,4 | 37 → 33,2 |
Le sinergie non costano misurabilmente. Il costo è dominato dai triangoli e dalle ombre ricevute; non sono stati tolti per non perdere qualità. Il limite a ~30 fps nel ciclo a riposo non è misurabile in SwiftShader: va provato su dispositivo.

## 10. Problemi residui
1. Prestazioni reali su iPhone e iPad non misurate; con 42 edifici il collo di bottiglia su GPU vera potrebbe essere diverso.
2. La latenza del puntatore non è misurata (Event Timing non riporta `pointermove`).
3. Con la distanza minima un acquisto può essere rifiutato anche se esiste un posto altrove (raro su 32×32).
4. Limiti dei pasti e del primo Focus elencati in §4. Riserve minori di Opus non corrette: `scena.js` non fa `dispose()` di tende e piastra delle sinergie a ogni cambio di cella durante lo spostamento (piccoli buffer che si accumulano in trascinamenti molto lunghi); `window.__scena` (solo modalità prova) non è azzerata allo smontaggio; una pausa subito dopo una sessione già fatta viene tolta dalla traslazione.
5. Revisione Opus finale: APPROVATO CON RISERVE, tutte le correzioni richieste sono state applicate o dichiarate.
5. Economia ancora decisa dal client (`docs/PROPOSTA-VALIDAZIONE-SERVER.md`).
6. Responsive: bersagli sotto 44 px (§7) e schermate non riviste a occhio.

## 11. Non eseguibile qui
Safari e iPhone/iPad reali (tocco, pinch, barra dinamica, PWA dalla Home, notifiche iOS), prestazioni su GPU mobile, Realtime e stanze (WebSocket bloccati), email e Supabase Auth reali, concorrenza reale tra due sessioni autenticate, validazione lato server (non esiste).

## 12. Controllo fisico su Safari (a mano, da non dare per superato)
Percorso breve, su iPhone e iPad, con l'app aperta da Safari e poi dalla Home:
1. **Piano e Oggi (iPad)**: Oggi senza elementi sovrapposti; Piano › Settimana centrato, senza vuoto a destra. Ruota il dispositivo.
2. **Oggi (iPhone)**: scheda Ospedale con margini e freccia; Piano centrato, nessuno scorrimento laterale.
3. **Spostamento**: in Ospedale tieni premuto un reparto per mezzo secondo. Osserva: la pagina non scorre, il reparto si solleva, il fantasma è verde/rosso. Annulla: il reparto deve **scivolare indietro**, senza lampo e senza «costruzione».
4. **Sinergie**: con due reparti in sinergia, osserva archi dorati e la piastra a terra; sposta uno dei due e controlla che si aggiornino.
5. **Cantiere**: apri un reparto in costruzione (gru, altezza che cresce); lascia l'app 1 minuto e riaprila.
6. **Fluidità**: ruota e fai pinch sulla mappa piena; osserva scatti, surriscaldamento, ricarica spontanea della pagina.
7. **Focus + pasto**: alle 14:30 circa avvia Focus: deve comparire «Hai pranzato?»; «No» e «Non ora» devono comportarsi in modo diverso (dopo tre «No» di fila non chiede più).
Controlli già fatti automaticamente: tutto quanto sopra in Chromium emulato (§6–§9). Controlli solo fisici: tocco e pressione lunga reali, pinch, barra dinamica di Safari, PWA dalla Home, prestazioni su GPU mobile.

## 13. Commit e Preview
Commit del codice `a2c7123`; il commit della documentazione, l'URL della Preview e lo SHA esatto distribuito sono nella risposta finale della sessione (si conoscono solo dopo il push). La Preview viene verificata su Vercel come READY per lo SHA finale.

## 14. Conferme
- T resta NULL: nessuna attivazione, nessuna scrittura sul database.
- Nessun reset o ricalcolo di punti, nessuna migrazione, nessun dato reale toccato.
- Nessun merge, nessun deploy in produzione, economia invariata.
