# Rapporto di collaudo: chiusura della Fase A (A.2)

Branch `integrazione-fase-c`. Partenza: codice `a2c7123`, Preview `149590c`. **Stato finale: Chiusa con riserva: collaudo fisico pendente** (a carico dell'utente, §9). Il codice e l'emulazione sono verdi; nessuna prova su dispositivo reale è stata eseguita.

## 0. Limite dichiarato (leggere per primo)
Questo ambiente è un container cloud Linux. **Non ha** Safari iOS, WebKit, iPhone, iPad, né una GPU, e nessun computer dell'utente era collegato (`list_computer_folders` vuoto). Quindi **nessuna verifica su Safari iOS reale, tocco fisico, orientamento fisico, PWA dalla Home o GPU mobile è stata eseguita**. Chromium emulato (390, 820, 1280 px, tocco emulato) non è Safari. Ogni riga qui sotto porta una sola etichetta:
- **AUTOMATICO**: `node --test`.
- **EMULATO**: Chromium headless con Supabase simulato; grafica software SwiftShader.
- **DA ESEGUIRE SU DISPOSITIVO**: solo protocollo (§9); non superato finché l'utente non compila l'esito.
- **NON ESEGUIBILE**: elenco in §8.

Dispositivi e browser **realmente** usati: nessun dispositivo fisico. Solo Chromium 1254 headless (Playwright) con emulazione desktop 1280×800, iPad 820×1180 e iPhone 390×844, tocco emulato, su Linux. Le misure in ms sono **riferimenti relativi in SwiftShader, non fps dei dispositivi**; nessuna misura GPU è stata fatta.

## 1. Codice verificato
- Codice base A.1: `a2c7123f099fd83b2bc3b11f5e267000d94d7282`; Preview READY su `149590c7a9c08f0996c7d53d0221f438ff00d396` (verificata alla consegna A.1).
- Modifiche A.2 (commit del codice `4f66aee`; la Preview READY citata sopra è quella di `149590c`, non dello SHA A.2): `app/src/schermate/Oggi.jsx` (libretto) e `test/fase-a2-traslapiano.test.js`. Nient'altro nel motore, nell'economia o nei dati.
- **AUTOMATICO**: `npm test` 880/880 (878 + 2 nuovi; il secondo test, sulle pause, passa anche con elenco vuoto: regge sulla prova di mutazione di §5). `npm run build --prefix app`: riuscita.

## 2. Checklist e esiti
| # | Verifica | Etichetta | Esito |
|---|---|---|---|
| 1 | Safari iOS reale iPhone: Oggi, Piano, Focus, Profilo, Hospital Builder | DA ESEGUIRE SU DISPOSITIVO | non eseguita |
| 2 | Safari iOS reale iPad: stesse schermate | DA ESEGUIRE SU DISPOSITIVO | non eseguita |
| 3 | Orientamento verticale/orizzontale su dispositivo | DA ESEGUIRE SU DISPOSITIVO | non eseguita |
| 4 | Pressione lunga, pinch, scroll involontario su tocco reale | DA ESEGUIRE SU DISPOSITIVO | non eseguita |
| 5 | Pressione lunga e trascinamento emulati: pagina e altezza scena ferme | EMULATO | OK: iPad 39/39 e desktop 36/36; iPhone OK con 1 fallimento noto (38/39, limite della sonda, §3); scarto di scroll 0 px |
| 6 | Annulla spostamento: rientro senza lampo né «costruzione» | EMULATO | OK (asserzioni + montaggio; con «riduci movimento» nessuna animazione) |
| 7 | Sinergie visibili e cantieri (gru, altezza dai timestamp, secondo dispositivo) | EMULATO | OK: 17/17 su desktop, iPad e iPhone |
| 8 | Scena con 42 edifici (41 reparti + 1 speciale): fluidità | EMULATO (SwiftShader) | misurata, riferimento relativo (§4); fluidità su GPU reale NON misurata |
| 9 | traslaPiano: guardia (a) | AUTOMATICO | raggiungibile, ora coperta (§5) |
| 10 | traslaPiano: guardia (b) | AUTOMATICO | raggiungibile (rara), ora coperta (§5) |
| 11 | Regressione: pasti, piazzamento, sincronia, 42, account, accesso, a11y axe, Focus, prova | EMULATO | OK su 3 formati (§6) |
| 12 | Responsive: 4 anomalie originali | EMULATO | risolte (§7) |
| 13 | Responsive: schermate non riviste | EMULATO | 30 schermate misurate; a occhio aperte 29 immagini su 32 (§7), 1 difetto corretto; foglio check-in NON verificato (cattura identica a Oggi) |

## 3. Hospital Builder (EMULATO, non su dispositivo)
`collaudo-hospital-ui`, `collaudo-sinergie`, eseguiti sulla build del commit `149590c` (A.1), prima della correzione del libretto, che non tocca la scena:
- Desktop 36/36, iPad 39/39, iPhone 38/39. La prova che manca su iPhone è «[ridotto] la collisione mostra un motivo testuale»: la sonda tocca punti che non cadono su una cella occupata. Fallisce uguale sulla build di base: **limite della sonda, non regressione**, non chiuso con una sonda corretta (dichiarato).
- Scroll durante la pressione lunga: scrollY ±0 px, altezza scena ±0 px su iPad e iPhone (emulati).
- Sinergie e cantieri 17/17 su tutti e tre i formati; screenshot in `scratchpad/collaudo-sinergie/` e `collaudo-hospital-ui/`.
- Non provati qui: tocco fisico, pinch, pressione lunga reale (cfr. §9).

## 4. Prestazioni con 42 edifici (SwiftShader, NON GPU)
Riferimento relativo, 3 formati, scena piena (~750 chiamate e ~176k triangoli per fotogramma):
| formato | rotazione a riposo (ms mediana) | primo disegno | caricamento completo | errori |
|---|---|---|---|---|
| desktop | 83 | 983 ms | 2094 ms | 0 |
| iPad (finestra grande) | 283 | 1005 ms | 2356 ms | 0 |
| iPhone | 100 | 1155 ms | 2315 ms | 0 |
La latenza del puntatore non è misurata (Event Timing non riporta `pointermove`). Il tetto a ~30 fps del ciclo a riposo non è misurabile in SwiftShader (i fotogrammi superano già i 33 ms): **da provare su dispositivo**. Surriscaldamento, ricarica spontanea della pagina e ritorno dal background: da dispositivo.

## 5. traslaPiano: guardie senza test (A.1)
Analisi indipendente (Haiku) con 20.000 scenari casuali di `giornata()`, confrontando il codice con e senza ciascuna guardia:
- **Guardia (a)** (`pezzi.some(p => p.daMin < ritardo.a) → null`): raggiungibile, cambia l'esito in ~10% degli scenari. Minimo: studio 90 min, ritardo registrato 18:59 → 20:29 su un piano poi cambiato; senza guardia la sessione resterebbe alle 08:00, prima dell'ora reale. **Test aggiunto**.
- **Guardia (b)** (pause solo tra due sessioni): raggiungibile ma rara (1 su 20.000): pausa che seguiva una sessione già fatta e resterebbe orfana. **Test aggiunto**.
- Nuovo `test/fase-a2-traslapiano.test.js` (2 test): ciascuno **fallisce senza la rispettiva guardia** (mutazione provata: 1 rosso con la variante senza (a), 1 rosso con la variante senza (b)) e passa con. Il comportamento approvato non è cambiato; `src/` non è stato modificato.
- Questo corregge l'affermazione di A.1 («guardie senza test, non riproducibili»): erano riproducibili.

## 6. Regressioni (EMULATO, desktop / iPad / iPhone)
La maggior parte è stata eseguita sulla build del commit `149590c` (A.1), **prima** della correzione del libretto e, per una parte, della fascia pasti; dopo la correzione del libretto sono state rieseguite solo **pasti e accessibilità**. Piazzamento, sincronia, 42 reparti, account, accesso, Focus e modalità prova non sono state rieseguite dopo il ritocco (che riguarda solo il libretto di Oggi).
Pasti 6/6 / 6/6 / 6/6; piazzamento 20/21/21; sincronia 12 per formato; 42 reparti 3; account 10; accesso 14; accessibilità axe 17 per formato; Focus 9; modalità prova 7 (eseguiti sul build A.1; pasti e a11y rieseguiti dopo la correzione del libretto: 17/17 e 6/6 su tutti e tre i formati). Zero errori di pagina.

## 7. Responsive (EMULATO, non Safari)
Misure (`collaudo-responsive`, 30 schermate): scroll orizzontale 0 ovunque; margini 24/24 su iPad, 16/16 su iPhone.
- iPad Oggi senza sovrapposizioni: **risolta** (0 coppie sovrapposte; barra fissa a metà foto = artefatto di cattura).
- iPad Piano centrato e largo: **risolta** (772 px su 820).
- iPhone Oggi, scheda Ospedale con padding: **risolta** (padding 16 px, nome troncato con puntini: voluto).
- iPhone Piano centrato senza vuoto a destra: **risolta** (358 px su 390).
Revisione a occhio (Haiku, 29 immagini aperte su 32; i tre «foglio-checkin» sono byte-identici a «oggi»: **il foglio check-in non risulta catturato**, e «foglio-costruisci» mostra Ospedale senza foglio: il negozio è coperto invece da `collaudo-hospital-ui`).
- **Problema riprodotto, importante, corretto**: libretto di Oggi su iPad (820) e desktop (1280): con un solo esame la riga occupava metà scheda e le intestazioni CFU/Appello stavano a destra, lontane dai valori. Correzione circoscritta in `Oggi.jsx` (`dueColonne`): due colonne solo se più di un esame; con due colonne le etichette stanno sotto i valori (la parola «Appello» non compare più in quel caso; con più esami vale anche su iPhone, dove l'intestazione sparisce e restano le etichette su ogni riga). Riverificato a occhio su iPad dopo la correzione (`scratchpad/collaudo-responsive/ipad-oggi.png`). Su desktop non è stata rifotografata dopo la correzione (stessa logica).
- Minori, non corretti: chip del Profilo scorrevoli senza indizio che scorrono; link «Scegli gli appelli» alto 18 px (link dentro una frase); Piano › Esami su iPad con card strette e vuoto a destra; nomi lunghi troncati con puntini; un'icona «INPUT» a 44×24. Le icone ▶ e ⇄ in Oggi su iPhone risultano ≥ 44 px nelle misure (non segnalate come piccole): la segnalazione visiva di Haiku non è confermata dalle misure.
- Non verificati: foglio check-in (da ricatturare), Community con amici, Focus con sessione attiva.

## 8. Non eseguibile qui
Safari iOS e WebKit, tocco, pinch e orientamento reali, PWA dalla Home, notifiche iOS, GPU mobile, Realtime e stanze (WebSocket bloccati), Auth ed email reali, concorrenza reale tra due sessioni autenticate, validazione lato server dell'economia (non esiste).

## 9. Protocollo per l'utente (collaudo fisico)
Su iPhone **e** iPad, aprendo l'app da Safari e poi dalla Home. Per ogni passo compilare: dispositivo, modello, versione iOS, Safari o Home, esito OK / KO / non provato, screenshot o video, nota.
1. **Oggi e Piano**: nessun elemento sovrapposto (iPad), Piano centrato senza vuoto a destra, scheda Ospedale con margini (iPhone); ruotare il dispositivo. KO: sovrapposizione, vuoto a destra, scroll laterale.
2. **Focus**: avvia da Oggi, pausa, ripresa, esci; la pagina sotto non scorre. KO: scroll della pagina, perdita della sessione.
3. **Pasto**: verso le 14:30 avvia Focus: deve comparire «Hai pranzato?». «No» e «Non ora» diversi; dopo tre «No» di fila non chiede più. KO: la domanda torna dopo tre «No», o compare durante Focus.
4. **Spostamento**: in Ospedale tieni premuto un reparto ~0,5 s. Osserva: la pagina non scorre, il reparto si solleva, fantasma verde o rosso (con X sul rosso). **Annulla**: il reparto deve scivolare indietro senza lampo né «costruzione». KO: scroll della pagina, lampo o anello di costruzione all'annulla.
5. **Sinergie**: con due reparti in sinergia compaiono archi dorati e piastra; spostane uno e controlla che si aggiornino. KO: segnali assenti o non aggiornati.
6. **Cantiere**: gru e altezza che cresce; lascia l'app 1 minuto e riaprila: stessa altezza. KO: altezza diversa.
7. **Fluidità con tanti edifici**: ruota e fai pinch sulla mappa piena; osserva scatti, surriscaldamento, ricarica spontanea. KO: scatti evidenti, ricarica della pagina.
8. **PWA dalla Home**: ripeti 1–4; margini e barra in basso corretti con la barra dinamica di Safari. KO: barra che copre contenuti.
Fino a quando non c'è un esito compilato, questi passi restano **DA ESEGUIRE SU DISPOSITIVO** anche se l'emulazione è verde.

## 10. Conferme
- T resta NULL: nessuna scrittura sul database, nessuna attivazione.
- Nessun reset o ricalcolo di punti, nessuna migrazione, nessun dato reale toccato, economia e progressione invariate.
- Nessun merge, nessun deploy in produzione. Lavoro solo sul branch `integrazione-fase-c`.
- Nessun refactoring; modifiche A.2 limitate a libretto di Oggi e a un file di test.

## 11. Verdetto finale
Vedi la risposta finale della sessione per SHA del commit e stato della Preview; il verdetto di Opus è riportato qui sotto.

### Criteri di Opus (definiti prima del collaudo)
Dato il limite di §0: chiudere **solo** lato codice e in emulazione se test e build sono verdi, le due guardie sono coperte da test che uccidono la mutazione, le regressioni emulate sono verdi, il responsive emulato non ha difetti aperti non motivati, la Preview è READY sullo SHA dichiarato e nessun dato reale è stato toccato. Stato finale prescritto: **«Chiusa con riserva: collaudo fisico pendente»**, che diventa «Chiusa» solo dopo gli esiti compilati dall'utente. Nessuna pubblicazione in produzione prima del collaudo fisico, salvo permesso esplicito dell'utente.

### Verdetto di Opus sul lavoro
**Approvato con riserve.** Il codice A.2 è circoscritto e corretto: il libretto non regredisce con uno o più esami e le etichette restano leggibili. I due test coprono le guardie di `traslaPiano` senza cambiare il comportamento. Le regressioni emulate sono verdi, ma la maggior parte è stata eseguita sulla build A.1: dopo la correzione sono state rieseguite solo pasti e accessibilità. La Preview sullo SHA A.2 va confermata dopo il push. Nessun test su dispositivo fisico è stato eseguito. Stato: **Chiusa con riserva: collaudo fisico pendente**. Diventa «Chiusa» solo con gli esiti del §9 compilati dall'utente. Nessuna pubblicazione in produzione prima di allora senza il suo permesso esplicito.
