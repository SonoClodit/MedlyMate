# Economia dei MedlyPoints solo da Focus (03/12/2026)

Decisione presa sui dati del progetto, non adottata dalla proposta di `docs/FASE2-3.md`. Motore in `src/core/puntifocus.js`, regola degli stadi e catalogo in `src/core/progressione.js`, simulazione in `taratura/economia.mjs` (`node taratura/economia.mjs`), criteri fissati in `test/economia-focus.test.js`. Non è ancora collegata né all'app né al database.

## Formula scelta

**1 punto ogni 3 minuti di studio effettivo in Focus (20 punti all'ora)**, arrotondato per difetto a ogni sessione. Solo se la sessione ha almeno 10 minuti di studio.
- Nessun punto da pause, studio autonomo, ore inserite a mano, sessioni del piano spuntate, timbri, sigilli, accessi, serie, difficoltà o materia, bonus insieme.
- Protezioni: id di sessione univoco; minuti mai oltre la durata dai timestamp; minuti sovrapposti a sessioni già contate (altro dispositivo) contano una volta; massimo 180 minuti per sessione e 480 minuti effettivi al giorno; solo sessioni con inizio dall'istante di attivazione T.

## Perché 3 minuti

Simulazione settimana per settimana con il catalogo vero (prezzi invariati, livello ogni 200 punti), regola degli stadi per principali, 40 settimane di studio l'anno, assenze casuali. Anni per completare i 22 principali (Policlinico) e, dopo, tutti i 41:

| Un punto ogni | Saltuario 3 h | Leggero 5 h | Regolare non costante 9 h | Regolare costante 9 h | Intenso 20 h |
|---|---|---|---|---|---|
| 2 min | 5,2 / 9,0 | 2,9 / 4,9 | 1,7 / 2,9 | 1,4 / 2,4 | 0,7 / 1,1 |
| **3 min** | **7,9 / 13,5** | **4,2 / 7,3** | **2,5 / 4,3** | **2,1 / 3,6** | **1,0 / 1,7** |
| 4 min | 10,4 / 17,4 | 5,6 / 9,7 | 3,3 / 5,7 | 2,8 / 4,8 | 1,3 / 2,2 |
| 5 min (proposta del 03/12) | 13,1 / > 17 | 7,0 / 12,2 | 4,1 / 7,1 | 3,5 / 5,9 | 1,6 / 2,8 |
| 6 min | 15,7 / > 17 | 8,4 / 14,6 | 5,0 / 8,6 | 4,1 / 7,1 | 1,9 / 3,3 |

(Policlinico mediano / tutto il catalogo mediano.) Obiettivo: lo studente regolare, anche non costante, completa il Policlinico entro il sesto anno senza studiare ogni giorno, con margine per chi comincia a usare l'app al secondo o al terzo anno.
- Con 1 punto ogni 5 minuti il regolare non costante impiega 4,1 anni (p90 4,3): arriva al sesto anno solo se comincia dal primo. Il leggero (5 h) no (7 anni).
- Con 1 punto ogni 2 minuti l'intenso finisce in 0,7 anni, troppo presto.
- Con 3 minuti: regolare non costante 2,5 anni (p90 2,7), leggero 4,2, intenso 1,0 (Policlinico) e 1,7 (tutto). Il saltuario (3 h) resta fuori dall'obiettivo (7,9 anni).

I prezzi dei reparti e la curva dei livelli restano quelli attuali: non serve cambiarli (il livello 40, 7.800 punti, non è mai il vincolo per chi studia almeno 3 h a settimana). La scala ×0,6 proposta nel documento del 03/12 era stata calcolata su ipotesi di ore più alte e su un obiettivo di tempo più stretto del sesto anno.

## Tetti

- 180 minuti per sessione: oltre non è studio verificabile in una sessione sola (le sessioni del piano arrivano a 90).
- 480 minuti effettivi al giorno (160 punti): nessun profilo simulato ci arriva (l'intenso fa circa 3 ore al giorno); serve solo contro l'abuso.
- Minimo 10 minuti: aprire e chiudere Focus non paga (come già oggi).

## Limiti

- I timestamp sono dichiarati dall'app: il database può limitarli ma non verificarli.
- I profili sono ipotesi (ore di Focus per settimana, assenze): vanno rivisti con i primi dati d'uso veri.
- La frazione di studio fatta in Focus è sconosciuta: chi studia fuori da Focus non guadagna punti, per scelta.
