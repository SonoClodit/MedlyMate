# Taratura del carico di studio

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
