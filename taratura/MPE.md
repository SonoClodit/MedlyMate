# Maximum Preparation Engine (MPE)

Il motore che stima quante ore conviene investire in ogni esame per una **preparazione eccellente** (obiettivo 30 e lode),
non il minimo per passare. Non garantisce un voto: dice quanto hanno investito gli studenti più preparati e quanto è
incerta la stima. Lo studente decide quanto studiare. Versione attuale: `mpe-3.0 (29/12/2026)` (`VERSIONE_MPE`).

## Formula attuale (3.0, 29/12/2026): prevale sulle sezioni sotto dove differiscono

Ore consigliate per CFU di teoria = **media di tre misure**, mai sotto la prima:

1. **UniTS**: studio individuale della scheda (circa 13 h/CFU; 13 anche per la teoria degli esami con tirocini);
2. **studente medio**: 50° percentile del modello (con le risposte dell'esame, altrimenti la base di 11,7 h/CFU);
3. **quarto che studia di più**: 75° percentile, con le protezioni della 2.0 (base 21,5 h/CFU).

Senza risposte fa 15,4 h/CFU, cioè 37 minuti per pagina con 25 pagine per CFU. L'impegno della materia (`criterio.js`)
moltiplica la 2 e la 3: 0,6 leggero (si torna al minimo UniTS), 1 pieno, 1,26 impegnativo (Anatomia umana, 18 h/CFU: metà
strada verso l'Anatomia dell'apparato locomotore, che è un esame solo). Poi valgono le scelte dello studente: più pagine del
previsto fino a +30%, «Pesante» +20%, tirocini 3 h/CFU, profilo personale.

La 2.0 e la 2.1 consigliavano il solo quarto più preparato (21,5 h/CFU, 25 per Anatomia umana): circa il 65% sopra UniTS,
troppo. Dare lo stesso peso alle tre misure è una scelta di progetto, non un risultato statistico. Verifica: il 26% delle 125
risposte sta sopra le nuove consigliate; togliendo una risposta alla volta cambiano al massimo del 16% (Chimica, verso l'alto).

## Cosa cambia nella 2.0 (29/12/2026)

- **Base dal piano e dalle pagine.** Un esame senza risposte parte dai suoi CFU: 25 pagine per CFU di teoria e 21,5 ore
  consigliate per CFU, mai sotto lo studio individuale UniTS. La base è fissa (`BASE` in `modello.js`): nuove risposte sul
  1° anno di Medicina non cambiano più le ore degli altri anni né di Odontoiatria. Il valore 21,5 viene dalle prime 13
  risposte e sta tra lo studio individuale (circa 13 h/CFU) e l'impegno totale previsto (25 h/CFU).
- **Il questionario corregge solo l'esame a cui si riferisce**, attorno alla base.
- **Mai sotto il quarto più preparato.** Con almeno 8 risposte le consigliate non scendono sotto il 75° percentile vero. La
  MAD guarda solo il centro: con 16 risposte Anatomia dell'apparato locomotore sarebbe scesa a 62 h, quando un quarto degli
  studenti ne ha fatte almeno 120.
- **Pagine dello studente**: più del previsto aggiungono ore in proporzione, al massimo +30%; meno del previsto non ne
  tolgono; quelle già lette riducono ciò che resta. Le attese si contano sui soli CFU di teoria.
- **16 risposte** (24/11–01/12/2026), 3 in più, tutte della coorte 2025/26.
- **Piano di studi** ricontrollato sul catalogo UniTS, offerte 2025 e 2026: i CFU degli esami trovati coincidono. Non sono
  nel catalogo Medicina basata sulle prove di evidenza (4° e 5° anno) e Igiene (2° anno di Odontoiatria).

## Criterio per tutti gli esami (2.1, superato dalla 3.0)

Ore = pagine × minuti per pagina, con 25 pagine per CFU di teoria. Vale solo per gli esami senza risposte. Il questionario
non chiede le pagine: i minuti presuppongono le 25 per CFU e non sono una misura diretta.

| Impegno | Questionario (quarto più preparato) | Minuti usati | Ore per CFU | Esami |
|---|---|---|---|---|
| Leggero | 24 min (Statistica, Scienze umane) | 31 | 13, il minimo UniTS | Medicina basata sulle prove, Scienze comportamentali e metodologia, Statistica e informatica |
| Pieno | 45 min (altri 7 esami; 40–48 togliendone uno) | 52 | 21,5, la base di prima | tutti gli altri |
| Impegnativo | 96 min (Anatomia dell'apparato locomotore, un solo esame) | 60 | 25, il totale previsto per CFU | Anatomia umana |

L'impegno è assegnato per somiglianza della materia: è una scelta di progetto, non un risultato statistico. Nel dubbio un esame
è pieno. La difficoltà percepita segue le ore per CFU (correlazione 0,74 su 9 esami), ma per gli altri esami non è nota.
Con le pagine vere degli esami misurati i minuti vanno ricalcolati.

## Dove sta

| Parte | File |
|---|---|
| Statistica robusta (quantili e mediane pesate, MAD, Spearman) | `src/core/mpe/statistica.js` |
| Risposte del questionario → osservazioni (esiti, voti, idoneità, regime) | `src/core/mpe/osservazioni.js` |
| Modalità d'esame dal testo ufficiale, attività, studio previsto dal regolamento | `src/core/mpe/modalita.js` |
| Modello gerarchico, quantili, affidabilità, parametri, versione | `src/core/mpe/modello.js` |
| Profilo personale | `src/core/mpe/profilo.js`, `src/core/mpe/personale.js` |
| Interfaccia per l'app (`stimaMpe`, `oreRimanenti`) | `src/core/mpe/index.js` |
| Dati (osservazioni per esame e schede ufficiali, nessun dato personale) | `src/data/mpe.json` |
| Schede ufficiali scaricate | `src/data/syllabus-units.json` (da `taratura/scarica-syllabus.py`) |
| Preparazione dei dati / validazione | `taratura/prepara-mpe.mjs`, `taratura/valida-mpe.mjs` → `taratura/validazione-mpe.md` |
| Test | `test/mpe-dati.test.js`, `test/mpe-modello.test.js`, `test/mpe-integrazione.test.js` |

Calcolo deterministico e riproducibile: nessun modello linguistico genera le ore. Codice in JavaScript con tipi JSDoc,
come il resto del motore (`src/core` è JavaScript puro testato con `node --test`: una migrazione a TypeScript sarebbe
una modifica non necessaria all'architettura).

## Fonti

1. **Schede ufficiali UniTS** (catalogo dei corsi, API pubblica `units.coursecatalogue.cineca.it/api/v1`, offerta 2025,
   scaricate il 29/11/2026): 102 insegnamenti di Medicina e Chirurgia (ME03A) e Odontoiatria (ME04A) con CFU, ore per tipo
   di attività (lezione, esercitazione, laboratorio, tirocinio), valutazione (voto o giudizio), SSD, periodo, lunghezza del
   programma e testo della verifica. 71 dei 74 esami del piano trovano la scheda. Il campo "tipo esame" del catalogo vale
   "Orale" per tutti (anche per i quiz): la modalità si legge dal testo della verifica (34 schede lo hanno; per il 2° anno di
   Medicina si usa la modalità già verificata in `piani.json`). 44 esami restano senza modalità: non si indovina.
2. **Questionario** "Quanto si studia al 1° anno di Medicina? (UniTS)", anonimo, 16 risposte (24/11–01/12/2026), 11 esami.
   15 risposte della coorte 2025/26 (semestre filtro), 1 della 2024/25. In `mpe.json` restano le osservazioni per esame,
   ordinate per ore, senza data di compilazione né coorte esplicita e senza legami tra esami diversi: non si può ricostruire
   chi ha risposto. Il CSV resta fuori dal repository.
3. **Dati dell'app** dello studente: sessioni del piano, Focus e ore inserite a mano (`medlymate.fatti`, una voce per id: la
   stessa sessione non si conta due volte), esiti e voti (`impostazioni.esiti`).

### Pulizia del questionario

- "Non l'ho dato" = nessuna osservazione, anche se è stato scritto 1 ora (segnaposto).
- "Non ancora superato" = osservazione a parte (`non-superato`): non entra nella stima, è contata e citata.
- Voto 18–30, lode, idoneità tenuti distinti: un'idoneità non è un 30. "Preferisco non dirlo" = voto mancante.
- Ore con affidabilità "Non pertinente" = ore mancanti. Le ore sono il totale dell'esame (semestre + preparazione): non si
  aggiunge altro.
- Valori estremi: non si tolgono. Sono segnalati (oltre 3 MAD dalla mediana su scala log) e pesano poco perché il modello
  usa mediane e MAD.
- Regime: Biologia, Chimica e Fisica dalla coorte 2025/26 = semestre filtro (DM 418/2025). Per questi tre esami le risposte
  dei due regimi non si mescolano: si usano le 13–14 del semestre filtro; quelle precedenti solo se il regime giusto avesse meno
  di 3 risposte, dichiarandolo e abbassando l'affidabilità.

## Formula implementata

Tutto in ore per CFU teorico, su scala logaritmica (le ore di studio hanno code lunghe verso l'alto).

Per un esame con `n` risposte valide (superato, ore dichiarate): `yᵢ = ln(oreᵢ / CFU)`.

```
m  = mediana pesata di y           s = MAD di y × 1,4826 (min 0,15)          (robuste ai valori estremi)
s² regolarizzata = (n·s² + k·σ²) / (n + k)                                     k = 3
posizione = (n/s² · m + μ/τ²) / (n/s² + 1/τ²)                                   stima gerarchica (media precisione-pesata)
v = 1 / (n/s² + 1/τ²)                                                          incertezza della posizione
ore per CFU al quantile p = exp(posizione + z_p · √(s² + v))
```

- **Esami generali** (μ, τ², σ): base fissa, vedi sopra. **Lingue**: dagli esami misurati con almeno 3 risposte. μ = mediana delle posizioni degli esami, τ² = varianza
  tra esami meno il rumore di stima (minimo 0,02), σ = mediana delle MAD. Le lingue fanno gruppo a sé (le prove
  d'inglese dipendono dal livello di partenza, non si mescolano con gli altri).
- **Senza risposte**: posizione = μ, v = τ² (intervallo più largo, affidabilità bassa).
- **Tipiche** = 50° percentile. **Consigliate** = 75° percentile: le ore del quarto di studenti che ha investito di più.
  **Intervallo** = 25°–90° percentile.
- **Massima preparazione**: con almeno 5 voti da 30 (lode compresa) le consigliate non scendono sotto la loro mediana.
  Oggi succede solo per Statistica medica e Scienze umane, dove i 30 sono la norma.
- **Quarto più preparato**: con almeno 8 risposte le consigliate non scendono sotto il loro 75° percentile.
- **Minimo del regolamento**: le consigliate non scendono mai sotto lo studio individuale previsto dalla scheda
  (25 h per CFU meno le ore di didattica; 13 h/CFU per un insegnamento di sole lezioni a 12 h/CFU). Le tipiche restano
  quelle dei dati. Pesa sugli esami leggeri e su quelli dove ha risposto soprattutto chi partiva avvantaggiato (Inglese
  medico: 5 studenti su 12 non l'hanno ancora superato).
- **Ore totali** = (ore per CFU × CFU teorici + 3 × CFU di tirocinio e laboratorio) × fattore personale. Le ore per CFU sono
  arrotondate a un decimale (6 minuti), così unire o separare i moduli dà sempre lo stesso totale.
- **Ore rimanenti** = max(0, consigliate − già studiate). Raggiunte le consigliate non si aggiungono ore: il pannello dice
  di coprire il programma e ripassare.
- **Odontoiatria**: nessun questionario. Biologia, Chimica e Fisica del 1° anno usano le risposte di Medicina perché il
  semestre filtro è la stessa prova nazionale (similarità motivata), con affidabilità abbassata di un livello e la fonte
  dichiarata. Tutti gli altri esami usano la base per CFU, mai presentata come dato di Odontoiatria.
- **Modalità d'esame**: non moltiplica le ore. Cambia come dividerle tra le attività (regola di pianificazione, non un dato
  misurato): un orale ha esposizione a voce e richiamo attivo, uno scritto esercizi e simulazioni del formato.

### Affidabilità (nessuna percentuale inventata)

| Livello | Quando |
|---|---|
| buona | almeno 10 risposte e almeno metà con ore contate o stimate con precisione |
| discreta | almeno 8 risposte |
| limitata | 3–7 risposte, oppure regimi mescolati, oppure dati di un altro corso |
| bassa | nessuna risposta diretta (stima dalla base) o meno di 3 |

### Profilo personale

`fattore = exp( n/(n+3) · media(ln r) )`, con `r = ore studiate / ore consigliate dal modello` per ogni esame già dato,
limitato tra 0,85 e 1,5. Prudente perché sottostimare è l'errore peggiore:

- meno ore del consigliato abbassano il fattore solo con un voto da 28 in su o la lode; con un voto più basso o con un
  esame non superato `r` conta come 1 (avere studiato poco non vuol dire essere veloci);
- un esame con meno di metà delle ore registrate nell'app non conta: non sappiamo quanto ha studiato davvero;
- con k = 3 un esame solo sposta poco; il profilo migliora esame dopo esame.

Quando si segna un esito, l'esito salva la stima di quel momento (`stima: { versione, oreConsigliate, fattore, oreFatte }`
in `impostazioni.esiti`): la previsione resta tracciabile e il profilo confronta le ore con quelle consigliate allora.

## Coefficienti e provenienza

| Coefficiente | Valore | Provenienza |
|---|---|---|
| Quantile consigliato | 0,75 | scelta di progetto: obiettivo massima preparazione (non il 60° di prima) |
| Intervallo | 25°–90° | scelta di progetto: asimmetrico verso l'alto, dove sta il rischio |
| k (regolarizzazione della dispersione) | 3 | scelta di progetto, controllata nella validazione |
| s minima, τ² minima | 0,15 · 0,02 | evitano intervalli finti stretti con risposte uguali |
| voti da 30 per la loro distribuzione | 5 | scelta di progetto |
| Base degli esami generali | μ = 11,7 h/CFU, τ² = 0,341, σ = 0,697 → 21,5 h/CFU consigliate | dalle prime 13 risposte, poi fissata |
| Pagine per CFU di teoria | 25; fattore tra 1 e 1,3 | criterio deciso il 22/12/2026, da calibrare con dati veri |
| Risposte per usare il quarto più alto | 8 | scelta di progetto |
| Gruppo lingue (2 esami) | μ = 0,5 h/CFU, σ = 1,03 | stimati dal questionario |
| Studio individuale del regolamento | 25 h/CFU − didattica | schede UniTS |
| Tirocini e laboratori (TAF F) | 3 h/CFU | regola esistente di `carico.js`, non misurata dal questionario |
| Profilo | k = 3, tra 0,85 e 1,5, voto alto ≥ 28, ore registrate ≥ 50% | scelte di progetto prudenti |
| Pesi per affidabilità delle ore | nessuno (tutte uguali) | nessun coefficiente validato: vedi analisi di sensibilità |

## Validazione della 2.0 (quella attuale è in `validazione-mpe.md`)

Tabelle complete in `taratura/validazione-mpe.md`. In sintesi:

- **Leave-one-out per risposta** (125 risposte, 9 esami, lingue escluse): errore medio sulle ore tipiche 41 h, come la mediana
  dell'esame (42 h) e meglio di 15 h/CFU fisse (48 h). Il 22% delle risposte sta sopra le consigliate (atteso 25%). L'intervallo
  25°–90° copre il 64% (atteso 65%); con la 1.0 sulle stesse risposte era il 58%.
- **Esame trattato come senza risposte**: copertura media 66%. Il caso peggiore resta Scienze umane (8 h vere contro 35
  tipiche previste). La base viene in parte dalle stesse risposte: non è una prova indipendente.
- **Sensibilità ai pesi**: al massimo +11% (Anatomia dell'apparato locomotore).
- **Stabilità** (togliendo una risposta alla volta): entro il 15% per 8 esami su 9; Chimica fino al 35%, sempre verso l'alto.
- **Ore e voto**: nessuna relazione regolare, nessun monte ore "da 30".

**Il modello non è validato scientificamente**: 16 persone, quasi tutte ore stimate a memoria, solo 1° anno di Medicina.

## Database

Nessuna tabella nuova su Supabase. Le osservazioni aggregate e i parametri sono versionati nel codice (`mpe.json`,
`VERSIONE_MPE`); i dati personali (sessioni, ore, esiti con la stima del momento) restano nel documento dello studente in
`stato_utente`, già protetto da RLS. Nessun dato di uno studente entra nelle stime degli altri.

## Apprendimento continuo

- **Modello generale**: si aggiorna con nuove risposte al questionario (anche di altri anni e di Odontoiatria) o con dati
  aggregati in futuro. Si scarica di nuovo il CSV, `node taratura/prepara-mpe.mjs risposte.csv`, poi
  `node taratura/valida-mpe.mjs`; se le metriche reggono si alza `VERSIONE_MPE`. Un singolo studente non cambia mai il
  modello generale.
- **Schede ufficiali**: `python3 taratura/scarica-syllabus.py 2026` all'uscita della nuova offerta, poi `prepara-mpe.mjs`
  senza CSV (tiene le osservazioni).
- **Profilo personale**: si aggiorna da solo a ogni esito segnato.

## Limiti

- 16 risposte, quasi tutte "a occhio"; un solo anno di un solo corso; Odontoiatria senza dati propri.
- Gli esami degli altri anni hanno solo il criterio per CFU, con tre livelli di impegno: intervallo largo e affidabilità bassa. Li distinguono
  le pagine e la difficoltà indicate dallo studente.
- La modalità d'esame manca per 44 esami (schede senza testo di verifica) e non pesa sulle ore: non ci sono dati per farlo.
- La lunghezza del programma è scaricata ma non usata: con 9 esami non si può stimare il suo effetto in modo stabile.
- Il profilo personale usa solo le ore registrate nell'app; chi studia senza registrare non viene personalizzato.
- Quiz, simulazioni, ripetizioni e avanzamento degli argomenti non entrano ancora nel profilo: l'app registra gli argomenti
  (`impostazioni.argomenti`) ma non quiz e simulazioni con il loro esito.
