# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + Tailwind, animazioni con Motion per React (`motion/react`). La logica pura di `src/core/` (piano, carico, orari, sincronia) e i suoi test restano e vengono importati dall'interfaccia. App web installabile (PWA) pubblicata su Vercel (piano gratuito), dati su Supabase (piano gratuito). Decisione del PRD, "Note di adozione" 5.

## Users

Studenti di Medicina e Odontoiatria dell'Università di Trieste (UniTS). Usano soprattutto iPhone e iPad dal browser o dall'app installata; il desktop è aggiunto ma secondario. Hanno molti esami con CFU e appelli diversi, lezioni e tirocini fissi, programmi lunghi, e faticano a stimare quanto tempo serve davvero per preparare un esame.

## Product Purpose

MedlyMate organizza lo studio: calcola quante ore servono per ogni esame, le distribuisce nei giorni liberi intorno a lezioni e impegni, accompagna la sessione di studio (Focus) e registra il lavoro fatto davvero, ricalcolando il piano ogni giorno. Successo: lo studente apre l'app, capisce subito cosa fare, studia, e arriva all'esame con una preparazione misurabile. Flusso: Plan → Focus → Track → Learn → Adapt.

## Positioning

Il piano nasce dagli orari veri di UniTS (importati da Agenda Web senza incollare link) e da un motore di calcolo trasparente e testato, non da un chatbot: ogni suggerimento ha una motivazione calcolata dai dati dello studente.

## Operating Context

- Navigazione principale: Oggi, Planner, Focus. Profilo, statistiche e impostazioni da elementi contestuali.
- Lezioni importate da orari.units.it ogni 6 ore; appelli d'esame inseriti a mano (Esse3 rifiuta le richieste automatiche).
- Uso quotidiano: al mattino per vedere la giornata, durante lo studio con Focus, a fine giornata per spuntare i blocchi fatti.
- Specifica ufficiale: `docs/PRD.md`, con le decisioni nelle "Note di adozione".

## Capabilities and Constraints

- Costo zero: solo piani gratuiti; nessuna API a pagamento, nessun modello di AI. "AI Mate" come chat non si fa: restano le funzioni calcolabili (prossima attività, suggerimenti motivati, riprogrammazione con conferma).
- Interfaccia solo in italiano. Nome scritto "MedlyMate".
- Il timer di Focus sopravvive a chiusura, ricarica e assenza di rete (calcolato da timestamp); le pause sono sempre decise dallo studente; il tempo inattivo non diventa studio.
- Errore peggiore: sbagliare la quantità di studio necessaria per un esame. Le modifiche al motore del piano si fanno con test.
- Ogni utente vede solo i propri dati (RLS su Supabase).
- Motion+ (a pagamento) escluso.

## Brand Commitments

- Logo approvato: monogramma MM "Doppio nastro" e wordmark MEDLYMATE in Manrope SemiBold (`design/brand/kit/`), invariato.
- Palette dell'interfaccia = PRD §4.2: Deep Forest #10271F, Emerald #18A66B, Mint #A4E8C4, Soft Sage #DDEBE2, Warm White #F7F8F5, Charcoal #171C19. Il verde non va usato indiscriminatamente.
- Direzione "Sala operatoria" (scelta dall'utente il 25/11/2026, sostituisce "Libretto"): MedlyMate è un gioco professionale nello spirito di Opal, Forest e Focus Tree. Mondo della sala operatoria (telo verde petrolio, acciaio, luce bianca della lampada scialitica); mossa caratteristica: la scialitica che illumina l'ospedale 3D e fa da timer in Focus. Mai da gestionale universitario.
- Temi chiaro, scuro e di sistema, progettati separatamente.
- Focus deve sembrare quasi un'app separata, con identità propria.
- Gioco al centro: l'ospedale 3D dello studente cresce da ambulatorio a policlinico con i MedlyPoints (simbolo: Moneta MM, il monogramma coniato su una moneta d'oro). Restano le regole del PRD §9.4: niente penalità per pause o giornate leggere, niente streak punitive, classifiche solo facoltative e con consenso, tutto disattivabile. Le ore inserite a mano non valgono monete.
- Riferimenti visivi (livello di qualità, non da copiare): `docs/riferimenti/`.

## Evidence on Hand

- Piani di studio reali 2025/26 (Medicina e Odontoiatria, anni 1–6) in `src/data/piani.json`.
- Orari reali da Agenda Web UniTS.
- Nessuna testimonianza, statistica d'uso o dato di efficacia: non vanno inventati. La taratura delle ore per CFU (15 h/CFU iniziali) è in attesa di risposte.

## Product Principles

1. Prima cosa da fare, subito: ogni schermata risponde a "cosa faccio adesso?".
2. Il reale vince sul pianificato: si mostra sempre la differenza tra piano e lavoro fatto.
3. Ogni suggerimento si spiega: dati, stime e suggerimenti sono distinguibili.
4. Lo studente decide: niente pause imposte, modifiche importanti solo con conferma.
5. Ricca ma ordinata: molte informazioni, una gerarchia chiara.

## Accessibility & Inclusion

Contrasto testo ≥ 4,5:1 e grafica ≥ 3:1 in entrambi i temi; bersagli tocco ≥ 44 px; supporto "riduci movimento"; etichette chiare per i controlli.
