# Rapporto di rilascio: versione candidata

Branch `integrazione-fase-c`. **T è NULL**, nessuna attivazione dei nuovi MedlyPoints, nessun reset o ricalcolo dei dati, nessuna nuova migrazione, nessun merge e nessun deploy in produzione. Funzioni congelate: in questa fase solo correzioni.

Convenzione: **ESEGUITO** = girato davvero (Chromium emulato con Supabase simulato, oppure `node --test`). **SIMULATO** = emulato o con dati finti. **NON ESEGUIBILE** = non provato.

## 1. Funzioni completate
Nel branch rispetto a produzione (tutte dormienti finché T è NULL):
- Nuovi MedlyPoints: 1 punto ogni 3 minuti effettivi di Focus, 200 punti per livello. Migrazione già applicata in modo dormiente il 03/12/2026 (vedi `docs/SEQUENZA-ATTIVAZIONE-PUNTI.md`).
- Hospital Builder: saldo Focus, costruttori `[1,2,2,3,3,4]`, cantieri a tempo, potenziamenti (5 + 2,5 × stadio ore di Focus), sinergie −10% (max −30%), spostamenti e progetti senza punti.
- Piazzamento libero sul terreno (fantasma valido/non valido, trascinamento, spostamento, sentieri, reparti speciali), unione deterministica tra dispositivi con avvisi espliciti, "Scegli tu dove".
- Con T NULL l'interfaccia resta quella di oggi.

## 2. Bug corretti in questa fase
1. **Uscita dall'account senza rete o con modifiche non salvate** cancellava dal dispositivo dati non ancora caricati. Ora `esci()` prova a sincronizzare; se fallisce resta nell'account e mostra "Alcune modifiche non sono ancora nel tuo account" con "Riprova" ed "Esci comunque".
2. **Ospedale di un amico**: id di reparti ostili o inesistenti nel profilo pubblico ora filtrati (`statoDaProfilo`).
3. **"Scegli tu dove" rifiutato** con reparto in cantiere ("Il reparto è in lavori"): ora funziona e il cantiere resta intatto.
4. Avviso di uscita: bordo e posizione corretti (non finiva sotto la barra).
5. Test aggiunti: `test/copertura-placement.test.js` (4) più uno in `test/conflitti.test.js`.

## 3. Test superati e falliti
| Prova | Esito | Natura |
|---|---|---|
| `npm test` | **769/769** | ESEGUITO |
| `npm run build --prefix app` | riuscita | ESEGUITO |
| Collaudo Focus (`collaudo-focus.mjs`): sessione salvata, ripresa dopo ricaricamento, conferma "15 min in 2 tratti" (20 min di pausa esclusi), storico 15 min, fatti 15 min, nessuna sessione aperta, stato inviato all'account | **9/9** su desktop, iPad, iPhone | ESEGUITO (Chromium emulato, server simulato; timestamp della sessione riscritti nel dispositivo, non un'attesa reale) |
| Collaudo account (`collaudo-account.mjs`) | 10/10 | ESEGUITO (simulato) |
| Collaudo auth (`collaudo-auth.mjs`) | 14/14 | ESEGUITO (simulato) |
| Accessibilità axe + overflow, 8 viste × 3 larghezze (`collaudo-a11y.mjs`) | 0 violazioni | ESEGUITO |
| Collaudi placement, sync a due dispositivi, 42 reparti | vedi sezione 3b | ESEGUITO |

Falliti: nessuno nell'ultima esecuzione. Durante lo sviluppo del collaudo Focus un controllo falliva per un artefatto dell'orologio finto di Playwright (animazioni congelate), non per un difetto dell'app: riscritto con orologio reale.

## 3b. Collaudi del piazzamento (rieseguiti)
Rieseguiti su desktop, iPad e iPhone emulati (ESEGUITO, Chromium, server simulato). Controlli passati per formato: piazzamento 20/21/21, sincronizzazione a due dispositivi 12/12/12, 42 reparti 3/3/3. Zero esiti FAIL (verificato in modo esplicito su iPhone; sugli altri formati contati solo i PASS). Alcune richieste verso Supabase reale sono state rifiutate dal proxy (403) durante le prove: nessun effetto sui risultati, tutte le prove usano il server simulato.

## 4. Test non eseguibili
- **Safari, iPhone e iPad reali**: non disponibili. "iPhone"/"iPad" nei test sono emulazioni Chromium. Tocco reale, pinch iOS, barra dinamica, PWA da Home, notifiche push iOS: **non verificati**.
- **Prestazioni su telefono**: misure solo su GL software; con 42 reparti circa 520–690 draw call e 125–175k triangoli per fotogramma. Fluidità reale non nota.
- **Stanze e tempo reale (WebSocket)**: il proxy non li passa; da provare sui dispositivi.
- **Email reali e Supabase Auth reale** (registrazione, conferma, recupero password): provati solo con server simulato.
- **Concorrenza reale** con due sessioni autenticate contro il server: provata solo a livello di motore e con secondo dispositivo simulato.
- **Preview**: la Preview Vercel `dpl_4Q845ZriQejzFHg119FrsdzzRv9K` è READY e costruita dal commit `7be968a` (stesso SHA del codice provato), alias `medlymate-git-integrazione-fase-c-alfonsoderosa333-1924.vercel.app`. READY prova solo che la build è riuscita: i collaudi sopra sono stati fatti sulla build locale dello stesso codice, non sulla Preview (dominio non raggiungibile da qui). I commit successivi a `7be968a` toccano solo questo documento, non il codice dell'app.
- **Validazione lato server**: non esiste ancora, quindi non provata.

