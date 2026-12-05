# Rapporto di consegna: Fase A

Branch `integrazione-fase-c`, commit di partenza `b64eea4`. **T è NULL.** Nessuna attivazione dei nuovi MedlyPoints, nessun reset o ricalcolo dei punti, nessuna migrazione Supabase, nessuna modifica ai dati reali, nessun merge, nessun deploy in produzione.

Convenzione: **ESEGUITO** = girato davvero (`node --test` oppure Chromium emulato con Supabase simulato). **SIMULATO** = emulato o con dati finti. **NON ESEGUIBILE** = non provato.

## 1. Architettura realizzata
- **Motore (`src/core/`, testato prima)**
  - `terreno.js`: `DISTANZA_MINIMA = 1`, `validaNuovaPosizione`, `trovaPosto(..., {accesso, distanza})`. La distanza vale solo per nuovi piazzamenti e spostamenti; **mai** per i layout salvati né dentro `liberoDuro`, `validaPosizione`, `collocaTutti`, `riconcilia` (nessuno spostamento silenzioso, layout identico su ogni dispositivo).
  - `economia.js`: distanza applicata in `acquistaFocus`, `spostaReparto`, `spostaSpeciale`; `coppieSinergia` di sola lettura. Costi, durate e matematica delle sinergie invariati.
  - `piazzamento.js`: bozza di piazzamento solo sul dispositivo (`medlymate.piazzamento`), ripresa o scarto (`decisioneBozza`).
  - `scenaLogica.js`: `deveSollevare` (pressione lunga 450 ms, al massimo 7 px), `coppieNuove`, `progressoCantiere`, `pianiCantiere`.
  - `giorno.js`: `registraPrimoAvvio` (primo Focus del giorno → ora reale → `ritardo {da,a}`; `traslaPiano` in `oggi.js` invariato). `recuperiDa` e `stato.js` **non toccati**.
  - `abitudini.js`: `modelloPasti` (ultime 7 registrazioni, mediana, un'eccezione non sposta l'abitudine), `affidabile`, `domandaPasto`, `segnaPastoChiesto`, `serieSenzaPasto`.
