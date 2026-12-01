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
