# Rapporto: consolidamento del piazzamento libero

Branch `integrazione-fase-c`. Vale solo dopo l'attivazione (T). **T è rimasto nullo**: con T nullo l'app si comporta come prima. Nessuna migrazione, nessun dato reale toccato, nessun merge, nessuna pubblicazione in produzione. Il sistema a zone e slot non è tornato e la mappa non è stata ridisegnata. Regole di prodotto e economia invariate (punti, livelli, costruttori `[1,2,2,3,3,4]`, potenziamenti, sinergie −10% max −30%, spostamenti e progetti senza punti).

Le prove sono state fatte con **Chromium emulato** (Playwright) e Supabase simulato. Niente di quanto segue è stato provato su Safari, iPhone o iPad reali.

## 1. Funzionalità completate

**Sincronizzazione e conflitti** (`src/core/terreno.js`, `economia.js`, `ospedale.js`, `sincronia.js`)
- Collocazione ordinata e deterministica (`collocaTutti`): vince chi ha scelto prima (a parità, l'id). Chi perde va al posto valido più vicino, e il cambio viene **registrato**. Se non c'è posto l'edificio non si sovrappone e non sparisce: resta "senza posto", dichiarato.
- Ogni spostamento d'ufficio diventa un **avviso esplicito** nel documento sincronizzato, con id uguale su ogni dispositivo. Si mostra finché lo studente non conferma ("Va bene così", che si sincronizza). Niente spostamenti silenziosi.
- **"Scegli tu dove"** (`ricolloca`): chi è stato spostato dal sistema sceglie il suo posto, gratis, senza costruttore, anche con il reparto in cantiere.
- Spostamenti concorrenti dello stesso reparto: ne resta uno attivo, vale l'ultimo, uguale in ogni ordine di unione. Spostamenti in sequenza restano nello storico.
- Acquisti simultanei: nessuno si perde. Se superano i costruttori o il saldo, il tetto superato viene **dichiarato** (`costruttoriOltre`, `debito`, con messaggio) e coperto dai punti futuri. Non si annulla nulla di nascosto.

**Esperienza**
- Sentieri: rete di percorsi calcolata dal viale verso ogni edificio, deterministica, disegnata in un'unica mesh istanziata. Un edificio chiuso da altri è dichiarato isolato, non nascosto.
- Reparti speciali piazzabili e spostabili con le stesse regole, gratis.
- Ospedale degli amici: disegnato sul piano regolatore (vedi limiti).
- Scivolamento animato negli spostamenti, con piastra sul posto di arrivo riservato.
- Barra di piazzamento compatta su telefono: il pulsante di conferma non viene più tagliato a 390 px.

**Proposta server:** `docs/PROPOSTA-VALIDAZIONE-SERVER.md` (solo documento).

## 2. Problemi corretti in questa fase

- Dopo un avviso su un reparto ancora in cantiere, "Scegli tu dove" veniva offerto e poi rifiutato con "Il reparto è in lavori". Trovato dal nuovo collaudo a due dispositivi. Ora funziona e il cantiere resta intatto (test dedicato).
- Il pulsante "Costruisci 200" tagliato su iPhone emulato: riga a capo e suggerimento più corto.
- Ombre ricalcolate a ogni fotogramma: ora con limite di frequenza; i passaggi aggiuntivi sono scesi da circa 2,16 a 1,44 per fotogramma (misura su GL software).
- Dati con posizioni sovrapposte o fuori area, anche scritti male da un client: mai sovrapposizioni, mai edifici persi (test con 60 casi casuali).

## 3. Verifiche eseguite

- **Test automatici:** `npm test` **765/765**. Nuovi in questa fase: `test/conflitti.test.js` (15), `test/percorsi.test.js` (4), `test/copertura-placement.test.js` (3), più `test/terreno.test.js` della fase precedente (22).
- **Build:** `npm run build --prefix app` riuscita.
- **Collaudo browser, piazzamento** (`collaudo-placement.mjs`): desktop, iPad e iPhone emulati, nessun errore.
- **Collaudo browser, due dispositivi** (`collaudo-sync.mjs`, nuovo): due contesti con lo stesso account finto. Il dispositivo A compra, B (offline) ha comprato un altro reparto sullo stesso posto con scelta più recente. Verificato: nessuna sovrapposizione, nessun reparto né cantiere perso, avviso visibile, avviso salvato e uguale per tutti, "Risistema" gratuito senza nuovi lavori, avviso chiuso, **stessa disposizione dopo il ricaricamento** e nessun avviso. Eseguito su desktop, iPhone e iPad emulati, tutti i controlli passati. Il dispositivo B ha mostrato anche l'avviso sul debito di punti.
- **Collaudo 42 reparti** (`collaudo-42.mjs`): tutti e tre i formati, nessun errore di pagina, barra di piazzamento dentro lo schermo e leggibile.

### Copertura rispetto ai vecchi test (eliminati perché provavano l'API a zone e slot)
| Comportamento vecchio ancora necessario | Dove è coperto ora |
|---|---|
| Ogni reparto ha un posto, tutti distinti | piano regolatore a 42 in `terreno.test.js`; disposizione dei 42 dopo i conflitti in `conflitti.test.js` |
| Acquisto con posto valido, nessuna sovrapposizione | `terreno.test.js` (acquisto, posto non valido: nulla comprato) |
| Spostamento: regole, nessun costo, livello e storico restano | `terreno.test.js` |
| Spostamento in corso, arrivo riservato | `terreno.test.js` |
| Sinergie dalla posizione, ricalcolate | `terreno.test.js` (vicini sì, lontani no, area tematica) |
| Il posto scelto accorcia il cantiere | `copertura-placement.test.js` (**era scoperto, aggiunto**) |
| Due dispositivi: nessuna perdita, nessuna collisione | `terreno.test.js`, `conflitti.test.js`, `collaudo-sync.mjs` |
| Medicina e Odontoiatria: stessa mappa | `copertura-placement.test.js` (**era scoperto, aggiunto**) |
| Riduzione 10% per sinergia, max 30% | `test/mappa.test.js` (invariato) |
| Rotazioni e collisioni | `terreno.test.js` (rotazione, validazione, accesso) |
| Annullamento | `copertura-placement.test.js` (tentativo non valido: nessun ospedale nuovo da salvare); annulla/Esc dall'interfaccia in `collaudo-placement.mjs` |
| Persistenza dopo ricaricamento | `terreno.test.js` (JSON), `collaudo-sync.mjs` (browser) |
| Integrità del progresso | `conflitti.test.js` (acquisti, cantieri e livelli restano) |

Test vecchi **sostituiti, non modificati per farli passare**: `hospital-mappa.test.js` eliminato e `mappa.test.js` ridotto alla sola `riduzioneDurata`, perché provavano un'API rimossa.

## 4. Problemi residui

- **Prestazioni con 42 reparti.** Misurato circa 520–690 chiamate di disegno e circa 125–175 mila triangoli per fotogramma. Non ho ridotto la geometria né introdotto livelli di dettaglio: questa fase ha limitato solo il costo delle ombre. Su un telefono vero potrebbe non essere fluido. È il primo candidato per la prossima fase (fusione delle mesh per reparto, livelli di dettaglio, riduzione dei triangoli).
- **Ospedale degli amici sul piano regolatore**, non sulle posizioni reali: il profilo pubblico non le contiene.
- **I sentieri sono una rete derivata e di sola vista**, non strade modificabili dallo studente.
- **La concorrenza reale** (tempi, ordine di arrivo) è provata a livello di core e con un secondo dispositivo simulato che scrive lo stato locale a mano. Non è provata con due vere sessioni autenticate contro un server.

## 5. Verifiche non eseguibili

- **Safari / iPhone / iPad reali:** nessuno a disposizione. Tocco vero, pinch di iOS, gesti di bordo, barra degli indirizzi dinamica e prestazioni su GPU mobile **non sono verificati**. Quelli che il rapporto chiama "iPhone" e "iPad" sono emulazioni Chromium.
- **Fluidità reale:** le misure (ad esempio mediana 116–617 ms per fotogramma) sono su **GL software** (SwiftShader) e **non rappresentano un telefono**. Servono per confrontare prima e dopo, non come prestazione attesa.
- **Il server:** nessuna validazione lato server è stata provata perché non esiste ancora. Nessun test contro il database reale.
- **Anteprima di Vercel:** vedi sotto per l'esito.

## 6. Interventi che richiedono autorizzazione

1. Implementare la **validazione lato server** secondo `docs/PROPOSTA-VALIDAZIONE-SERVER.md` (Edge Function che riusa `src/core/`, blocco transazionale, eventuale migrazione). Serve anche confermare la soglia di debito tollerato (regola economica).
2. Una **colonna per le posizioni nel profilo pubblico** (`giocatori.mappa`) per mostrare agli amici l'ospedale reale: migrazione.
3. **Attivare T**, quindi il nuovo sistema in produzione.
4. **Merge e pubblicazione** del branch.
5. Prova su **dispositivi reali** (iPhone/iPad con Safari): a carico dell'utente.
