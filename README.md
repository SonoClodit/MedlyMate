# MedlyMate

Il piano di studio per chi studia Medicina e Odontoiatria all’Università di Trieste: dal calendario delle lezioni alla data dell’esame.
App web installabile (PWA) per iPhone, iPad e computer, in italiano.

**Ideato e sviluppato da Alfonso De Rosa.**

## Cosa fa

- Calcola le ore di studio che servono per ogni esame e le distribuisce nei giorni, tenendo conto di lezioni, tirocini e impegni. Il piano dice quante ore per materia, non a che ora studiarle.
- Scarica da sola le lezioni da orari.units.it per il corso e l’anno scelti.
- Oggi: la materia da cui partire, le ore di oggi per materia (fatte e da fare), lezioni e impegni con il loro orario, il libretto.
- Focus: sessioni di studio libere, con obiettivo o a cicli, che sopravvivono alla chiusura dell’app; le pause le decide sempre lo studente.
- Piano: settimana in ore per materia, esami (appelli con verdetto di fattibilità, ripasso previsto, moduli, semestre) e andamento.
- Account e sincronizzazione tra dispositivi; funziona anche senza rete.

## Struttura

- `app/`: l’interfaccia (React, Vite, Tailwind CSS, Motion). `npm ci --prefix app && npm run dev --prefix app`.
- `src/core/`: il motore (piano, carico, orari, Focus, sincronizzazione), JavaScript puro con i test in `test/` (`npm test`).
- `src/data/piani.json`: esami dei piani di studio 2025/26.
- `api/`: funzioni serverless Vercel per leggere Agenda Web di UniTS.
- `design/`: identità visiva (`brand/`) e design system “Libretto” (`sistema/`).
- `docs/PRD.md`: la specifica del prodotto.

Pubblicata su Vercel (piano gratuito), dati su Supabase (piano gratuito).

## Crediti

© 2026 Alfonso De Rosa.
Dati: orari da orari.units.it, esami e CFU dai piani di studio di UniTS. MedlyMate non è un servizio ufficiale dell’Università di Trieste.
Caratteri Manrope e Bricolage Grotesque (SIL Open Font License); React, Vite, Tailwind CSS, Motion (licenza MIT).
