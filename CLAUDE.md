# MedlyMate

App web installabile (PWA) per studenti di Medicina e Odontoiatria di UniTS Trieste. Lo studente usa solo iPad e iPhone, quindi tutto deve funzionare da browser mobile. Interfaccia solo in italiano. Nome scritto "MedlyMate".

## Regole che non si discutono
- Costo zero: solo piani gratuiti di Vercel e Supabase. Se qualcosa chiede un pagamento, fermarsi e avvisare.
- Mai chiedere o stampare password o chiavi segrete. In `src/config.js` c'è solo la chiave pubblica (publishable) di Supabase.
- Ogni utente vede solo i propri dati (RLS già attiva su tutte le tabelle).
- Errore peggiore possibile: sbagliare la quantità di studio necessaria per un esame. Ogni modifica a `src/core/carico.js` e `piano.js` va fatta con test (TDD).

## Com'è fatto
- Niente build. HTML, CSS, moduli ES. Logica pura in `src/core/`, testata con `npm test` (node --test, Node 22).
- `src/core/`: `dates.js`, `occupazioni.js` (tirocini, minuti liberi), `carico.js` (ore per esame), `piano.js` (piano all'indietro dalla data d'esame, recupero), `appelli.js` (fattibilità di un appello), `orari.js` (lettura iCal UniTS e riconciliazione), `linkOrari.js`, `oggi.js` (colloca studio e recuperi nei buchi tra le lezioni con 30 min di margine, mai la mattina prima del primo impegno del giorno (scelta dell'utente: si prepara e raggiunge la sede), frase e avvisi della giornata; minuti richiesti = collocati + dichiarati "senza spazio"), `testi.js` (durate, date, nomi in italiano).
- `index.html` + `src/ui/` (app.js navigazione a hash, oggi.js, profilo.js con selettore tema, tema.js, stile.css). `src/demo/esempio.js`: dati d'esempio relativi a oggi, da togliere quando arrivano login e orari veri. Prova su un giorno preciso: `?oggi=2026-11-24&ora=10:43`.
- `src/data/piani.json`: esami dei piani di studio 2025/26 (Medicina e Odontoiatria, anni 1–6). Il 2° anno di Medicina ha già modalità d'esame e propedeuticità dalle schede UniTS; gli altri anni hanno un `tipo` stimato, da verificare.
- `api/orari.js`: funzione serverless Vercel che scarica l'iCal da orari.units.it (solo quel dominio), cache 120 s.
- Supabase: progetto `medlymate` (ref `rrvpprlqzjbsazarjtpz`, eu-central-1). Schema in `supabase/README.sql` (riassunto; la migrazione è `schema_iniziale`).
- Vercel: progetto `medlymate`, per ora c'è solo un segnaposto.

## Design (scelto dall'utente: stile A, "Carta e inchiostro", con selettore tema)
- Schermata di riferimento: `design/oggi-stile-A.dc.html` (formato canvas Design di Claude, usarla come riferimento visivo).
- Token colore e font in `design/tokens.css`. Il tema ha tre modi: chiaro, scuro, automatico (`data-theme="light|dark|auto"` su `<html>`, scelta salvata in localStorage con try/catch, default automatico).
- Titoli Newsreader, testo Instrument Sans. Un solo accento verde (studio), terracotta per il recupero, blu ardesia per le lezioni.
- Barra del giorno 08–22 come elemento principale della schermata Oggi. Niente emoji, icone lineari 1.5, bersagli tocco almeno 44 px, contrasto almeno 4.5:1 in chiaro e scuro.
- L'utente aggiungerà altre skill di design: usarle nel passaggio schermate/rifinitura.

## Cosa resta da fare
1. Schermate: Oggi (fatta, con dati d'esempio) e tema in Profilo (fatto). Restano Settimana, Esami (con fattibilità appelli), resto del Profilo (corso, insegnamenti seguiti, ore di studio, link orari, tirocini).
   Da sistemare: `piano.js` calcola la capacità del giorno senza i 30 min di margine attorno alle lezioni e contando anche la mattina prima delle lezioni, regole che invece `oggi.js` applica, e i recuperi si sommano al piano del giorno; quando non entra, Oggi lo dichiara, ma il piano andrebbe riallineato (con TDD).
2. Prima importazione: incolla il link orari, scegli gli insegnamenti seguiti (modificabile dopo).
3. Login Supabase (email e password) e salvataggio dei dati.
4. PWA (manifest + service worker) e pubblicazione su Vercel.
5. Taratura del carico di studio con 3 esami già dati (valori iniziali: 15 ore per CFU, da verificare).
6. Fase 2: recupero con PDF degli appunti che diventano flashcard e schemi con l'AI scelta dall'utente (nessuna API a pagamento).

## Dati d'esempio
Le schermate di design usano esami e date inventati. Non vanno copiati nell'app.
