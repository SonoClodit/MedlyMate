# Taratura del carico di studio

> Dal 29/11/2026 le ore le stima il **Maximum Preparation Engine**: formula, fonti, validazione e limiti in
> [`MPE.md`](MPE.md). Questa pagina racconta la prima taratura ("taratura-0"), rimasta come riferimento.

Oggi MedlyMate stima 15 ore di studio per CFU (`ORE_PER_CFU` in `src/core/carico.js`), uguale per tutti gli esami.
Per tararla raccogliamo i tempi veri degli esami del 1° anno di Medicina con un Modulo Google anonimo.

## Creare il modulo

`crea-modulo.gs` è uno script Google Apps Script: incollato in https://script.google.com ed eseguito
(funzione `creaModulo`), crea il modulo e il Foglio delle risposte e scrive nel registro i link.

Domande: una parte generale (anno di immatricolazione, frequenza, ore al giorno in sessione) e una pagina
per ognuno degli 11 esami del 1° anno: se è stato dato, ore totali di studio (contate o stimate),
settimane di preparazione, tentativi, voto, studio rispetto alle aspettative (1–5), metodo prevalente.

## Dalle risposte all'algoritmo (quando ci sono abbastanza risposte, almeno 8–10 per esame)

1. Per ogni risposta: ore per CFU = ore totali / CFU dell'esame. Si scartano valori assurdi (fuori da 2–60 ore per CFU).
2. Peso: ore contate 1, stima precisa 0,7, stima a occhio 0,4.
3. Per ogni esame: mediana pesata delle ore per CFU. La mediana resiste a chi esagera in un senso o nell'altro.
4. Per tipo di studio (mnemonico, pratico, misto): mediana degli esami di quel tipo, da usare per gli esami degli altri anni.
5. Si confronta con il voto e i tentativi: chi ha superato al primo tentativo dà la misura di "quanto basta".
6. In `carico.js` le ore per CFU diventano per esame (se c'è il dato) o per tipo, sempre con test (TDD).

Dopo, ogni studente ricalibra il proprio fattore con i suoi esami già dati (`ricalibra` e `fattoreUtente` in `carico.js`).

## Risultati (28/11/2026, 13 risposte)

Analisi con `python3 taratura/analisi.py risposte.csv` (il CSV esportato dal Foglio, non nel repository: è anonimo
ma resta fuori). Valori in `src/core/taraturacarico.js`, controllati da `test/taraturacarico.test.js`.

| Esame (1° anno Medicina) | CFU | Risposte | h/CFU mediana | h/CFU usate (P60, max 1,3 × mediana) |
|---|---|---|---|---|
| Biologia | 6 | 12 | 20 | 23,5 |
| Fisica | 6 | 11 | 13,3 | 13,5 |
| Chimica e propedeutica biochimica | 6 | 11 | 11,7 | 11,5 |
| Genetica medica e biologia molecolare | 7 | 12 | 11,4 | 11,5 |
| Statistica medica | 1 | 10 | 10 | 10 |
| Biochimica | 7 | 12 | 17,1 | 18,5 |
| Istologia ed embriologia | 8 | 12 | 10 | 10 |
| Scienze umane | 3 | 9 | 3,3 | 4,5 |
| Anatomia dell'apparato locomotore | 3 | 8 | 26,7 | 34,5 |
| Lingua inglese B2, Inglese medico | 3, 2 | 0, 2 | troppo poche | valore per tipo |

Per gli esami non misurati (altri anni, Odontoiatria, esami con meno di 8 risposte): media sui CFU degli esami misurati
dello stesso tipo, esclusi quelli leggeri (mnemonico 19, pratico 12,5, misto 15), ma mai sotto i 15 h/CFU di prima.
Tirocini e laboratori (TAF F) restano a 3 h/CFU: il questionario non li misura.

Limiti: 13 risposte quasi tutte stimate a occhio, solo 1° anno di Medicina, la modalità d'esame (scritto, orale, quiz)
è nota solo per il 2° anno e non ha ancora dati per pesarla. Da rifare con più risposte e con gli anni successivi.
