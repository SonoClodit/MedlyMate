# Nuova distribuzione delle ore nel piano (proposta, 28/12/2026)

Non è ancora nell'app: `src/core/piano.js` è invariato. Decisioni prese con l'utente.
Confronto prima/dopo: `node docs/distribuzione-piano/confronto.mjs`.

## Regole
1. **Principale + seconda.** Ogni giorno circa 2/3 alla principale e 1/3 alla seconda, a mezz'ore. Proporzione di partenza, non un tetto: la principale può prendere tutta la giornata se una scadenza lo richiede. Con tre o più esami la seconda ruota (urgenza × giorni dall'ultima volta).
2. **Scelta della principale.** Minuti mancanti ÷ giorni all'appello × peso. Peso = radice di (CFU ÷ CFU medi), tra 0,8 e 1,25, per la difficoltà: leggero 0,8, normale 1, pesante 1,25.
3. **Scadenze prima di tutto.** Una materia riceve solo i minuti che non fanno mancare ore a un appello precedente.
4. **Quota minima 90 minuti.** Meno solo per l'ultimo avanzo di una materia o se la giornata è più corta. Sotto 3 ore, una sola materia; l'altra torna circa ogni tre giorni.
5. **Ripasso protetto.** Sempre 30 min per CFU (almeno 60) negli ultimi giorni; 1 h per CFU se non costa ore di studio; fino a 2 h per CFU con il tempo che avanza.
6. **Difficoltà** indicata dallo studente per ogni esame (leggero / normale / pesante). Pesante: +20% di ore. Leggero: abbassa solo la priorità, mai le ore.
7. **Seconda materia da subito**, appena ha un appello scelto.
8. **Ore insufficienti.** L'app dice quante ore mancano e a quale esame, e propone: priorità a un esame, un altro appello, più ore. Finché lo studente non sceglie è coperto prima l'appello più vicino.

## Da fare per portarla nell'app
- Test prima (TDD) in `test/`, poi `piano.js`, tenendo `scelti`, richiami, pagine lette e `soloOre`.
- Difficoltà per esame in `impostazioni` e scelta nella scheda dell'esame.
- Avviso con le tre scelte quando le ore non bastano.

## Limiti noti
- Coefficienti (2/3, 90 min, pesi, +20%) scelti a ragionamento, non tarati su dati d'uso.
- Dal 2° anno le ore stimate sono 21,5 per ogni CFU teorico: finché non ci sono risposte al questionario, la differenza di difficoltà viene solo dalla scelta dello studente.
