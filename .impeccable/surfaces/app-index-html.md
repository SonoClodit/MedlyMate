---
version: 1
slug: "app-index-html"
primary_target: "app/index.html"
related_targets: []
---

# App MedlyMate (guscio, Ospedale, Oggi, Planner, Profilo)

Modalità: Operate, con l'Ospedale come superficie di gioco. Pubblico: studenti di Medicina e Odontoiatria UniTS, soprattutto su iPhone e iPad, anche da computer. Compito: vedere il proprio ospedale e i MedlyPoints, capire il turno di oggi, avviare Focus, gestire piano ed esami. Vincoli: logo del kit invariato, italiano, testo ≥ 4,5:1 e grafica ≥ 3:1 (test/sistema.test.js), bersagli ≥ 44 px, riduci movimento, niente etichette sopra i titoli, niente emoji.

Direzione scelta dall'utente il 25/11/2026: "Sala operatoria" (PRD nota 9), sostituisce "Libretto". Gioco professionale nello spirito di Opal, Forest e Focus Tree. Valuta: MedlyPoints, simbolo Moneta MM. Caratteri: Bricolage Grotesque per titoli e numeri, Manrope per il testo.

Tavola di riferimento: https://claude.ai/artifact/Tjpx9ked4zDkqB3ixCnbDT

## Direction contract

THESIS: lo studio fa crescere il tuo ospedale. Ogni sessione vale MedlyPoints, che costruiscono reparti e stadi, da ambulatorio a policlinico. Rifiuta la dashboard di focus in vetro uguale a tutte le altre e il gestionale universitario.

OWN-WORLD: il mondo della sala operatoria. Telo verde petrolio (sala di notte #0B2223, superfici #12302F e #183C3B), sala illuminata nel chiaro (#EEF5F3), acciaio per i neutri, luce bianca della scialitica, smeraldo #36D995 per azione e progresso, oro #F0B94A solo per MedlyPoints, sigillo e premi. La scena dell'ospedale e Focus restano scure nei due temi. Colori di reparto (segnaletica) solo per i reparti.

STORY: lo studente apre l'app sull'Ospedale, vede il suo ospedale e il saldo, legge il turno di oggi e quanto vale la prossima sessione, la avvia; in Focus la scialitica si accende; finita la sessione le monete arrivano nel saldo e, quando bastano, costruisce un reparto che cresce sul telo.

FIRST VIEWPORT: testata con marchio, saldo (Moneta MM e numero che scorre) e profilo; la scena 3D sul telo con la luce della scialitica in alto, nome e stadio dell'ospedale, pulsante oro "Costruisci" con il numero di cose costruibili; sotto, "Turno di oggi" con barra del giorno, prossima sessione, MedlyPoints che vale e "Inizia la sessione". Navigazione in vetro in basso: Ospedale, Oggi, Planner, Focus.

FORM: candidato 4 di 7 (sala operatoria), seed:b3b12f863e0a6621, roll ridotto senza sfidanti. Firma: la lampada scialitica, che illumina il plastico in proporzione allo studio di oggi e in Focus diventa il quadrante con 12 lampade.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
