# MedlyMate

App web installabile (PWA) per studenti di Medicina e Odontoiatria di UniTS Trieste, in italiano. Aiuta a fare ogni giorno la cosa giusta tra lezioni, tirocini e studio, e a scegliere gli appelli.

## Vincoli
- Costo zero: solo piani gratuiti di Vercel e Supabase. Se una cosa chiede un pagamento, fermarsi e avvisare l'utente.
- L'utente usa solo iPad e iPhone, nessun PC.
- Mai chiedere né stampare password o chiavi segrete. La chiave Supabase in `src/config.js` è pubblica (publishable) e va bene.
- Ogni utente vede solo i propri dati (RLS già attiva su tutte le tabelle).
- Nome scritto "MedlyMate". Interfaccia solo in italiano.
- Criterio principale di successo: il calcolo della quantità di studio deve essere giusto.

## Stack
HTML/CSS/moduli ES senza build. Logica pura in `src/core/` testata con `npm test` (node --test). Funzione serverless `api/orari.js` (Vercel). Supabase (progetto `medlymate`, id rrvpprlqzjbsazarjtpz, regione eu-central-1). Vercel progetto `medlymate`.

## Stato
Fatto e testato (39 test): date, occupazioni (tirocini, minuti liberi), carico di studio, pianificatore all'indietro dall'appello, fattibilità appelli, piani di studio 2025/26 (`src/data/piani.json`, con modalità d'esame e propedeuticità solo per il 2° anno di Medicina), lettura orari UniTS (iCal) con riconciliazione lezioni cambiate/annullate, schema Supabase.
Da fare: schermate (Oggi, Settimana, Esami, Profilo), accesso e salvataggio su Supabase, PWA, pubblicazione su Vercel, taratura del carico con 3 esami già dati. Fase 2: recupero con appunti PDF, flashcard e schemi con l'IA scelta dall'utente (senza API a pagamento).

## Design scelto: stile B "Reparto di notte"
Bozza nel canvas Claude "MedlyMate – schermata Oggi (due stili)", artboard StileB.
- Grafite neutra, testo in tre ruoli, un solo accento ambra (#E8B04A) per recupero e "adesso".
- Carattere: IBM Plex Sans per l'interfaccia, IBM Plex Mono per orari e cifre (tabular-nums).
- Segno distintivo: cerchio delle ore libere / pianificate nella schermata Oggi.
- Selettore tema nelle impostazioni: Chiaro, Scuro, Automatico (segue iPad/iPhone). Servono i token per entrambi i temi, ambra con contrasto ≥4.5:1 in entrambi.
- Bersagli touch ≥44px, testo ≥12px, navigazione in basso con 4 voci, nessuna emoji, icone a linea.
- Schermata Oggi: riassunto del giorno, recupero da ieri, prossima lezione, "Da fare stasera" con pulsante fatto, lezioni, avviso di ritardo su un esame.
Skill da usare per il design: ui-ux-pro-max e unslop (altre arriveranno).

## Convenzioni
Date come testo AAAA-MM-GG, minuti come interi, orari locali. Tipi condivisi descritti nei test. Prima i test, poi il codice.
