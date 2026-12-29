# Nuova distribuzione delle ore nel piano (proposta, 28/12/2026)

Nell'app dal 28/12/2026: `src/core/distribuzione.js` (ore di studio), `piano.js` (ripasso e blocchi), `preferenzeEsame.js`
(difficoltà e priorità). Decisioni prese con l'utente. Test: `test/distribuzione.test.js`. Prototipo e confronto stanno
nella storia di git: guardavano solo il piano del primo giorno, quindi i loro numeri non dicono cosa succede ricalcolando ogni giorno.

## Regole
1. **Principale + seconda.** Ogni giorno circa 2/3 alla principale e 1/3 alla seconda, a mezz'ore. Proporzione di partenza, non un tetto: la principale può prendere tutta la giornata se una scadenza lo richiede. Con tre o più esami la seconda ruota (urgenza × giorni dall'ultima volta).
2. **Scelta della principale.** Minuti mancanti ÷ giorni all'appello × peso. Peso = radice di (CFU ÷ CFU medi), tra 0,8 e 1,25, per la difficoltà: leggero 0,8, normale 1, pesante 1,25.
3. **Scadenze prima di tutto.** Una materia riceve solo i minuti che non fanno mancare ore a un appello precedente.
4. **Quota minima 90 minuti.** Meno solo per l'ultimo avanzo di una materia o se la giornata è più corta. Sotto 3 ore, una sola materia; l'altra torna circa ogni tre giorni.
5. **Ripasso protetto.** Sempre 30 min per CFU (almeno 60) negli ultimi giorni; 1 h per CFU se non costa ore di studio; fino a 2 h per CFU con il tempo che avanza.
6. **Difficoltà** indicata dallo studente per ogni esame (leggero / normale / pesante). Pesante: +20% di ore. Leggero: abbassa solo la priorità, mai le ore.
7. **Seconda materia da subito**, appena ha un appello scelto.
8. **Ore insufficienti.** L'app dice quante ore mancano e a quale esame, e propone: priorità a un esame, un altro appello, più ore. Finché lo studente non sceglie è coperto prima l'appello più vicino.

## Aggiunte fatte nell'app
- Ripasso deciso esame per esame: minimo protetto a tutti, poi 1 h per CFU, poi 2 h, solo se nessuno perde ore di studio in più.
- La materia con l'appello più lontano usa il margine un po' alla volta: con poco margine torna più di rado, ma con regolarità.
- Ore insufficienti: in Esami quanto manca, l'effetto della priorità calcolato prima di sceglierla, cambio appello, più ore.

## Prima e dopo, studiando giorno per giorno quello che chiede il piano
| Caso | Ripasso prima → dopo (h) | Pausa massima prima → dopo |
|---|---|---|
| Due esami, 5 h al giorno | 10 / 19 → 10 / 14 | 2 → 3 giorni |
| Tre esami, 6 h | 10,5 / 20 / 33 → 10 / 14 / 24 | 6 → 5 giorni |
| Tempo scarso, 4 h | 0 / 0 → 2,5 / 4 (6,5 h di studio in meno) | 26 → 26 giorni |
| Giornate corte, 2 h | 6 / 4 → 6 / 4 | 46 → 6 giorni |

## Limiti noti
- Coefficienti (2/3, 90 min, pesi, +20%) scelti a ragionamento, non tarati su dati d'uso.
- Dal 2° anno le ore stimate sono 15,4 per ogni CFU teorico (Anatomia umana circa 18, esami di metodologia 13): finché non ci sono risposte al questionario, la differenza di difficoltà viene solo dalla scelta dello studente.
