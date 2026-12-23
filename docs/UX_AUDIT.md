# MedlyMate · Master UX/UI Audit (01/12/2026)

Documento centrale dell'audit. **Nessun codice dell'app è stato modificato** durante la Fase 0–6. Sezioni riempite man mano; la sintesi per l'approvazione è alla fine.

Legenda evidenza: **V** = verificato (letto nel codice o misurato nel browser) · **S** = suggerimento di miglioramento · **I** = ipotesi da verificare su dispositivo.

---

## 0. Strumenti e skill (Fase 0)

| Strumento | Stato | Uso effettivo |
|---|---|---|
| Graphify (Graphify-Labs/graphify, pacchetto `graphifyy` 0.9.124) | Installato in questa sessione (`uv tool install graphifyy`); grafo costruito con `graphify update .` (solo AST, nessun LLM, 10 s): 5.889 nodi, 11.588 relazioni, 322 comunità | Query strutturali sul grafo; attenzione: il grafo include anche `.agents/skills`, `taratura/` e `docs/` (rumore) |
| Integrazione Claude Code di Graphify (`graphify claude install`) | Eseguita: ha scritto una sezione in `CLAUDE.md` e 3 hook in `.claude/settings.json` (percorso assoluto `/root/.local/bin/graphify`). **Non committati**: vanno decisi all'approvazione | – |
| uxaudit (gotalab) | Plugin installato e abilitato; **non eseguibile in questa sessione**: serve riavvio/`/reload-plugins` per caricare la skill e Node 24 nel `PATH` (Node 24.23.0 scaricato in `/opt/node24`, non nel PATH). Non simulato | Non usato come skill; coperto con axe-core + Playwright (v. sotto) |
| chrome-devtools-mcp | Plugin installato (v1.11.0); gli strumenti MCP non sono caricati in questa sessione. Non simulato | Sostituito da Playwright + CDP (metriche web, throttling) |
| Impeccable | Disponibile (progetto) | Critica del 30/11 + rubrica |
| Frontend Design (Anthropic) | Plugin abilitato | Consultato dall'agente UI |
| UI UX Pro Max | Disponibile (progetto) | Agente UI |
| Emil Design Engineering | Disponibile (progetto) | Agente movimento (consultata) |
| Web Design Guidelines (Vercel) | Disponibile (progetto) | Agente accessibilità/standard |
| UX Skills (parhamb/design-skills) | Installate il 01/12 (18 cartelle `ux-*`) | Agenti UX, accessibilità, contenuti |
| Ponytail, Unslop | Disponibili (anthropic-skills) | Agente contenuti |
| Motion.dev (skill `motion`) | Disponibile (progetto) | Agente movimento. L'audit MotionScore è di Motion+ (a pagamento): escluso |
| Playwright MCP / Playwright locale | Disponibile; usato il Playwright locale con backend simulato | Schermate, axe-core, tastiera, prestazioni |
| Figma MCP, 21st.dev MCP | Disponibili (non necessari in questa fase: nessun file Figma; 21st solo se si decide di sostituire un componente) | – |
| Plan Mode, Subagents, Test automation, Context management | Subagents usati (5 aree); test automatici 488/488 | – |

