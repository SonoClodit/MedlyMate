# Design system "Libretto"

Approvato dall'utente il 24/11/2026. Tavola con schermate di esempio: https://claude.ai/artifact/6D3WdmKZUCPzyoeBqyMk5J
Contratto della direzione (per chi costruisce): `.impeccable/surfaces/index-html.md`.

## Idea

Ogni esame è una riga del libretto universitario che si riempie mentre lo studente studia; quando le ore bastano arriva il sigillo. Del libretto si prende il ritmo a colonne e il momento del timbro, non il costume: niente carta, niente bolli finti, niente estetica burocratica.

## File

- `tokens.css`: colori nei due temi (chiaro, scuro, automatico con `data-theme` su `<html>`), caratteri, scala, spazi, raggi, tocco, movimento. Unica fonte dei valori.
- `tailwind.css`: tema di Tailwind v4 che punta ai token (`bg-superficie`, `text-azione`, `rounded-scheda`, `font-display`…). Niente classi `dark:`: il tema cambia dai token.
- `movimento.js`: durate, curve, molle e varianti per `motion/react` (pressione, schermata, sigillo, luce di Focus).
- `test/sistema.test.js`: controlla i contrasti a ogni `npm test`. Se cambi un colore e il test fallisce, il colore non va bene.

## Regole

**Colore.** Verde solo per azione, progresso e studio fatto; il resto è neutro. Nel chiaro il testo verde è `--azione` (#0A7045) e la grafica `--grafica` (#139760): Emerald #18A66B sul Warm White fa 2,94:1 e non basta. Nel scuro testo e pulsanti in Mint, grafica in Emerald. Recupero terracotta, lezioni blu ardesia, impegni grigio-verde. Mai solo il colore per uno stato: sempre anche una parola o un numero.

**Caratteri.** Bricolage Grotesque (`--carattere-titoli`) per titoli, nomi di materia in evidenza e numeri grandi; Manrope (`--carattere-testo`) per tutto il resto, come nel logo. Numeri sempre tabulari (`font-variant-numeric: tabular-nums`). Caricamento da Google Fonts: `Bricolage+Grotesque:opsz,wght@12..96,300..800` e `Manrope:wght@400..800`.

**Superfici.** Fondo → scheda piena (raggio 22, `--ombra`) → elementi flottanti in vetro → fogli e modali. Il vetro (`--vetro` con sfocatura 18 px) solo sopra contenuto che scorre: navigazione in basso e pillola di Focus attivo. Gradienti solo in Focus, nello splash e nelle animazioni.

**Tocco.** Bersagli ≥ 44 px, pulsante principale 48 px, comando centrale di Focus 76 px. Icone lineari tratto 1,5. Niente emoji.

**Breakpoint.** Telefono < 744 px (navigazione in basso) · iPad 744–1179 (schede affiancate, Planner con pannello dettagli) · desktop ≥ 1180 (barra laterale fissa). Gutter 16 / 24 / 32 px.

**Movimento.** Curva di uscita rapida per tutto ciò che entra, molle per gesti. Pressione 120 ms, comparse 220, cambio schermata 280, anello e barre 600, sigillo 700, entrata in Focus 450. Solo `transform` e `opacity`. Niente animazione su azioni ripetute di continuo. Con "riduci movimento": dissolvenze brevi, anello e sigillo fermi.

## Componenti (PRD §4.4)

| Componente | Regola |
|---|---|
| Scheda | Piena, raggio 22. Varianti: normale, in evidenza (Prossima attività), recupero. |
| Anello di progresso | Fatto su pianificato del giorno; valore al centro in Bricolage tabulare. Si anima solo quando il dato cambia. |
| Barra in tre parti | Fatto pieno (`--grafica`), pianificato tratteggiato, mancante su `--traccia`. Ore scritte sotto. Stessa somma del motore: fatto + pianificato + mancante = fabbisogno. |
| Riga del libretto | Esame (nome, appello, tipo), CFU, giorni all'appello, barra in tre parti, ore. Sigillo quando il fabbisogno è coperto. |
| Sigillo | Monogramma MM del kit in un doppio cerchio, ruotato −12°, colore `--sigillo`. Unico premio visivo: niente coriandoli o badge. |
| Timeline del giorno | Segmenti per studio fatto, da fare, lezioni, impegni, con ore sotto e legenda. Su iPad verticale con dettagli. |
| Pulsanti | Principale pieno a pillola (`--azione`), secondario con bordo, testo. Pressione a 0,97. |
| Chip e badge | Chip per filtri e scelte; badge di stato (A rischio, Coperto, In corso) sempre con parola. |
| Foglio dal basso | Telefono: modifiche rapide. iPad e desktop: pannello laterale. |
| Modale di conferma | Modifiche importanti al piano (PRD §8.5): prima e dopo, Conferma e Annulla. |
| Toast | Sopra la navigazione, 4 s, con Annulla se l'azione si può disfare. |
| Scheletri e stati vuoti | Scheletri con la forma vera delle schede; stati vuoti che dicono cosa comparirà e come iniziare. |
| Pillola Focus attivo | In vetro sopra la navigazione su ogni schermata, con materia e timer. |
| "Perché?" | Accanto a ogni suggerimento: apre i dati usati per calcolarlo (PRD §8.6). |
| Grafici | Barre arrotondate, piano e reale affiancati, griglia leggera, valore finale evidenziato. |
| Focus | Fondo Charcoal con luce Emerald dall'alto, timer Bricolage 64 peso 300, anello sottile Mint, tre comandi (Cambia, Pausa/Riprendi, Termina). Uguale nei due temi. |

## Stato

- Token, tema Tailwind, movimento e test: fatti.
- Da fare con il progetto React: caricare i caratteri, componenti base, poi Oggi e Focus. `DESIGN.md` si scrive alla fine, dal sistema costruito.
- L'app attuale (senza build) usa ancora `design/tokens.css`; si sostituisce con la riscrittura.