## 5. Problemi residui bloccanti
Nessuno trovato per il rilascio con T NULL.
Prima di **attivare T** pesa un fatto: acquisti, saldo, cantieri e posizioni sono decisi dal client e non validati dal server (vedi 6.1).

## 6. Problemi non bloccanti
1. **Economia non validata dal server.** Chi modifica il client può scriversi acquisti, posizioni o cantieri falsi. Effetto: solo cosmetico sul profilo pubblico (`giocatori.reparti`/`stadio`). I punti sono calcolati dal database e limitati, ma falsificabili entro i tetti scrivendo dati di studio finti. Proposta in `docs/PROPOSTA-VALIDAZIONE-SERVER.md`.
2. `giocatori.reparti`/`stadio` senza controllo di forma nel database.
3. `invia-programmate` confronta il segreto senza confronto a tempo costante.
4. Protezione contro le password trapelate di Supabase disattivata (a pagamento); resta il controllo lato app con Have I Been Pwned.
5. Estensione `pg_net` nello schema `public`.
6. Nessun avviso dedicato per sessione scaduta: l'app resta utilizzabile offline e ritenta la sincronia.
7. Prestazioni con 42 reparti da ottimizzare (fusione mesh, livelli di dettaglio).
8. Ospedale degli amici sul piano regolatore, non sulle posizioni reali (serve `giocatori.mappa`).
9. Rifiniture UX dei gruppi C–F di `docs/UX_AUDIT.md` (tablet, animazioni, testi): aperte, rinviate per il congelamento.

## 7. Modifiche al database necessarie
Per rilasciare con T NULL: **nessuna** (la migrazione dormiente è già applicata il 03/12/2026).
Facoltative, **non applicate**, da autorizzare:
- Validazione dei reparti e dello stadio dichiarati (CHECK o trigger) e, per la sicurezza dell'economia, funzione/Edge Function `ospedale-scrivi` come da proposta.
- Colonna `giocatori.mappa` per mostrare agli amici le posizioni vere.
- Confronto a tempo costante del segreto in `invia-programmate`; spostare `pg_net` fuori da `public`.

## 8. Procedura completa di rilascio
Da eseguire solo dopo tua autorizzazione separata.
1. Verifica: nessuna modifica non committata; `HEAD` di `integrazione-fase-c` uguale al `githubCommitSha` della Preview Vercel READY; `npm test` e build verdi.
2. Prova a mano della Preview su iPhone e iPad reali (accesso, Focus, Hospital con T NULL, uscita/rientro, installazione dalla Home, notifiche).
3. Copia dei valori utente (`punti`, `premi`, `livello`, `reparti`) per il confronto.
4. Merge del branch in quello di produzione impostato in Vercel; la pubblicazione parte dal push.
5. Controllo post-deploy: deployment READY con lo SHA atteso, accesso, sincronia, nessun errore nei log; T ancora NULL (`select privato.attivazione_focus()` → NULL).
6. Monitoraggio 48 ore: punti mai inferiori alla copia, log del database senza errori.
7. Rollback applicativo: promuovere di nuovo il deployment precedente (Vercel); database: `supabase/proposte/punti_focus_rollback.sql` (solo se T è stato attivato).

## 9. Procedura di attivazione dei nuovi MedlyPoints
Separata dal rilascio, con autorizzazione esplicita e a orario tranquillo (dettaglio: `docs/SEQUENZA-ATTIVAZIONE-PUNTI.md`).
1. Prerequisito: app di questa versione già in produzione e funzionante con T NULL; migrazione dormiente già applicata (verificata il 03/12/2026).
2. (Consigliato prima di T) decidere sulla validazione server dell'economia (6.1).
3. Rilettura e copia dei punti per utente.
4. `select privato.attiva_punti_focus();` (ruolo postgres): T = mezzanotte italiana del giorno dopo; i punti attuali diventano storici, nessun reset.
5. Verifiche: T futuro; `punti = punti_storici`, `punti_focus = 0` per tutti; livelli e reparti uguali alla copia (unica differenza ammessa: +2 del bonus "studio insieme", mai una perdita).
6. Il giorno dopo T: sessione di prova (1 punto ogni 3 minuti, 9 minuti = 0, sessioni sovrapposte contate una volta); i reparti già costruiti hanno costo 0; classifica settimanale coerente.
7. Monitoraggio 48 ore. Rollback con `punti_focus_rollback.sql`: nessun dato cancellato, i punti non scendono sotto gli storici.