Limiti dichiarati: backend Supabase raggiungibile solo simulato (dati d'esempio); sito pubblico non raggiungibile da qui, prestazioni misurate sulla build di produzione in locale; Safari/iOS non disponibile (solo Chromium): tutto ciò che dipende da WebKit è **I**.

---

## Risultati dell'agente MOVIMENTO (codice, V salvo dove indicato)

- **M-01 P1** Cambio scheda con `AnimatePresence mode="wait"` (App.jsx ~477-497): uscita 0,16–0,22 s poi entrata 0,36–0,42 s, in sequenza ≈ 0,55–0,6 s per vedere la pagina nuova; azione ad alta frequenza. Proposta: uscita istantanea o `popLayout`, entrata solo opacità 0,16 s; scorrimento laterale solo per Amici.
- **M-02 P1** "Segna fatta" (Oggi.jsx ~134) senza pressione né esito: solo cambio colore; i +10 passano da grigio a oro senza gesto. Proposta: scala 0,97 in 140 ms, spunta che si disegna, moneta che salta 6 px, "+10" che sale e svanisce (con riduci movimento solo colore).
- **M-03 P2** Barra di navigazione senza stato di pressione (`:active`/`whileTap` assenti; i `Pulsante` ce l'hanno).
- **M-04 P2** Foglio.jsx: chiusura con la stessa molla dell'apertura (~0,4–0,5 s), nessun trascinamento verso il basso. Proposta: uscita 0,22 s, `drag="y"` dall'intestazione, soglia 100 px/500 px/s; stesso in `focus/parti.jsx`.
- **M-05 P2** Acquisto: feedback in due momenti staccati; **I**: il foglio può coprire la caduta del pezzo 3D.
- **M-06 P2** Salvataggi senza conferma visibile: esito appello (Esami.jsx ~167), Accetta/Rifiuta amicizia (Amici.jsx ~178); ogni schermata inventa il suo avviso, manca un toast unico.
- **M-07 P2** Attivazione notifiche: il foglio sparisce subito dopo il permesso, nessun "fatto" (Notifiche.jsx ~41).
- **M-08 P2** Barre: `animate={{ width }}` (Ospedale.jsx ~77); `BarraTreParti` senza transizione (scatta dopo "Segna fatta").
- **M-09 P2** Focus: `feGaussianBlur` sulle 12 lampade, orbite da 140/200 s e respiro sempre accesi (batteria su iPhone); **I** da misurare su Safari.
- **M-10 P3** `filter: saturate` in transizione sullo stato Focus. **M-11 P3** ritardo a cascata in Amici fino a ~0,7 s. **M-12 P3** (I) ciclo 3D a 60 fps con persone/acqua sempre in vista. **M-13 P3** contatore del saldo 1,1 s (meglio 0,6–0,7 s). **M-14 P3** (I) transizione "apri Focus" e ritorno.
- Verificato corretto: nessun `transition: all`, `scale(0)`, `ease-in`; `layout`/`layoutId` non usati; `useReducedMotion` in 21 file più media query sui loop CSS.
- Punti di forza reali: disciplina transform/opacity con curva unica; riduci movimento capillare; scena 3D che si ferma fuori schermo.
- Skill consultate dall'agente: `emil-design-eng`, `motion` (MotionScore escluso, a pagamento).

---

## Risultati dell'agente ACCESSIBILITÀ E STANDARD (codice)

Copertura parziale: letti Foglio, FoglioScuro/Conferma, moduli.jsx, Checkin, Notifiche, Accesso, Andamento, App.jsx e grep su app/src. Verificati a campione da me: A-01, A-04, A-05 (V).

- **A-01 P1 V** `app/index.html:5` viewport con `maximum-scale=1, user-scalable=no`: impedisce lo zoom a pizzico (WCAG 1.4.4). Proposta: `width=device-width, initial-scale=1, viewport-fit=cover`.
- **A-02 P1 V** Fogli (`Foglio.jsx`, `FoglioScuro`, `Conferma`): `role="dialog" aria-modal`, fuoco all'apertura e ripristino ok, ma niente trappola del Tab né `inert` sul resto: con tastiera esterna (iPad/desktop) Tab raggiunge la pagina coperta. Proposta: `inert` sul guscio (come già per Focus) o hook di trappola.
- **A-03 P1 (scelta di prodotto) V** `FoglioNotifiche` non chiudibile e a ogni apertura; la skill ux-notifications raccomanda il contrario (chiedere dopo il valore, rifiuto = app usabile). Proposta minima: "Più tardi" e riproposta non a ogni apertura. *(vedi anche C-01/C-02)*
- **A-04 P2 V** `Oggi.jsx:133-135` "Segna fatta": `aria-label` variabile che non contiene il testo visibile (WCAG 2.5.3) + stato annunciato due volte (aria-pressed e label). Proposta: etichetta fissa `Segna fatta: {esame}` e solo `aria-pressed`.
- **A-05 P2 V** `Andamento.jsx:49,89` `<button role="listitem">`: il ruolo cancella la semantica di pulsante. Proposta: togliere i ruoli list/listitem o `<ul><li><button>`.
- **A-06 P2 V** `tablist/tab` (Piano) e `radio` (Segmenti) senza frecce né roving tabindex (il Checkin invece è corretto).
- **A-07 P2 V** `<main id="contenuto" tabIndex={-1}>` non riceve mai il fuoco dopo il cambio pagina e manca "Salta al contenuto".
- **A-08 P2 V** `Campo` (moduli.jsx): aiuto non collegato con `aria-describedby`, niente `aria-invalid`; già corretti in ProfiloGioco e Ospedale.
- **A-09 P2 V** `Esami.jsx:102` `autoFocus` su `<input type="date">`: su iOS può aprire il selettore da solo (**I** da verificare su iPhone). *(introdotto dal riordino di Esami del 30/11)*
- **A-10 P3** Riepilogo Focus: placeholder come unico aiuto (coerenza). **A-11 P2 S** password senza "mostra/nascondi". **A-12 P3** `role="alert"` usato per messaggi non urgenti (Stanza, Amici); è giusto solo per la proposta di pausa. **A-13 P3 I** bersagli < 44 px non trovati nel codice (da confermare con le misure). **A-14 P3** hex nel JSX non passati dai token (coppie verosimilmente a norma, non calcolate). **A-15 P3 V** testi 0,7–0,75 rem (barra di navigazione, assi Andamento, `TastoTondo`): verificare con Dynamic Type 200%.
- Nessun problema trovato: `lang="it"`, `theme-color` chiaro/scuro, `prefers-reduced-motion`, `:focus-visible` globale, `aria-current`, icone decorative `aria-hidden`, canvas 3D con `role="img"`.
- Punti di forza reali: `inert`+`aria-hidden` durante Focus; Batteria del check-in come radiogroup con frecce; form di Accesso con type/inputMode/autocomplete corretti, paste non bloccato.
- Skill consultate: `web-design-guidelines` (linee guida incluse nella skill), `ux-accessibility`, `ux-forms`, `ux-error-handling`, `ux-notifications`.

---

## Risultati dell'agente CONTENUTI E ONBOARDING

Flusso primo accesso (App.jsx): Accesso → registrazione → "Ti abbiamo mandato un'email" → Accedi → Configurazione (4 passi) → #oggi → foglio notifiche subito → foglio Home dopo 1,2 s → "Il tuo ospedale" dopo 1,5 s (se saltato) → (check-in solo con un appello). Circa 10 azioni prima di studiare; il punto di perdita più probabile è la conferma email con rientro manuale. Verificati da me: C-03, C-12 (V).

- **C-01 P1 V** Foglio notifiche al primo ingresso, senza ritardo e non chiudibile, e promette "Ogni mattina/Gli esami" a chi non ha ancora un appello. Proposta: aprirlo quando esiste un appello scelto; "Non ora".
- **C-02 P1 V** "Ho capito, continua"/"Continua nel browser per ora" valgono solo fino alla prossima apertura (`useState`): chi nega o usa Safari lo rivede sempre. Proposta: rinvio salvato 7 giorni + promemoria nel Profilo.
- **C-03 P1 V** Il foglio "Aggiungi alla Home" (1,2 s) non controlla `chiediNotifiche`: su iOS Safari due fogli di fila con lo stesso messaggio.
- **C-04 P1 V** Nuovo utente senza appelli: Oggi lo guida ("Scegli gli appelli"), l'Ospedale (pagina iniziale) dice solo "Oggi niente studio in programma" senza il pulsante giusto.
- **C-05 P2 V** "Turno" usato in tre sensi (pagina, giornata, sessione) e barra "Turno" vs pagina Oggi/Planner; pulsante check-in "Inizia il turno".
- **C-06 P2** notifica buongiorno vaga; **C-07 P2** notifica esito identica per 6 volte (1,7,14,30,60,90 giorni): rischio che si spengano tutte; **C-08 P2** "In bocca al lupo… il lavoro l'hai fatto" contraddice un esame in ritardo; **C-09 P2** notifiche amici lunghe, tu/voi mescolati, bonus +10% da riverificare; **C-10 P2** dopo la registrazione manca "non ti è arrivata?", rinvio e indicazione di Spam; **C-11 P2** errori senza via d'uscita (`account.js`, `notifiche.js` può mostrare `e.message` in inglese); **C-12 P2 V** frase sui semestri di 45 parole e commento "tre passi" (sono quattro); **C-13 P3** gergo ("scarto" non verificato), "Tocca ⋯" non accessibile; **C-14 P3** microcopy ("Ho capito, continua", "Salta" senza oggetto); **C-15 P3** frase Installa di 35 parole ("memoria separata"); **C-16 P3 S** titolo accesso con tre termini interni di fila; **C-17 P3** "Il link non è valido" senza dove andare.
- Punti di forza reali: foglio notifiche che distingue i tre casi con uscita onesta; Configurazione con "perché", "Passo n di 4", Indietro; errori di account in italiano e specifici.
- Skill consultate: `unslop` (solo la parte sui testi), `ponytail` (è un modo di lavorare per scrivere codice: non pertinente a un audit in sola lettura), `ux-content`, `ux-help-onboarding`, `ux-notifications`.
- Limite: non letti Planner, Esami, Amici, Stanza, Profilo; il gergo "recupero", "gruppo di moduli", "scarto" è **I**.

---

## 1. Architettura individuata (Fase 1.1)

- **Stack**: React 19 + Vite 8 + Tailwind 4 + `motion/react` (app/), motore in JavaScript puro (`src/core/`, ~3.200 righe in 45 moduli, 56 file di test, 488 test verdi), dati in `localStorage` con sincronia a tre vie verso Supabase (`stato_utente`), backend Supabase (Auth, Postgres con RLS, Realtime privato, Edge Functions `avvisa-amici` e `invia-programmate`, pg_cron + pg_net), funzioni Vercel `api/orari` e `api/corsi`, Three.js per l'ospedale 3D (chunk separato). PWA con service worker generato dalla build.
- **Routing**: a hash, senza libreria (`useVista` in `App.jsx`). Fasi: caricamento → accesso / nuova password → configurazione (4 passi) → app. Schermate pesanti caricate a parte (`pigra`).
- **Stato**: letture sincrone da `localStorage` con `useSyncExternalStore` (`archivio.js`), hook per dominio (`useGiornata`, `useFocus`, `usePercorso`, `useGiocatore`, `useStanze`…); il calcolo del piano è una funzione pura (`calcolaGiornata`).
- **Autorizzazioni**: RLS su tutte le tabelle; nessuna regola di scrittura diretta sulle tabelle delle stanze (solo funzioni `security definer`); canali Realtime privati con regola su `realtime.messages`.
- **Design system**: token in `design/sistema/tokens.css` (temi chiaro/scuro/automatico), Tailwind sui token, movimento in `movimento.js`; contrasti controllati da `test/sistema.test.js`.
- **Grafo (Graphify)**: nodi più connessi `Icona()` (91), `leggi()` (80), `AppPrincipale()` (64), `Pulsante()` (63), `scrivi()` (55): conferma che UI e archivio locale sono i due nuclei. `AppPrincipale` concentra 64 relazioni: è il punto di accoppiamento più alto (fogli, notifiche, stanze, check-in, riepilogo, Home).
- **Rischi architetturali per l'audit**: (1) `App.jsx` (≈600 righe) decide da solo l'ordine di 7 fogli automatici con `useEffect` indipendenti → collisioni (vedi C-03); (2) tre sistemi di avviso (toast di App, di Ospedale, di Focus); (3) `FoglioNotifiche` non chiudibile e dipendente da `useState` non persistente.

## 2. Inventario delle pagine e delle funzioni (Fase 1.2)

| Pagina (hash) | Obiettivo | Funzioni principali | Collegamenti | Criticità collegate |
|---|---|---|---|---|
| **Ospedale** `#ospedale` (iniziale) | vedere il proprio ospedale e capire il turno | plastico 3D, turno di oggi, check-in, stanze, livello, Classifica e amici, Invita, "Costruisci" | Turno, Focus, Amici, negozio | C-04, M-05, U-* |
| **Turno** `#oggi` | cosa fare oggi | linea del tempo, "Segna fatta", pasti proposti, "Oggi cambia qualcosa?", libretto, percorso | Focus, Piano › Esami | A-04, M-02, C-05 |
| **Piano** `#planner` | pianificare | Settimana (barre per giorno, esporta .ics), **Esami** (appelli, ore, esito, corona, programma, moduli, amici), Andamento (statistiche) | Turno | A-05, A-06, A-09, M-08 |
| **Focus** `#focus` | studiare | casa (attività, modalità libero/obiettivo/cicli), sessione (quadrante), pausa, stanza di studio insieme, riepilogo | Ospedale (uscita) | M-09, A-02 |
| **Profilo** `#profilo` | impostare | percorso/gamification, giornata e ore, impegni, sessioni, tirocini, corso e lezioni, aspetto, Home, account, informazioni | – | C-12, A-11 |
| **Amici** `#amici` (sotto Ospedale) | confronto sociale | classifica, richieste, traguardi, stanze, "Quando studi", ospedale di un amico | Ospedale | M-06, C-09 |
| Accesso / Iscrizione / Nuova password | entrare | form, link email | Configurazione | C-10, C-11, A-11, A-08 |
| Configurazione (4 passi) | primo avvio | corso e anno, lezioni, ore, ospedale | app | C-12 |
| Fogli | – | Check-in, Riepilogo settimana, Notifiche, Installa, Profilo di gioco, Invita, Costruisci | – | A-02, C-01…C-03 |

Funzioni **verificate in uso** nelle prove (backend simulato): tutte le viste sopra si aprono senza errori di pagina; le stanze funzionano dal vivo (screenshot dell'utente del 01/12: "In diretta", avvio per tutti). Non verificabili da qui: notifiche push reali, Safari/iOS.

---

## Risultati dell'agente UX (percorsi e architettura dell'informazione)

Visti: schermate 375 px chiaro (Ospedale, Turno, Piano, Esami, Profilo) e codice; **non aperti** Focus, stanze, Andamento (quindi U-15 è I). Verificati da me: U-01, U-04, U-11.

| Percorso | Passaggi (stima dal codice) | Facilità 1-5 |
|---|---|---|
| (a) Primo accesso → prima sessione | iscrizione, email, 4 passi, poi scegliere un appello in Piano › Esami: 12-15 tocchi | **2** |
| (b) Scegliere un appello e capire il piano | 5-6 tocchi | 3 |
| (c) Uso quotidiano → Focus | 2 tocchi dall'Ospedale | **5** |
| (d) Gestire le attività | 1-4 tocchi secondo la funzione | 4 |
| (e) Gamification e ospedale | 1-3 tocchi | 3 |
| (f) Progressi | 2 tocchi | 4 |
| (g) Amici e stanze | 1-3 tocchi, molti ingressi | 3 |
| (h) Rientro dopo inattività | nessun "bentornato" | 3 (I) |
| (i) Recupero da errori | nessun indicatore offline/sessione scaduta | **2** |

- **U-01 P1 V** Dopo la configurazione si atterra su Turno (`App.jsx:630` → `#oggi`), il resto del tempo l'app apre su Ospedale (`vistaDa` default): modello mentale che cambia senza spiegazione.
- **U-02 P1 V** Il passo che sblocca tutto, "scegli un appello", sta in fondo a Turno e si ripete come 8 pulsanti uguali in Esami (pagina ~4.700 px a 375 px).
- **U-03 P2 V** Esami apre con corona d'alloro e interruttore "Appelli con gli amici" sopra l'elenco: funzioni rare davanti al compito principale.
- **U-04 P1 V** Le notifiche non sono controllabili dal Profilo (nessuna voce); in Amici c'è solo una riga di stato. Con il foglio obbligatorio è il secondo lato dello stesso problema.
- **U-05 P2 V** "Ho già studiato N ore" è a 4 tocchi (Piano › Esami › esame › "Appelli, ore e programma"): decisiva per la correttezza del piano di chi arriva con studio già fatto, ma non si scopre.
- **U-06 P2 V** Cambiare le ore di oggi si fa in 4 posti (riga energia, "Oggi cambia qualcosa?", Profilo, icona ⇄); "Così così" non dice che è l'energia.
- **U-07 P2 V** Icone ▶ e ⇄ sulle schede sessione senza testo visibile.
- **U-08 P3 V** Stessa azione con tre nomi ("Inizia la sessione", "Avvia Focus", ▶). **U-09 P2 V** Il link "Tutta la giornata" porta a Turno, la cui pagina ha titolo "Buongiorno": nessun titolo coincide con la barra (Ospedale, Turno).
- **U-10 P2 I** A gioco spento Amici/stanze potrebbero non avere ingresso. **U-11 P1 V** Nessun indicatore di offline né di sessione scaduta (la sincronia si ferma in silenzio, `sincronia.js`). **U-12 P2 S** L'esito dell'appello si trova solo dentro Esami o dalla notifica. **U-13 P3 V** Profilo ~5.700 px (da verificare se le sezioni nascono aperte solo per lo script di cattura). **U-14 P3 S** Dopo giorni di inattività il piano ricalcola senza dire cosa è cambiato. **U-15 P3 I** Troppi ingressi alle stanze (Ospedale, Focus, Amici, avviso, link).
- Punti di forza reali: un tocco dall'intenzione alla sessione; il piano spiega sé stesso ("Appello il 10 febbraio… Restano 149 h 30…"); Piano con tre schede coerenti e stati distinguibili.
- Skill consultate: `ux-review`, `ux-navigation`, `ux-information-architecture`, `ux-help-onboarding`, `ux-settings` (rubrica di Impeccable non letta dall'agente).

---

## Risultati dell'agente UI (design system e qualità visiva)

Evidenza: schermate audit2 (chiaro 375–1280) e vecchie catture di stanze/accesso/amici dark. Livello generale alto, **nessun P0/P1**. Verificati da me sulle schermate attuali: D-01, D-03, D-13 (V). D-15 e D-19 sono **già risolti o artefatti** (vedi sotto).

- **D-01 P2 V** Turno a 1280: la colonna destra ("Il tuo libretto") finisce a ~580 px e sotto restano ~1.200 px vuoti mentre la sinistra scorre fino a 1.780; "Oggi cambia qualcosa?" sta lontano dal turno che modifica. Proposta: colonna destra sticky oppure spostare lì "Oggi cambia qualcosa?".
- **D-02 P2 V** Esami a 768/1280: schede su due colonne con altezze diverse → buchi (Patologia sola a sinistra con ~700 px vuoti a destra). Proposta: griglia con righe allineate o colonna max 720 px.
- **D-03 P2 V** Ospedale a 768–1024: sotto 1180 px nessun layout a due colonne: banner 976×400 con vuoti ai lati, card a tutta larghezza con righe da 120+ caratteri, "Inizia la sessione" largo 910 px. Il riordino del 30/11 ha riguardato 1440, non l'iPad. Proposta: due colonne già da ~900 px o `max-w` 720 px.
- **D-04 P2 V** Profilo a 1280: etichetta a sinistra e select all'estremo destro, ~600 px di distanza. Proposta: `max-w-[640px]` per le righe dei moduli.
- **D-05 P2 V** "+10" in Turno è una moneta grigia (stato "disabilitato") mentre in Ospedale è oro pieno; "Questa settimana" nel Piano è verde pallido come un controllo spento. Proposta: "+10" a colori in entrambe, grigio solo a sessione fatta; contrasto del pallido da misurare (I, stimato 2–2,5:1).
- **D-06 P2 S** Link di testo ("Togli", "Cambia", "Tutta la giornata", "Scegli gli appelli", "Aggiungi la data") alti ~20 px e pillole di Esami ~34–38 px. *(Misura automatica a 390 px: nessun bersaglio < 44 px trovato dalla mia misura, che esclude i link in linea nei paragrafi: da confermare con una misura mirata.)*
- **D-07 P3 S** Troppo testo informativo a 11–12 px in grigio-verde (`text-testo-3` 153 volte, `text-testo-2` 110): ore, CFU, giorni all'appello pesano come didascalie. Proposta: pavimento 12 px, dati chiave in `--testo` peso 600, titoli di card su un solo token.
- **D-08 P3 V** Raggi non tutti sui token: `rounded-[28px]` 11 volte, `[20px]` 5, `[22px]` 4, `[24px]` 3 oltre a `rounded-scheda` (35) e `rounded-riga` (38). Proposta: 4 token (scheda, riga, campo, foglio).
- **D-09 P3 V** Due controlli per lo stesso on/off (checkbox in Amici, interruttore in Esami e Profilo). **D-10 P3 V** Altezze dei pulsanti variabili (48/44/~40/~46): proposta 48 primario, 44 secondario, 36 solo in righe dense. **D-11 P3 V** Costruisci: la riga in anteprima si distingue solo per una riga verde piccola. **D-12 P3** (causa I) scena 3D tagliata ai lati a 390 e 1280. **D-13 P3 V** In Focus l'etichetta "Pausa" sta ~28 px più in basso di "Cambia" e "Termina". **D-14 P3 V** "luca.b" compare tre volte tra Ospedale e Amici; "Studia con gli amici/Apri una stanza/Studia con me" nominano la stessa azione. **D-16 P3 S** filtri Amici alti ~190 px. **D-17 P3** "Il tuo percorso" non usa l'intestazione delle altre sezioni del Profilo. **D-18 P3 V** nel Piano i blocchi brevi diventano pallini a righe illeggibili e la legenda va a capo. **D-20 P3 V** Accesso: ~110 px vuoti e link secondari alti ~20 px. **D-21 P3 V** avatar sovrapposti con puntini da 8 px in Focus. **D-22 P3** lime del check-in fuori palette (rapporto ~1,5:1 sul bianco; il nome del livello compensa).
- **Scartati dopo verifica**: **D-15** (pulsante "Invita" oro in dark) è la cattura precedente alla correzione del 30/11; **D-19** ("AM/PM") è la lingua del browser della cattura, non l'app.
- Punti di forza reali: sistema riconoscibile e quasi privo di segni "da template AI"; scena 3D come unico momento ricco con testo leggibile; quadrante Focus e turno a linea del tempo con un solo gesto principale.
- Voti dell'agente (1–5): coerenza componenti 3,5 · gerarchia tipografica 3,5 · ritmo/spaziature 4 · contrasto 4 · **uso dello spazio su tablet/desktop 2,5**.
- Skill consultate: `ui-ux-pro-max`, `ux-visual-design`, `unslop` (parte visiva), `frontend-design:frontend-design`, `impeccable`, `emil-design-eng`.

---

## Misure dirette (accessibilità, tastiera, movimento, testo grande) · V

Chromium con backend simulato, axe-core 4.9.1 (WCAG 2 A/AA, 2.1, 2.2 AA, best practice) su tutte le viste a 390 px chiaro; prove con tastiera e con le preferenze di movimento.

- **axe-core 390 px**: 0 violazioni "critical" tranne una sola regola, ma presente in **tutte** le viste: `meta-viewport` (zoom disabilitato) = conferma A-01. Altre: **serious** `link-in-text-block` (link "Scegli gli appelli" in Turno distinguibile solo dal colore); **serious** `aria-prohibited-attr` (`<span aria-label="lunedì: studiato">` nel Profilo: `aria-label` su elemento senza ruolo); **moderate** `region` (l'intestazione mobile con marchio e saldo sta fuori da ogni landmark); **moderate** `skip-link` (primo link con `#…` senza destinazione, probabile falso positivo del link "‹ Ospedale"). Nessuna violazione di contrasto, nome mancante o etichetta.
- **Bersagli di tocco < 44 px a 390 px**: nessuno (misura sui controlli visibili, esclusi i link in linea).
- **Tab in un foglio aperto** (check-in e Invita): **34–35 Tab su 40 finiscono sulla pagina dietro il foglio** (conferma A-02). Esc chiude correttamente il foglio.
- **Movimento ridotto**: animazioni CSS infinite in Focus **6 → 0**, animazioni attive in Ospedale **2 → 0**. Il rispetto della preferenza è verificato (punto di forza).
- **Testo al 200% (font-size radice) a 390 px**: **scorrimento orizzontale** di 342 px in Turno, 238 px in Esami, 24 px in Ospedale; nessun overflow in Profilo e Focus. In Turno il testo della prossima attività esce dal contenitore. **P2 V** (emulazione; equivale a un telefono con testo molto grande): mancano `min-w-0`/`minmax(0,…)` in alcune griglie flessibili.
- **Ordine di tabulazione** (45 Tab per vista): nessun elemento senza indicatore di fuoco; elementi senza nome nei campi (input) sono coperti dal nome associato (axe non segnala nulla).

- **Q-01 P2 V · Scorrimento orizzontale a larghezze piccole** (misurato con `scrollWidth - innerWidth`, 8 viste): **Turno** sborda di **8 px a 375 px** (iPhone mini/SE) e **63 px a 320 px**; **Esami** 10 px e **Amici** 14 px a 320 px (intestazioni). Causa probabile: griglia `grid gap-4 tablet:grid-cols-[minmax(0,1.1fr)_…]` di Oggi senza colonna `minmax(0,1fr)` su mobile (stessa famiglia di difetti già corretti in Stanza/Focus). Ospedale, Piano, Profilo, Focus: nessun overflow a 375 e 320.
- **Q-02 P2 V** `aria-prohibited-attr` nel Profilo (`<span aria-label="lunedì: studiato">`). **Q-03 P2 V** `link-in-text-block` ("Scegli gli appelli" in Turno distinguibile solo dal colore). **Q-04 P3 V** intestazione mobile fuori dai landmark (`region`).
- **Dark mode** (390 px, Ospedale/Turno/Esami/Amici viste): coerente con il chiaro, nessun difetto nuovo; conferma D-05 (moneta "+10" grigia in Turno) e U-07 (icone ▶ ⇄ senza testo).

---

## Prestazioni (Fase 2, misure dirette) · V con limiti

Build di produzione servita in locale (`vite preview`, senza compressione: peso a rete reale più basso); Chromium senza GPU (scena 3D in software). Profilo mobile: 390×844, rete 4G veloce (1,6 Mbps, 150 ms), CPU rallentata 4×; desktop 1280×800 senza limiti. Solo il primo caricamento di ogni prova è "a freddo" (le pagine successive ereditano il service worker): valori citati solo per la prima pagina.

| Misura | Mobile (4G veloce, CPU ×4) | Desktop | Soglia "buono" |
|---|---|---|---|
| FCP Ospedale (primo caricamento) | 1,69 s | 0,47 s | ≤ 1,8 s |
| LCP Ospedale | **2,26 s** | 0,67 s | ≤ 2,5 s |
| CLS | **0,001** | 0 | ≤ 0,1 |
| FCP / LCP pagina di accesso | 1,66 s / 2,06 s | – | – |
| TBT | ~6 s | ~4 s | ≤ 0,2 s |

- **TBT non attendibile qui**: il tempo di blocco è dominato dal rendering software della scena 3D (nessuna GPU); su iPhone la scena usa la GPU. Da misurare su dispositivo (**I**).
- **Peso all'apertura** (build): `index` 570 KB (166 KB gzip) + `base` 151 KB (50 KB gzip) + CSS 70 KB (14 KB gzip) ≈ **230 KB gzip**; Three.js (`scena`) 706 KB (185 KB gzip) e 13 modelli 3D 392 KB (già compressi, meshopt) arrivano **dopo il primo disegno**; richieste Ospedale: 34. Pagine pesanti caricate a parte (Esami 11 KB gzip, Profilo 6 KB, Amici 6 KB).
- **P-01 P3 S** `src/data/mpe.json` (43 KB) e `piani.json` (25 KB) sono nel pacchetto principale: potrebbero caricarsi solo con Piano › Esami.
- **P-02 P3 V** Nessun layout shift misurabile (CLS ≈ 0), nessuna immagine non dimensionata (solo SVG e canvas). **Nessuna violazione di rendering trovata** a rete veloce; su rete lenta il 3D arriva comunque dopo il testo.
- Da M-09 e M-12 (batteria in Focus, ciclo 3D a 60 fps con persone/acqua): **I**, da misurare su Safari/iPhone.
- Non misurato (limite dichiarato): Lighthouse completo, Core Web Vitals reali da utenti (nessun RUM), tempi reali del backend Supabase.

## QA e stabilità

- **Test automatici**: 488/488 verdi (motore, notifiche, stanze, design system, moderazione).
- **Prove nel browser**: 15 serie di schermate (7 larghezze, chiaro e scuro, accesso, configurazione, Focus), **0 errori di pagina**, 1 vista fallita nel harness (`amico` a 375×667: "elemento fuori dallo schermo", legata a Q-01/altezza ridotta, non riprodotta come difetto separato). Flussi delle stanze (host e membro) senza errori.
- **Non verificabile da qui**: notifiche push reali, Realtime tra dispositivi (verificato dall'utente il 01/12: "In diretta"), Safari/iOS (zoom, Dynamic Type, `<input type=date>`, aria su VoiceOver).

---

# REGISTRO UNICO DEI PROBLEMI E ROADMAP (Fase 4–5)

Fonti: A = accessibilità/standard (codice) · M = movimento · C = contenuti e onboarding · U = percorsi/IA · D = design system · Q/P = misure dirette. Evidenza: **V** verificato · **S** suggerimento · **I** ipotesi. Complessità: **S** poche righe/un file · **M** più file o decisione di design · **L** riprogettazione. Metodo di verifica comune: screenshot prima/dopo a 375/390/768/1280, `axe-core` (stesse regole), prova con Tab, prova con movimento ridotto, 488 test, e dove indicato prova su iPhone reale. Nessuna voce è stata implementata.

## Gruppo A · Bloccanti e accessibilità critica (fare per primo)

| ID | Problema | Dove | Evidenza | Gr. | Soluzione / modifica tecnica | Verifica | Cmpl. |
|---|---|---|---|---|---|---|---|
| A-01 | Zoom bloccato nel viewport | `app/index.html:5` | axe `meta-viewport` *critical* in tutte le viste (V) | **P1** | togliere `maximum-scale=1, user-scalable=no` (i campi sono già a 16 px) | axe senza `meta-viewport`; pinch-zoom su iPhone | S |
| A-02 | Il Tab esce dai fogli aperti | `Foglio.jsx`, `focus/parti.jsx` (FoglioScuro, Conferma) | 34–35 Tab su 40 finiscono dietro il foglio (misurato) | **P1** | `inert` sul guscio dell'app mentre c'è un foglio (come già per Focus) o trappola del Tab nell'hook | prova Tab: 0 elementi fuori dal foglio; Esc invariato | S |
| Q-01 | Scorrimento orizzontale a 375 px (8 px) e 320 px (63 px) in Turno; 200% di testo: 342 px | `Oggi.jsx` (griglia senza `minmax(0,1fr)` su mobile); intestazioni di Esami e Amici a 320 px | `scrollWidth - innerWidth` misurato | **P2** | `grid-cols-[minmax(0,1fr)]` su mobile e `min-w-0` sui figli nowrap | overflow = 0 a 320/375 e testo 200% | S |
| C-03 | Fogli Home e Notifiche si aprono uno sopra l'altro (iOS Safari: due fogli con lo stesso messaggio) | `App.jsx` (`useEffect` indipendenti, 7 fogli automatici) | letto nel codice (V) | **P1** | un solo "sequenziatore" dei fogli automatici (uno alla volta, con distanza minima) | prova primo avvio con coda dei fogli | M |
| C-01/C-02/A-03 | Foglio notifiche obbligatorio, non chiudibile, a ogni apertura; "Continua" non persiste; promette "Esami" a chi non ha appelli | `Notifiche.jsx`, `App.jsx` | letto (V); skill `ux-notifications` raccomanda il contrario | **P1** (decisione di prodotto) | mantenere l'obbligo ma: aprirlo con almeno un appello scelto, "Non ora" salvato 3–7 giorni, voce nel Profilo, primo rigo breve | prova primo avvio e con permesso negato | M |
| U-11 | Nessun indicatore offline né di sessione scaduta | `sincronia.js`, `supabase.js` | grep: nessun testo "offline" (V) | **P1** | riga di stato discreta ("Offline: i dati si sincronizzeranno") e invito a riaccedere senza perdere dati | prova senza rete | M |
| A-04 | "Segna fatta": etichetta accessibile ≠ testo visibile + stato annunciato due volte | `Oggi.jsx:133` | letto (V), WCAG 2.5.3 | P2 | `aria-label` fisso `Segna fatta: {esame}` + solo `aria-pressed` | axe + VoiceOver | S |
| A-05 | `<button role="listitem">` | `Andamento.jsx:49,89` | letto (V) | P2 | togliere i ruoli o `<ul><li><button>` | axe | S |
| Q-02/Q-03/Q-04 | `aria-label` su span, link solo colore, landmark | Profilo, Turno, intestazione mobile | axe (V) | P2/P3 | ruolo `img` o `title`; sottolineatura del link; `<header>` landmark | axe a 0 | S |

## Gruppo B · Usabilità, onboarding, terminologia

| ID | Problema | Evidenza | Gr. | Soluzione | Cmpl. |
|---|---|---|---|---|---|
| U-01 | Dopo la configurazione si atterra su Turno, poi sempre su Ospedale | `App.jsx:630` vs `vistaDa` (V) | P1 | un solo punto d'arrivo (consigliato Ospedale con invito "Scegli un appello" se mancano) | S |
| C-04/U-02 | Nuovo utente senza appelli: Ospedale dice solo "niente studio in programma"; "scegli un appello" in fondo a Turno e 8 pulsanti uguali in Esami | `Ospedale.jsx`, `Oggi.jsx`, schermate (V) | P1 | in Ospedale e Turno: "Il turno parte quando scegli la data di un appello" + pulsante; in Esami un solo invito in cima | M |
| U-03 | Esami apre con corona e interruttore amici sopra gli esami | schermata (V) | P2 | elenco esami per primo; corona e amici sotto o in scheda a parte | S |
| U-04 | Notifiche non controllabili dal Profilo | grep (V) | P1 | sezione "Notifiche" in Profilo › App e account (stato + come spegnerle) | S |
| U-05 | "Ho già studiato N ore" a 4 tocchi (decisiva per la correttezza del piano) | `Esami.jsx` (V) | P2 | proporlo dopo la scelta dell'appello ("Hai già studiato per questo esame?") | M |
| U-06 | Ore di oggi modificabili in 4 posti; "Così così" non dice che è energia | schermate (V) | P2 | etichetta "Energia: così così" e un solo ingresso con inizio, ore e pause | M |
| U-07/U-08 | Icone ▶ ⇄ senza testo; stessa azione con 3 nomi | schermate (V) | P2/P3 | etichetta visibile ("Avvia", "Cambia materia") e un solo verbo ("Inizia sessione") | S |
| U-09/C-05 | "Turno" in tre sensi, h1 "Buongiorno", link "Tutta la giornata" | codice e schermate (V) | P2 | "turno" = giornata di studio; titolo visibile coerente con la barra; "Inizia il turno" → "Salva e vedi il piano di oggi" | S |
| U-12/U-14/U-10 | Esito appello difficile da trovare; rientro senza spiegazione; (I) gioco spento senza Amici | S/I | P2/P3 | invito "Com'è andato l'appello?" in home; riga "ho spostato X ore" dopo inattività; verifica a gioco spento | M |
| A-06/A-07/A-08/A-09/A-11 | tab/radio senza frecce; focus non portato su `<main>`; `Campo` senza `aria-describedby`/`aria-invalid`; `autoFocus` su data (iOS apre il selettore); password senza "mostra" | letto (V, A-09 I su iPhone) | P2 | roving tabindex; `focus()` su main al cambio pagina + link "Salta al contenuto"; collegare aiuto/errore; togliere `autoFocus`; pulsante mostra/nascondi | S ciascuno |
| C-06…C-17 | Testi: buongiorno vago, esito ripetuto 6 volte, "bocca al lupo… il lavoro l'hai fatto" a un esame in ritardo, notifiche amici lunghe (tu/voi), conferma email senza "non è arrivata?", errori senza via d'uscita (`notifiche.js` può mostrare `e.message` in inglese), frase di 45 parole sui semestri, commento "tre passi" | letto (V) | P2/P3 | blocco unico di riscrittura (testi proposti dall'agente nel §Contenuti); richiami esito 1/7/30 giorni con testo variabile | S (blocco) |

## Gruppo C · Design system

| ID | Problema | Evidenza | Gr. | Soluzione | Cmpl. |
|---|---|---|---|---|---|
| D-05 | "+10" grigio in Turno vs oro in Ospedale; "Questa settimana" pallido come disabilitato | schermate (V) | P2 | "+10" a colori, grigio solo a sessione fatta; etichetta corrente in `--testo-2` peso 600 | S |
| D-06 | Link di testo e pillole < 44 px (stima) | schermate (S; misura automatica: 0 a 390 px) | P2 | area di tocco `before:-inset-y-3` senza cambiare il look | S |
| D-07 | Troppo testo informativo a 11–12 px in grigio-verde | conteggio classi + schermate (S) | P3 | pavimento 12 px; dati chiave in `--testo` peso 600 | M |
| D-08/D-09/D-10 | Raggi fuori token (28/22/24/20…); checkbox e interruttore per lo stesso on/off; altezze pulsanti 48/44/40/46 | codice e schermate (V) | P3 | 4 token di raggio; solo interruttore; tre altezze (48/44/36 con area estesa) | M |
| D-11…D-22 | Riga in anteprima di Costruisci poco evidente; etichetta "Pausa" in Focus 28 px più in basso; "luca.b" ripetuto tre volte; filtri Amici alti ~190 px; "Il tuo percorso" senza intestazione delle altre; blocchi brevi del Piano illeggibili; accesso con ~110 px vuoti; avatar sovrapposti con puntini da 8 px; lime del check-in fuori palette; 3D tagliato ai lati (I) | schermate (V/I) | P3 | rifiniture singole (vedi agente UI) | S ciascuna |

## Gruppo D · Responsive (tablet e desktop: il punto debole)

| ID | Problema | Evidenza | Gr. | Soluzione | Cmpl. |
|---|---|---|---|---|---|
| D-03 | Ospedale a 768–1024 px: colonna unica a tutta larghezza (banner 976×400, righe di 120+ caratteri, "Inizia la sessione" largo 910 px) | screenshot 1024 (V) | **P2** | due colonne già da ~900 px o contenitore max 720 px | M |
| D-01 | Turno a 1280: colonna destra vuota per ~1.200 px, "Oggi cambia qualcosa?" lontano | screenshot 1280 (V) | P2 | colonna destra sticky o spostare lì "Oggi cambia qualcosa?" | M |
| D-02/D-04 | Esami a 768/1280 con buchi tra schede; Profilo a 1280 con riga etichetta/controllo di ~600 px | screenshot (V) | P2 | righe di griglia allineate o colonna max 720 px; `max-w-[640px]` per i moduli | S |
| Q-01 | (vedi Gruppo A) overflow a 320/375 | misura | P2 | – | S |

## Gruppo E · Movimento e microinterazioni (solo funzionali)

| ID | Problema | Evidenza | Gr. | Soluzione | Cmpl. |
|---|---|---|---|---|---|
| M-01 | Cambio scheda in sequenza (~0,55 s, `mode="wait"`) | `App.jsx:477` (V) | **P1** | uscita istantanea o `popLayout`; entrata solo opacità 0,16 s; scorrimento solo per Amici | S |
| M-02 | "Segna fatta" senza pressione né esito (azione più frequente e premiante) | `Oggi.jsx` (V) | **P1** | scala 0,97 in 140 ms, spunta disegnata, moneta che salta 6 px, "+10" che sale (solo colore con riduci movimento) | M |
| M-03/M-04/M-07/M-08 | Barra senza stato di pressione; chiusura del foglio lenta e senza trascinamento; attivazione notifiche senza "fatto"; barre che animano `width`/scattano | codice (V) | P2 | `:active` scala 0,94; uscita 0,22 s + `drag="y"` dall'intestazione; spunta 0,9 s; `scaleX` | M |
| M-05/M-06 | Acquisto in due momenti staccati (I); conferme assenti (esito, accetta/rifiuta) e tre toast diversi | codice (V/I) | P2 | un solo toast globale; uscita animata delle righe; corona che mostra la foglia nuova | M |
| M-10/M-11/M-13/M-14 | `saturate` in transizione, cascata di 0,7 s in Amici, contatore 1,1 s, transizione "apri Focus" (I) | codice | P3 | valori ridotti | S |

## Gruppo F · Prestazioni e batteria

| ID | Problema | Evidenza | Gr. | Soluzione | Cmpl. |
|---|---|---|---|---|---|
| M-09 | Focus: filtri SVG sfocati, orbite da 140/200 s e respiro sempre accesi (batteria) | codice (V), effetto su iPhone (I) | P2 | fermare in `visibilitychange`; togliere le orbite lente; sostituire il blur SVG con gradiente | M |
| M-12 | Scena 3D a 60 fps con persone/acqua in vista | codice (V), effetto (I) | P3 | 30 fps per l'ambiente; fermare con foglio aperto | M |
| P-01 | `mpe.json` + `piani.json` (68 KB) nel pacchetto principale | build (V) | P3 | caricare MPE con Piano › Esami | S |

## Punti di forza da NON toccare
Percorso quotidiano a 2 tocchi dall'Ospedale a Focus; il piano che spiega sé stesso ("Appello il 10 febbraio… Restano 149 h 30…"); rispetto di `prefers-reduced-motion` (animazioni infinite 6 → 0); form di accesso ben fatti; nessun segno "da template AI"; scena 3D come unico momento ricco; CLS ≈ 0 e LCP ≈ 2,3 s su mobile limitato; token e contrasti controllati dai test; dark mode coerente.

## Valutazioni sintetiche (baseline per la Fase 8)

| Area | Valutazione | Motivo principale |
|---|---|---|
| UX | **3,5 / 5** | uso quotidiano 5/5; primo avvio 2/5 e recupero da errori 2/5 |
| UI | **4 / 5** | nessun P0/P1; coerenza componenti 3,5; tablet/desktop 2,5 |
| Accessibilità | **3 / 5** | zoom bloccato (axe critical), Tab fuori dai fogli (34/40), 2 regole serious; punti forti: contrasto, focus visibile, riduci movimento |
| Mobile | **4 / 5** | 390–430 px ottimi; 375 px con 8 px di overflow in Turno; 320 px con 3 viste che sbordano |
| Tablet | **2,5 / 5** | Ospedale a colonna unica, righe lunghe, buchi in Esami |
| Desktop | **3,5 / 5** | corretto dal 30/11 per Ospedale e Amici; Turno con colonna vuota, Profilo con righe larghe |
| Prestazioni | **4 / 5** | LCP 2,26 s (4G, CPU ×4), CLS 0,001, 230 KB gzip all'apertura; batteria in Focus da misurare |
| Stabilità | **4,5 / 5** | 488 test, 0 errori di pagina in 15 serie |

## Strumenti effettivamente usati / mancanti
- **Usati davvero**: Graphify (installato, grafo 5.889 nodi; usato per la mappa e le query dei revisori, uso limitato perché l'architettura era già documentata), Playwright (locale, backend simulato), axe-core 4.9.1, CDP per le metriche, 5 subagenti (movimento, accessibilità/standard, contenuti, UX, UI) che hanno consultato `emil-design-eng`, `motion`, `web-design-guidelines`, `ux-accessibility`, `ux-forms`, `ux-error-handling`, `ux-notifications`, `ux-content`, `ux-help-onboarding`, `ux-review`, `ux-navigation`, `ux-information-architecture`, `ux-settings`, `ux-visual-design`, `ui-ux-pro-max`, `frontend-design`, `impeccable`, `unslop`, `ponytail`. Test automatici e documento centrale per la gestione del contesto.
- **Non usati / mancanti**: **uxaudit** (plugin installato, non caricabile in questa sessione e senza Node 24 nel PATH; non simulato), **chrome-devtools-mcp** (installato, non caricato: sostituito da CDP via Playwright), **Figma MCP** e **21st.dev MCP** (nessun file Figma né componente da sostituire: non necessari), **MotionScore** (Motion+, a pagamento: escluso). **Ponytail** è un modo di lavorare per scrivere codice: non pertinente a un audit in sola lettura. Il revisore UX non ha letto la rubrica di Impeccable.
- **Plan Mode / code review nativa**: non attivati (nessun codice da rivedere in questa fase).

---

## AVANZAMENTO DELLE CORREZIONI (Fase 7)

### Gruppo A — accessibilità critica e bloccanti (01/12/2026, verificato)

| Voce | Cosa è cambiato | Verifica |
|---|---|---|
| A-01 zoom | `maximum-scale=1, user-scalable=no` tolti dal viewport (`app/index.html`); il doppio tocco resta senza zoom grazie a `touch-action: manipulation` | axe: `meta-viewport` non c'è più |
| A-02 Tab nei fogli | `Foglio.jsx` tiene Tab dentro il foglio (a capo dei controlli, anche da fuori) | Tab×40 con foglio aperto: 0 uscite (prima 34–35 su 40) in check-in e invita |
| Q-01 overflow | regola di base `.grid` senza colonne = `minmax(0,1fr)` (`stile.css`, `@layer base`, le utility la scavalcano); Turno: riga azioni va a capo | overflow orizzontale a 320 e 375 px: 0 su tutte le 8 viste (prima Turno 63 px, Esami 10, Amici 14, Turno 8 a 375) |
| C-03 fogli in coda | la proposta "Aggiungi alla Home" aspetta notifiche e check-in (prima si apriva sopra le notifiche) | lettura del codice: tutti i fogli automatici ora hanno la stessa precedenza |
| U-11 offline | `componenti/StatoRete.jsx`: avviso "Sei senza rete…" che sparisce al ritorno | prova con `setOffline`: compare e sparisce |
| A-04, A-05, Q-02, Q-03, Q-04 | "Segna fatta: esame" (contiene il testo visibile), grafici `role="group"`, giorni della settimana `role="img"`, link "Scegli gli appelli" sottolineato, intestazione mobile `<header>` | axe su 19 viste: **0 violazioni** (prima 1 critica, 2 gravi, 2 moderate) |

Residuo noto: con il testo al 200% restano 94 px di scorrimento orizzontale nel Turno e 57 in Esami (prima 342 e 238); Ospedale e Profilo sono a 0 (Ospedale era 24). Da chiudere nel Gruppo D. La sessione scaduta resta senza avviso dedicato (richiede di toccare `supabase.js`/`sincronia.js`, da decidere).

### Gruppo B — usabilità, onboarding e testi (01/12/2026, parte fatta e verificata)

| Voce | Cosa è cambiato | Verifica |
|---|---|---|
| Foglio notifiche (C-01/C-02/A-03) | si apre solo con almeno un appello scelto; "Non ora" lo rimanda di 3 giorni la prima volta e 7 poi (`src/core/richiestaNotifiche.js`, `medlymate.notificheNonOra` solo sul dispositivo, tolta all'uscita); prima riga "Ti avviso solo per queste cose:"; un solo pulsante "Non ora" al posto di "Continua nel browser per ora" / "Ho capito, continua" | 4 test nuovi; prova nel browser: foglio aperto, "Non ora" → chiuso anche dopo ricarica |
| U-04 | sezione "Notifiche" in Profilo › App e account, con stato e pulsante Attiva | prova nel browser |
| C-06…C-09 (testi) | il giorno dell'esame non si dà per scontato che abbia studiato; buongiorno e ripasso parlano di "piano di oggi"; i richiami dell'esito (1, 7, 14, 30, 60, 90 giorni) cambiano testo e l'ultimo offre "non sono andato" | 2 test nuovi in `test/promemoria.test.js` |
| C-04/U-02 | nuovo utente senza appelli: in Ospedale la scheda del turno spiega che il piano parte dagli appelli e porta a "Scegli gli appelli" | lettura del codice e build |
| U-09/C-05 | pulsante del check-in "Salva e vedi il piano di oggi" / "Aggiorna il piano di oggi"; tolto "Turno finito" | test 494 verdi |
| A-07 | Salta al contenuto, e il fuoco passa al contenuto a ogni cambio di pagina | axe 0 violazioni |
| A-08, A-09 | suggerimenti dei campi collegati con `aria-describedby`; tolto `autoFocus` dal campo data di Esami | axe 0 violazioni |

Da fare nel gruppo B: A-06 (frecce tra le schede), A-11 (mostra/nascondi password), U-05, U-06, U-07/U-08, U-12, U-14, testi C-10…C-17. Le notifiche degli amici (C-12) sono scritte nella funzione `avvisa-amici` di Supabase: cambiarle vuol dire ridistribuire la funzione, quindi serve la tua autorizzazione.

## Stato del gruppo D (responsive), verificato con dati caricati

- **D-01 Turno a 1280**: risolto. Il percorso di oggi resta sempre nella colonna destra, con un messaggio quando non c'è studio (commit `650cfd8`).
- **D-02 Esami a 1280**: risolto. Sul computer «Appelli degli amici» va sotto «In preparazione», così le colonne finiscono quasi alla stessa altezza. Sotto 1180 px resta a destra (commit con la sigla D-02 nel messaggio).
- **D-03 e D-04**: già risolti nel codice (Ospedale a due colonne da 768 px; Profilo a due colonne a 1280 px).
- **Q-01 overflow a 320/375 px**: nessuna schermata scrolla orizzontalmente. Nel Profilo le schede di sezione scorrono dentro la propria barra (`overflow-x-auto`), come previsto.

## Stato del gruppo C, voci D-11 e D-22

- **D-11 Costruisci**: risolto. La riga in anteprima ha un fondo tenue, il contorno e una pillola piena con «In anteprima».
- **D-22 lime del check-in**: risolto. «Così così» passa da `#C3CC4B` (1,7:1 sul bianco) a `#7F8A0E` (3,8:1), sopra la soglia di 3:1 per gli elementi grafici.

## Stato del gruppo C, voci D-12 e D-13

- **D-12 scena 3D tagliata**: risolto con un margine del 30% sulla distanza della camera (`inquadra` in `ospedale3d/scena.js`). Il piano circolare sotto l'ospedale ora sta intero a 390 px; a 1280 px l'inquadratura è più larga, quindi non taglia più.
- **D-13 etichetta "Pausa" in Focus**: risolto. Ogni tasto di `TastoTondo` (`schermate/focus/parti.jsx`) sta ora in uno slot alto 84 px, così i tasti piccoli e quello grande hanno lo stesso centro e le etichette cadono alla stessa altezza. Non ho misurato la schermata di Focus con una sessione attiva: la correzione è strutturale e va confermata a vista su un dispositivo.

## Stato del gruppo C, voci D-14 e D-16

- **D-14 tre nomi per la stessa azione**: risolto. Il pulsante che invita un amico nella propria stanza si chiama ora «Invita a studiare» (`schermate/Amici.jsx`, come già dice la sua etichetta accessibile). «Apri una stanza» e «Studia con gli amici» restano per la creazione della stanza e per la sua sezione.
- **D-14 «luca.b» ripetuto**: non cambiato. Il riepilogo «chi studia» è il bersaglio del collegamento `#chi-studia` in Amici, quindi resta; lo stato di ogni amico compare anche nella sua riga.
- **D-16 filtri di Amici alti circa 190 px**: non confermato con i dati di prova. Il gruppo dei due filtri della Classifica misura 104 px (etichetta più controllo) e sta già affiancato da telefono in su. La Classifica non compare senza un profilo di gioco, che il seme non crea, quindi il blocco intero non è stato misurato.

## Stato del gruppo C, voci D-17 e D-18

- **D-17 "Il tuo percorso" senza l'intestazione delle altre sezioni**: risolto. `Percorso.jsx` ha ora il riquadro con l'icona (`spunta`) e il titolo accanto, come i gruppi del Profilo. Il componente compare anche in Oggi e in Ospedale, dove il titolo è lo stesso.
- **D-18 blocchi brevi illeggibili e legenda a capo**: in parte risolto. I segmenti della barra settimanale (`MiniBarra` in `Settimana.jsx`) non sono più arrotondati uno per uno: così i tratti corti restano rettangoli e non diventano pallini. La legenda non va più a capo dentro ogni voce. Con il seme di prova non ci sono sessioni di studio, quindi il caso dei blocchi brevi non è stato visto a schermo: va controllato con dati reali.

## Stato del gruppo C, voci D-20 e D-21

- **D-20 Accesso, vuoti e link bassi**: in parte risolto. I tre link secondari sotto il form (Crea un account, Accedi, Password dimenticata) sono ora alti 44 px invece di 48, e il blocco ha meno spazio sopra. Misurato a 390 e 1280 px: la pagina non ha più il vuoto di prima. Il vuoto in fondo resta perché la pagina è centrata verticalmente; non è stato eliminato.
- **D-21 avatar sovrapposti in Focus**: non riprodotto nel codice attuale. La striscia dei membri della stanza (`schermate/focus/Stanza.jsx`) usa `gap-2` senza sovrapposizioni, e il puntino di presenza misura 12 px (`h-3`), non 8. Nessuna modifica. Per chiuderlo serve una stanza con quattro o più membri, vista su un dispositivo.

## Stato del gruppo C, voce D-07

- **D-07 testo informativo grigio**: parziale. Il pavimento di 12 px è già applicato (`t-etichetta`, classi `text-[0.75rem]`). Nella schermata Esami i dati chiave (CFU dei gruppi, CFU degli esami senza data, conteggi "su N superati" e "su N" del libretto) passano a `text-testo` con peso 600; il testo di contorno resta `text-testo-3`. Le altre schermate (Oggi, Ospedale, Amici, Profilo, Focus) hanno ancora i valori `text-testo-3` e vanno riviste una per una.

## D-07 esteso a Oggi e Ospedale

- **Oggi**: «Avanzamento di oggi» con la percentuale, «N in più» e «N di N materie» passano a `text-testo` con peso 600. Le tre cifre in cima (minuti, materie, livello) erano già in grassetto e restano.
- **Ospedale**: la percentuale dei reparti «X su Y» passa a `text-testo`; «N punti al N+1», «N di N costruttori al lavoro» e «N sessioni insieme» passano a `text-testo-2` con peso 600.
- Restano `text-testo-3` le righe di orario e di dettaglio (Oggi, righe del turno) e i testi di spiegazione. Focus, Amici e Profilo non sono ancora stati rivisti.

## D-07 esteso a Focus, Amici e Profilo

- **Amici**: «livello N» di ogni amico e l'ospedale di un amico (reparti, livello) passano a `text-testo-2` con peso 600.
- **Profilo, Percorso**: «N punti» e «N punti al livello successivo» passano a `text-testo-2` con peso 600; «N di N traguardi» a `text-testo` con peso 600. Le cifre dei progressi (ore, giorni, media Focus) erano già in grassetto.
- **Focus**: il totale di studio sotto «di studio su N pianificate» (Casa) e «di studio registrato» passano a `text-focus-testo` con peso 600; l'etichetta del quadrante in Attiva segue lo stesso schema. Gli orari delle sessioni e le righe per attività restano `text-focus-testo-2`.
- Le cifre sono state controllate a 390 px su Profilo, Amici e Focus: nessun errore JS. Il confronto di peso va confermato a vista su dispositivo.

## Stato del gruppo E (movimento)

- **M-01 cambio di scheda**: già risolto nel codice attuale. Uscita 0,06 s ed entrata 0,16 s (`pagina` in `movimento.js`), circa 0,22 s in tutto, non 0,55 s. Resta `mode="wait"`, che a questa durata è accettabile.
- **M-02 "Segna fatta"**: aggiunto il "+10" che sale 18 px e svanisce in 0,9 s, ad ogni "Segna fatta" (`RigaMateria` in `Oggi.jsx`). Con riduci movimento sale di 0 px e svanisce in 0,5 s. Restano da fare la moneta che salta e la spunta che si disegna.
- **M-03 barra di navigazione**: già risolto. I link hanno `whileTap` a 0,94 e lo stato `:active` globale.
- **M-04 foglio**: aggiunto il trascinamento verso il basso dall'intestazione (`Foglio.jsx`): chiude oltre 100 px o con velocità sopra 500 px/s. Provato nel browser: il foglio «Costruisci» si chiude e si riapre. Il contenuto continua a scorrere. Il foglio duplicato in `focus/parti.jsx` non è stato toccato.
- **M-07 notifiche**: il foglio «Attiva le notifiche» ora resta aperto con «Notifiche attive su questo dispositivo» per 1,1 s, poi si chiude (`Notifiche.jsx`).
- **M-08 barre**: già risolto. Nessun `animate={{ width }}`; le barre usano una transizione CSS.
- **M-10 saturate**: tolto il filtro `saturate` dalla transizione della luce in pausa (`stile.css`).
- **M-13 contatore del saldo**: da 1,1 s a 0,65 s (`Moneta.jsx`).
- **Ancora aperti**: M-05 e M-06 (un solo toast globale, acquisto in un momento solo), M-09 e M-12 (filtri SVG, orbite e fps in Focus e nella scena 3D: vanno misurati su iPhone), M-11 (cascata di 0,7 s in Amici), M-14 (transizione "apri Focus", da misurare su dispositivo).

## Stato di M-05 e M-06 (un solo canale di esito)

- **M-05 acquisto in due momenti**: il foglio di Costruisci ora si chiude subito e il messaggio «X costruito» compare nello stesso momento in cui il pezzo comincia a scendere sull'ospedale (420 ms dopo), non prima (`Ospedale.jsx`, `compra`).
- **M-06 messaggi di esito**: un solo canale, `componenti/Avviso.jsx` (`AvvisoProvider` in `main.jsx`, `useAvviso()`). Dura 3 s, si sostituisce se ne arriva un altro, in basso sopra la barra, con `role="status"` (errore `role="alert"`). Passano da lì: esito di Ospedale (acquisto, nome, sinergie), Esami (appello aggiunto, esame superato, ore già studiate) e Amici (amicizia accettata, richiesta rifiutata, errore). Tolti il toast locale di Esami e il messaggio separato di Ospedale.
- **Verifica**: `npm test` 953 verdi, build riuscito. Nel browser non verificato: il profilo di prova ha 0 MedlyPoints, quindi non si può comprare un reparto; il messaggio va provato su dispositivo.
- **Lasciato com'è**: l'errore sotto il campo del nome e l'esito dentro i fogli restano vicino al controllo, come da regola «errore vicino al campo».

## Stato del gruppo E, voci M-09, M-11, M-12 e D-18 (legenda)
- **M-09 Focus**: i due filtri SVG sfocati del quadrante (`Quadrante.jsx`) sono sostituiti da cerchi concentrici, senza `feGaussianBlur`. Le orbite lente non esistevano più nel codice (tolte con la Fase C). Il respiro (`focus-respiro`) si ferma già con la pagina nascosta (`data-nascosta` in `main.jsx`). Da misurare su iPhone: **I**.
- **M-11 Amici**: cascata delle righe ridotta a 0,3 s per riga, con al massimo 5 passi da 0,03 s (era 0,36 s e 8 passi da 0,045 s). Verificato: build.
- **M-12 scena 3D**: il ciclo di disegno si ferma mentre un foglio copre la pagina (`fogliAperti` e `ascoltaFogli` in `componenti/bloccoScorrimento.js`, usati in `ospedale3d/scena.js`) e riparte alla chiusura. Le anteprime dentro i fogli (`vicino`) restano vive. Verificato nel browser: foglio «Costruisci» aperto e chiuso senza errori, canvas presente. Il limite a 30 fps per la scena pesante era già in `saltaFotogramma`.
- **D-18 legenda**: la modifica di D-18 aveva lasciato la legenda con pillole alte 12 px, mentre la barra è alta 14 px e i segmenti non sono più arrotondati uno per uno. Ora la legenda usa `h-3.5`, la stessa altezza della barra; confronto visivo in una barra di prova nel browser.
- **Ancora aperti nel gruppo E**: M-14 (transizione «apri Focus») e il resto di M-02 (moneta che salta e spunta che si disegna).

## Chiusura dei punti rimasti (23/12/2026): stato onesto
- **A-12 fatto**: i due avvisi non urgenti passano da `role="alert"` a `role="status"`: il banner di Stanze (invito, «X è entrato») e la proposta di pausa in Focus (`Attiva.jsx`). Gli errori restano `alert`. Build verificato.
- **Non chiusi da qui, con motivo**:
  - *Da misurare su iPhone/iPad (I)*: M-09 e M-12 (batteria e fps), M-14 («apri Focus»), U-10, A-09 (selettore data su iOS), D-16, D-21, trascinamento del foglio.
  - *Serve una tua decisione di prodotto*: A-03 e C-01 (il foglio notifiche obbligatorio: chiederlo dopo il primo appello, o con «Più tardi»), C-02 (rinvio salvato 7 giorni), U-03 (ordine di Esami), U-05 (domanda «hai già studiato?»).
  - *Richiede il tuo permesso per Supabase*: C-09 e C-12 (testi delle notifiche amici) stanno nella funzione `avvisa-amici`: va ridistribuita, e non lo faccio senza un tuo sì.
  - *Bloccato nel codice*: U-14 (riga «ho spostato X ore» dopo inattività): la funzione di avvio in ritardo non esiste su questo ramo, va costruita con test prima.
  - *Ancora da fare, codice*: A-06 (frecce e roving tabindex su 11 controlli, da fare con un helper unico), M-02 (moneta che salta e spunta che si disegna), D-05, D-06, D-08, D-10, C-14 (testo di «Ho capito» in `AvvisoTappa.jsx`).
  - *Pubblicazione su main*: solo con il tuo «Pubblica».

## A-06 e M-02 (23/12/2026)
- **A-06 fatto**: tab di Piano, Amici, Novità, Profilo, Configurazione, Esami, Focus (Riepilogo) e radio di moduli, ProfiloGioco, Check-in hanno roving tabindex: una sola voce raggiungibile con Tab per gruppo, le altre con frecce (gestore unico in `componenti/tastiera.js`). Se nel gruppo nessuna voce è scelta, la prima resta raggiungibile. Verificato nel browser sul profilo: ogni gruppo ha 1 voce con `tabIndex 0`, nessun errore in console.
- **M-02 fatto nel codice, da vedere**: la spunta di «Segna fatta» si disegna con `pathLength` (`schermate/Oggi.jsx`), la moneta fa un salto di 6 px. Con riduci movimento non si muove. Il profilo di prova non ha studio oggi, quindi non l'ho visto animarsi nel browser: da verificare su iPhone.

## Chiusura successiva (23/12/2026)
- **C-02 già chiuso nel codice**: «Non ora» nel foglio notifiche (`componenti/Notifiche.jsx`, `App.jsx` `rimandaNotifiche`) rimanda di 3 giorni la prima volta e di 7 le volte dopo, ricordato sul dispositivo.
- **D-05 già chiuso nel codice**: il «+10» di «Segna fatta» in Oggi è sempre in oro (`text-moneta-testo`), anche prima di spuntare.
- **Restano aperti, con motivo**: A-03, C-01, U-03, U-05 (decisioni di prodotto); C-09, C-12 (serve il tuo permesso per ridistribuire `avvisa-amici`); U-14 (da costruire con test prima); tutti i punti marcati I (verifica su iPhone/iPad); pubblicazione su `main` (solo con il tuo «Pubblica»).

## Decisioni sui punti aperti (23/12/2026), coerenti con quanto deciso prima
- **A-03 (foglio notifiche obbligatorio, non chiudibile)**: **resta**. È una tua scelta del 30/11 (CLAUDE.md: il foglio compare a ogni apertura finché le notifiche non sono attive, si esce attivandole). Il «Non ora» per 3 e 7 giorni (C-02) è già la via d'uscita.
- **C-01 (promessa «Gli esami» a chi non ha appelli)**: **chiuso**. Il foglio riceve `conAppelli` da `App.jsx`; senza un appello scelto la riga dice «appena scegli un appello…», non promette ciò che ancora non c'è.
- **U-03 (corona e amici sopra gli esami)**: **resta**. La corona d'alloro in cima a Esami è una tua scelta (CLAUDE.md, «Esami in alto ha la corona»).
- **U-05 («ho già studiato N ore» a 4 tocchi)**: **resta com'è**. Le ore già studiate a mano per esame sono una tua funzione (#18); la domanda dopo la scelta dell'appello la lasciamo in attesa di un tuo sì, perché aggiunge un passo al primo ingresso.
- **U-14 (riga «ho spostato X ore» dopo inattività)**: **decisione: va costruita**, come da tua Fase 1c (CLAUDE.md: «le sessioni non iniziate slittano se entrano»), con test prima. Il motore non è su questo ramo: resta aperto come lavoro da fare, non chiuso.
- **C-09 e C-12 (testi delle notifiche amici)**: **restano aperti**. Cambiano una funzione Supabase già distribuita: la ridistribuzione richiede un tuo sì esplicito.
- **C-14 («Ho capito» nei richiami di Focus)**: **resta**. È un avviso, non una scelta: «Ho capito» è la risposta giusta.
- **D-06 (bersagli sotto 44 px)** e **D-10 (altezze dei pulsanti)**: **decisione: 44 px minimo** (regola del progetto sui bersagli). Da applicare in un giro dedicato, non in questo.
- **D-08 (raggi fuori dai token)**: **decisione: quattro token** (scheda, riga, campo, foglio), come da proposta di audit; da applicare in un giro dedicato.
- **P-01 (MPE e piani nel pacchetto principale)**: **resta**. I dati sono già sotto i 70 KB; decisione: caricarli solo in Piano › Esami quando si supera la soglia di peso.
- **Punti marcati I** (iPhone/iPad) e **pubblicazione su main**: restano come da te, con «Pubblica» per la pubblicazione.

## Applicazione delle decisioni (23/12/2026)
- **U-14 (costruito)**: lo studente sceglie una materia diversa dal suggerimento (foglio «Cambia materia»). Ora ogni voce dice cosa cambia oggi: «Oggi al posto di X» se la materia di partenza non ha più ore oggi, «Oggi in più» se ne resta una parte, poi il rischio sugli esami. Logica in `src/core/effettoScelta.js` (4 test in `test/effettoScelta.test.js`, scritti prima). Il piano non si ricalcola da solo: cambia solo per una scelta dello studente.
- **C-09 e C-12 (applicati)**: funzione `avvisa-amici` ridistribuita su Supabase (versione 9, `verify_jwt` attivo, stesso nome). Testi in «tu»: invito a stanza, «sta studiando» con la regola vera (10% dei punti della sessione, almeno 25 minuti sovrapposti), amicizia. Nota: in questo rapporto C-12 è la frase sui semestri (già accorciata); le notifiche amici erano C-09. Le ho cambiate entrambe come da tua risposta.
- **D-08 (applicato)**: i quattro token restano per schede, righe, campi e fogli. Resta il valore a pixel dei dettagli minuscoli (quadrati di spunta, legenda, celle del calendario da 2 a 8 px): a 10 px diventerebbero quasi tondi. Icona di Installa su `rounded-campo`.
- **D-10 (applicato)**: pulsanti principali 48 px, secondari e di testo 44 px (`componenti/base.jsx`). La versione a 36 px resta per le righe dense, da applicare dove serve.
- **D-06 (in parte)**: i pulsanti di testo ora sono alti 44 px. Restano i link di testo in linea («Togli», «Cambia», «Tutta la giornata») che non sono pulsanti: l'area di tocco va estesa con un elemento invisibile, e va misurata su telefono.
