# Piano di collaudo dell'Hospital Builder (03/12/2026)

Prima di pubblicare in produzione e di attivare T. Da fare sulla Preview di `integrazione-fase-c`, con il database di prova (T nullo nel reale: per vedere il nuovo sistema serve un ambiente con T nel passato, solo con autorizzazione).

## A. Con T nullo (deve essere identico a oggi)
1. Ospedale, Turno, Percorso, Piano: stessi testi e stessi punti di prima; i reparti sugli anelli, nessuna piastra di zona, nessuna scheda Cantieri.
2. Acquisto di un reparto: istantaneo, costo in MedlyPoints come prima.

## B. Dopo T (ambiente di prova)
1. Saldo = solo punti da Focus; i punti storici contano per livello e classifica, non si spendono.
2. Mappa: si vedono le 9 zone con nome e posti liberi. Tocca "Costruisci", scegli un reparto, scegli zona e posto: il posto si illumina nella scena. Conferma: nasce un cantiere, il costruttore risulta occupato.
3. Costruttori: con tutti occupati un nuovo acquisto o spostamento è rifiutato con il motivo.
4. Fine automatica dei lavori (anche con l'app chiusa): il reparto compare, il costruttore si libera, i reparti che dipendevano da lui si sbloccano.
5. Spostamento: "Sposta il reparto", scegli un posto libero; il reparto resta fermo fino alla fine, poi si sposta; nessun costo in MedlyPoints; sinergie aggiornate.
6. Potenziamento: requisiti e ore di Focus visibili; senza ore il pulsante è spento; con le ore parte il lavoro e si vede il tempo restante.
7. Riepilogo Focus e Turno: i punti coincidono con il saldo (nessuna differenza di 1 punto sul totale).
8. Utente senza profilo di gioco: nessun salto di livello, nessuna perdita di dati.
9. Medicina e Odontoiatria separatamente: tutti i principali del corso raggiungibili.

## C. Più dispositivi
1. Stesso account su due dispositivi: cantieri, acquisti e posizioni si sommano; nessun progetto perso.
2. Profilo pubblico: un amico vede solo reparti finiti, mai cantieri.

## D. Dispositivi veri (non provati qui)
Safari su iPhone e iPad: scena 3D, rotazione col dito, selettore dei posti, fogli, notifiche, installazione sulla Home. Prestazioni della scena con tutti i 22+ reparti.

## E. Prima di T (serve nuova autorizzazione)
Pubblicare l'app prima di T; poi Passo 3 di `docs/SEQUENZA-ATTIVAZIONE-PUNTI.md`.