- **App**: `Pasto.jsx` e `DomandaPasto.jsx` (nuovi), `Oggi.jsx` (pannello tolto, riga del pasto), `Ritocchi.jsx` (solo «Cambia materia»), `Configurazione.jsx` (pranzo e cena di solito), `App.jsx` (primo avvio, domanda prima di Focus), `Ospedale.jsx`, `ospedale3d/scena.js`, `Ospedale3D.jsx` (pressione lunga, sinergie, cantieri, animazioni), `archivio.js` e `sincronia.js` (chiave della bozza, pulizia all'uscita).

## 2. Funzioni completate
- **Hospital Builder**
  - Acquisto → posizionamento immediato → fantasma verde o rosso (tratteggio e X, il segnale non è solo il colore) → motivo della collisione con il nome del reparto → conferma impossibile se non valido.
  - Acquisto sicuro: nessun doppio addebito (`inConferma`, `giaFatto`, rifiuto di un reparto già acquistato); se il salvataggio fallisce la bozza e il foglio restano.
  - Spostamento con pressione lunga, annulla ripristina esattamente lo stato; identità, livelli, potenziamenti e storico preservati, nessun costo.
  - Sinergie visibili (tubi e alone a terra) e cantieri che salgono per piani; animazioni di comparsa, sollevamento, scatto, collisione, conferma e costruzione; con «riduci movimento» restano solo i segnali statici.
- **Giornata**
  - «Oggi cambia qualcosa?», orario di inizio a mano e uscite improvvise manuali: eliminati (logica compresa).
  - Primo Focus del giorno: ricalcolo automatico dall'ora reale. Sessioni fatte, Focus in corso, impegni, pause e minuti per blocco restano; il resto va ai recuperi esistenti.
- **Pasti**
  - Pranzo e cena «di solito» in configurazione e Profilo, come riferimenti.
  - «Hai pranzato?» / «Hai cenato?» con Sì (orario modificabile) / No / Non ora. Compare solo se il pasto previsto è passato e non registrato, entro 3 ore dalla fine prevista, mai durante un Focus, una volta al giorno per fascia, e smette dopo 3 giorni di fila chiesti senza pasto.
  - Apprendimento su 7 registrazioni con mediana.
- **Layout**: iPad Oggi senza colonna sticky che si sovrappone; Esami a due colonne senza cella dispari scoperta; calendario di Andamento centrato; scheda Ospedale di Oggi con padding; `overflow-x: clip` su html e body.

## 3. Differenze rispetto a prima
- La colonna destra di Oggi non è più sticky.
- I pasti previsti entrano nel piano e generano la domanda **solo** se lo studente ha impostato gli orari (o ha già registrazioni): chi non li ha impostati vede il comportamento di prima. Proseguendo dal passo delle ore della configurazione i predefiniti (13:00–13:45, 20:00–20:45) diventano abitudini. Questa scelta segue la riserva R1 della revisione Opus.
- Annullare uno spostamento fa rientrare il reparto con l'animazione di arrivo (vedi residui).
- Nuovi acquisti e spostamenti richiedono una cella libera attorno al reparto.

## 4. Test automatici
`npm test`: **818/818** (ESEGUITO). Aggiunti o modificati: `distanze-placement` (11), `primo-avvio`, `pasti-apprendimento` (con finestra di 3 ore e serie senza pasto), `fine-focus`, `piazzamento-bozza`, `scena-logica` (6), più casi in `economia-focus`, `abitudini`, `pasti`, `pasti-fase1`. `npm run build --prefix app`: riuscita.

## 5. Test nel browser (ESEGUITO, Chromium emulato, Supabase simulato)
- `collaudo-pasti.mjs` su desktop, iPad e iPhone: 6/6 per formato (nessun «Oggi cambia qualcosa?», sessioni con appello, «Hai pranzato?» prima dell'avvio, Focus non parte prima della risposta, parte dopo, nessuna domanda durante Focus). Con avvio alle 14:30 il ritardo registrato è 08:00 → 14:30 e la sessione diventa 14:30–16:00, sempre di 90 minuti.
- `collaudo-hospital-ui.mjs`: pressione lunga, trascinamento, collisione con X e motivo, annulla identico; desktop 24/24, iPhone 23/24 (la prova mancante è un limite di geometria dello script, non dell'app).
- Regressione sulla build finale, desktop / iPad / iPhone: piazzamento 20/21/21, sincronia a due dispositivi 12/12/12, 42 reparti 3/3/3, account 10/10/10, accesso 14/14/14, accessibilità axe 17/17/17, Focus 9/9/9, modalità prova 7/7/7. Zero FAIL.

## 6. Test non eseguibili
- Safari, iPhone e iPad reali (tocco, pinch, barra dinamica, PWA dalla Home, notifiche iOS).
- Prestazioni su telefono (misure solo su GL software).
- Realtime e stanze (WebSocket bloccati dal proxy).
- Email e Supabase Auth reali; concorrenza reale fra due sessioni autenticate.
- Validazione lato server (non esiste ancora).

## 7. Controlli responsive (ESEGUITO, emulazione Chromium)
Larghezze 820 (iPad) e 390 (iPhone) su Oggi, Piano › Settimana, Esami, Andamento: nessun elemento oltre la larghezza, nessuna sovrapposizione fra turno e libretto sull'iPad. Il difetto «Piano spostato a sinistra» **non è riproducibile** in Chromium: la correzione è strutturale (griglia senza cella dispari, calendario centrato) più `overflow-x: clip`, ma va confermata su un dispositivo vero.

## 8. Problemi residui (non bloccanti)
1. Annullare uno spostamento rimette il reparto con l'animazione di una nuova costruzione (i dati sono esatti).
2. Con `distanza` attiva un acquisto può essere rifiutato con «Non c'è più spazio» anche se esiste un posto che rispetta tutte le altre regole; su 32×32 è raro.
3. Su telefono, all'avvio di uno spostamento la sezione cambia altezza e fa scorrere la mappa: da guardare sul dispositivo.
4. Sinergie a riposo e cantieri che salgono: verificati solo come assenza di errori e a livello di logica, non a occhio con dati di prova.
5. `registraRitardo` resta in `giorno.js` solo per test vecchi (nessun chiamante).
6. `ricolloca` non applica la distanza minima (coerente con il ripristino d'ufficio).
7. Nome accessibile della riga del pasto in Oggi («Cambia pranzo: …») non contiene per intero il titolo visibile.
8. Economia ancora decisa dal client (vedi `docs/PROPOSTA-VALIDAZIONE-SERVER.md`).

## 9. Revisione formale (Opus)
Verdetto **APPROVATO CON RISERVE**, senza problemi bloccanti. Riserve trattate: R1 (pasti di base per tutti) e R2 (domanda senza fine per chi salta il pasto) sono corrette e coperte da test; il nome accessibile del pulsante «No» è stato corretto. Il resto è nei residui.

## 10. Commit, Preview e conferme
I riferimenti (commit del codice, commit della documentazione, URL e SHA della Preview) sono nella risposta finale della sessione, perché si conoscono solo dopo il push.
- T resta NULL (nessuna attivazione, nessuna scrittura sul database).
- Nessuna operazione in produzione, nessun merge, nessuna migrazione.
