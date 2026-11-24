# MedlyMate

App web installabile (PWA) per studenti di Medicina e Odontoiatria di UniTS Trieste. Lo studente usa solo iPad e iPhone, quindi tutto deve funzionare da browser mobile. Interfaccia solo in italiano. Nome scritto "MedlyMate".

## Regole che non si discutono
- Costo zero: solo piani gratuiti di Vercel e Supabase. Se qualcosa chiede un pagamento, fermarsi e avvisare.
- Mai chiedere o stampare password o chiavi segrete. In `src/config.js` c'è solo la chiave pubblica (publishable) di Supabase.
- Ogni utente vede solo i propri dati (RLS già attiva su tutte le tabelle).
- Errore peggiore possibile: sbagliare la quantità di studio necessaria per un esame. Ogni modifica a `src/core/carico.js` e `piano.js` va fatta con test (TDD).

## Com'è fatto
- Niente build. HTML, CSS, moduli ES. Logica pura in `src/core/`, testata con `npm test` (node --test, Node 22).
- `src/core/`: `dates.js`, `occupazioni.js` (tirocini, `finestreStudio`: regole uniche per piano e Oggi, cioè 30 min di margine attorno agli impegni, niente studio prima del primo impegno, buchi sotto 30 min scartati; `minutiLiberi` = finestre con tetto ore di studio), `carico.js` (ore per esame), `piano.js` (piano all'indietro dalla data d'esame; si ricalcola ogni giorno da `fattiMin`; `recuperi` = blocchi saltati, messi oggi per primi e sottratti dal residuo, mai in aggiunta), `appelli.js` (fattibilità di un appello), `orari.js` (lettura iCal UniTS e riconciliazione), `linkOrari.js`, `oggi.js` (colloca i blocchi di oggi del piano nelle `finestreStudio`, prima la sera; frase e avvisi; minuti richiesti = collocati + dichiarati "senza spazio", che con piano e orari coerenti resta vuoto), `testi.js` (durate, date, nomi in italiano), `settimana.js` (lunedì–domenica, giornata per giorno, totali per esame), `esami.js` (riepilogo: fatto + pianificato + mancante = fabbisogno; verdetto per ogni appello futuro con `fattibilitaAppello`), `validaTirocinio` in `occupazioni.js`, `stato.js` (dati dello studente → piano: esami di corso/anno con appelli e data scelta, ore fatte = blocchi spuntati nei giorni prima di oggi, recuperi = blocchi dell'ultimo piano salvato non spuntati, piano di ieri tenuto per tutto il giorno; moduli: un esame si può dividere in moduli con CFU propri e appelli propri, `validaModuli` esige che la somma dei CFU sia quella dell'esame, `ripartisciFatti` divide per CFU o risomma le ore già fatte), `importazione.js` (iCal → lezioni confrontate con quelle già viste, nomi noti da piani.json, aggiornamento ogni 6 ore, insegnamenti seguiti ancora validi).
- `index.html` + `src/ui/` (app.js: navigazione a hash, un solo calcolo per tutte le schermate; oggi.js, settimana.js, esami.js, profilo.js, tema.js, html.js con escape, stile.css). Niente più dati d'esempio. In localStorage (finché non c'è il login): `medlymate.impostazioni`, `medlymate.appelli` (per corso|anno, chiave = nome esame o `esame › modulo`), `medlymate.moduli` (per corso|anno), `medlymate.fatti` (blocchi spuntati con minuti e giorno), `medlymate.pianoGiorno` (piano di oggi e di ieri), `medlymate.orari`, `medlymate.corsi`. Prova su un giorno preciso: `?oggi=2026-11-24&ora=10:43`.
- Accesso e dati: `src/ui/account.js` parla direttamente con Supabase (Auth e REST, nessuna libreria, solo chiave pubblica). `src/core/account.js` (controlli, messaggi in italiano, link delle email `#access_token=…&type=signup|recovery`), `src/core/sincronia.js` (vince la copia più recente tra dispositivo e account; i dati di un altro utente sul dispositivo non si usano mai; configurazione iniziale in 3 passi: corso, lezioni, ore). Tabella `stato_utente` con un documento per utente (RLS "solo i miei dati"). Uscendo i dati vengono tolti dal dispositivo.
- `src/data/piani.json`: esami dei piani di studio 2025/26 (Medicina e Odontoiatria, anni 1–6). Il 2° anno di Medicina ha già modalità d'esame e propedeuticità dalle schede UniTS; gli altri anni hanno un `tipo` stimato, da verificare.
- `api/orari.js`: funzione serverless Vercel che scarica l'iCal da orari.units.it (solo quel dominio), cache 120 s. `api/corsi.js`: elenco dei corsi di Agenda Web (combo.php, codici di corso/anno/curriculum), cache un giorno. Le funzioni girano in fra1.
- `src/core/corsiUnits.js`: da corso e anno scelti ai codici UniTS (ME03A/ME04A per 1°–2° anno, ME03_OSP/ME04_OSP dal 3°), anno accademico (da agosto quello nuovo, nel link `anno=2026` per il 2026/27) e link della pagina orari. Lo studente non incolla nessun link.
- Supabase: progetto `medlymate` (ref `rrvpprlqzjbsazarjtpz`, eu-central-1). Schema in `supabase/README.sql` (riassunto; la migrazione è `schema_iniziale`).
- Vercel: progetto `medlymate` (piano gratuito) collegato al repository GitHub; ogni push sul branch di produzione impostato in Vercel si pubblica da solo su https://medlymate.vercel.app. Da questo ambiente api.vercel.com e orari.units.it sono bloccati: controllare le pubblicazioni con gli strumenti MCP di Vercel.
- PWA: `manifest.webmanifest`, icone in `icone/`, `sw.js` (file dell'app prima dalla rete poi dalla copia salvata, `/api/` solo rete). Aggiungendo un file a `src/` va aggiunto anche all'elenco `APP` in `sw.js` e va alzata `VERSIONE`.

## Design (scelto dall'utente: stile A, "Carta e inchiostro", con selettore tema)
- Schermata di riferimento: `design/oggi-stile-A.dc.html` (formato canvas Design di Claude, usarla come riferimento visivo).
- Token colore e font in `design/tokens.css`. Il tema ha tre modi: chiaro, scuro, automatico (`data-theme="light|dark|auto"` su `<html>`, scelta salvata in localStorage con try/catch, default automatico).
- Titoli Newsreader, testo Instrument Sans. Un solo accento verde (studio), terracotta per il recupero, blu ardesia per le lezioni.
- Barra del giorno 08–22 come elemento principale della schermata Oggi. Niente emoji, icone lineari 1.5, bersagli tocco almeno 44 px, contrasto almeno 4.5:1 in chiaro e scuro.
- L'utente aggiungerà altre skill di design: usarle nel passaggio schermate/rifinitura.

## Cosa resta da fare
1. Schermate: fatte tutte e quattro con dati d'esempio (Oggi, Settimana, Esami con scelta dell'appello, Profilo con tema, corso e anno, ore di studio, insegnamenti seguiti, link orari salvato e validato, tirocini).
2. Importazione lezioni: automatica da corso e anno (all'apertura, al cambio di corso/anno, poi ogni 6 ore; `medlymate.corsi` e `medlymate.orari` in localStorage; se il sito non risponde restano le lezioni già scaricate). Verificata sulle funzioni pubblicate (Medicina 2°, Odontoiatria 3°). Esami veri: dal piano di studi per corso/anno, appelli inseriti a mano in Esami (il primo aggiunto viene scelto), si parte da zero ore fatte. Da fare: leggere gli appelli da Esse3 in automatico, se possibile.
3. Login e salvataggio dei dati: fatti (accesso, iscrizione con conferma email, password dimenticata, configurazione iniziale, sincronizzazione tra iPhone e iPad). Da configurare nel pannello Supabase: Site URL e Redirect URL = https://medlymate.vercel.app; il servizio email di prova di Supabase manda solo agli indirizzi del team: per i colleghi serve un SMTP gratuito o togliere la conferma email.
4. PWA e pubblicazione su Vercel: fatte.
5. Taratura del carico: modulo Google anonimo per gli esami del 1° anno (`taratura/crea-modulo.gs`, piano di analisi in `taratura/README.md`), in attesa di risposte. Valori iniziali: 15 ore per CFU.
6. Fase 2: recupero con PDF degli appunti che diventano flashcard e schemi con l'AI scelta dall'utente (nessuna API a pagamento).

## Dati d'esempio
Le schermate di design usano esami e date inventati. Non vanno copiati nell'app.
