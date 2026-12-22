# Prova dello script di attivazione dei punti (T = 1 dicembre 2026)

Script: `supabase/proposte/attivazione-punti-2026-12-01.sql` e `-rollback.sql`. **Non applicati** al database di produzione.

## Ambiente
PostgreSQL 16.15 locale (cartella dati in `/var/lib/postgresql/`, ruolo `postgres`), solo socket. Tabelle di `base-locale.sql`, poi `punti_focus.sql`
(dormiente), poi lo script. Gli oggetti e lo script appartengono a un ruolo non superutente. Prova del 22/12/2026: la «settimana» è 21–27/12
(dati il 21 e il 22).

## Dati finti (sessioni dal 2/11 al 22/12, tutte alle 9:00 e dopo, quindi sovrapposte tra amici)
| Utente | Giorni | Focus al giorno | Sessioni del piano | Premi dichiarati |
|---|---|---|---|---|
| regolare | lun–ven | 2 × 50 min | 1 | 110 |
| leggero | lun, gio | 1 × 30 min | 0 | 35 |
| intenso | tutti | 3 × 100 min | 3 | 270 |

Il regolare è amico degli altri due. La copia dei premi esisteva già, con una riga vecchia del regolare.

## Prima e dopo
| Utente | Punti prima | Dopo | (storici + Focus) | Livello | Premi | Dopo il rollback (punti / livello / premi) |
|---|---|---|---|---|---|---|
| regolare | 1923 | 1562 | 1029 + 533 | 10 → 8 | 110 → 0 | 1923 / 10 / 110 |
| leggero | 365 | 258 | 198 + 60 | 2 → 2 | 35 → 0 | 365 / 2 / 35 |
| intenso | 6102 | 5516 | 3316 + 2200 | 31 → 28 | 270 → 0 | 6102 / 31 / 270 |

Classifica della settimana (`classifica_settimana('tutti')`):

| Posto | Prima | Dopo | Dopo il rollback |
|---|---|---|---|
| 1 | intenso 232 | intenso 200 | intenso 232 |
| 2 | regolare 98 | regolare 66 | regolare 98 |
| 3 | leggero 22 | leggero 10 | leggero 22 |

**I punti e i livelli scendono.** Non è solo effetto dei premi: dal 1 dicembre valgono solo i minuti di Focus (1 punto ogni 3), senza sessioni del
piano, giorni con studio e bonus insieme.

## Controlli riusciti
- Bonus «studio insieme»: conta solo fino al 30/11 (regolare 84 di 148, leggero 18 di 30, intenso 126 di 222); nella settimana vale 0.
- `punti_focus` in SQL uguale a `src/core/puntifocus.js` sui tre utenti (533, 60, 2200).
- Copia: la riga vecchia resta com'era, se ne aggiunge una per utente.
- Seconda esecuzione rifiutata («già attivi»); dopo il rollback ancora rifiutata («già eseguita una volta»). Per rifarla va cancellata a mano la riga
  in `privato.attivazioni_punti`.
- Dopo l'attivazione un salvataggio dell'app con 9999 punti non ridà premi.
- Errore forzato a metà script (al passo dell'attivazione): premi, T, copia e segno invariati.
- Rollback: punti, premi, livelli e classifica identici a prima; T di nuovo NULL; una seconda esecuzione non cambia nulla.

## Rischi e limiti
- **Non verificato sul database reale**: versione 17 di Supabase, proprietario delle tabelle, RLS, vincoli, dati e premi di oggi, `apply_migration`,
  salvataggi contemporanei degli utenti (il blocco su `giocatori` non è stato provato sotto carico).
- **Il rollback non riporta indietro l'app**: `app/src/dati/gioco.js` usa il 1 dicembre anche se il database restituisce NULL.
- **Premi fragili dopo il rollback** (e già oggi, con T NULL): al salvataggio successivo il trigger li ricava dal totale che l'app dichiara. Prova: con
  100 punti dichiarati i premi tornano 0. La copia resta e si può rieseguire il rollback.
- `punti_storici` e `punti_focus` restano valorizzati dopo il rollback: l'app li legge dal profilo e può mostrare un totale diverso dal database.
- Se oggi un punteggio salvato è più vecchio del ricalcolo, dopo il rollback vale il ricalcolo, non il numero salvato (resta nella copia).
- Effetto del calo di livello su stadio dell'ospedale e reparti speciali nell'app: non provato.
- Prima di applicarlo: leggere punti, premi e livelli reali e confrontarli con la tabella `privato.backup_premi_2026_12` dopo.
