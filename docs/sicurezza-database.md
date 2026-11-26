# Controllo del database prima di aprire MedlyMate a molti studenti (26/11/2026)

Progetto Supabase `medlymate`. Controllato con gli avvisi di Supabase (sicurezza e prestazioni) e con prove
in transazioni annullate con utenti finti.

## Esito
- **RLS attiva su tutte le tabelle.** `avvisi_inviati` e `chiavi_push` non hanno regole apposta: le legge e scrive
  solo il server (funzione `avvisa-amici`), nessun utente le vede.
- **Nessuna funzione chiamabile senza accesso** (ruolo `anon`): tutte le funzioni dell'app richiedono l'accesso.
- **Le 17 funzioni segnalate** ("signed-in users can execute SECURITY DEFINER function") sono quelle che l'app deve
  chiamare. Ognuna lavora solo per l'utente che chiama (`auth.uid()`), ha `search_path` vuoto e dà agli altri solo
  dati di gioco:

| Funzione | Cosa fa | Limiti |
|---|---|---|
| `chiedi_amicizia`, `rispondi_amicizia`, `le_mie_amicizie` | amicizie per nome utente esatto | 30 richieste in attesa, 200 amici, niente ricerca |
| `nome_utente_libero` | "è libero?" mentre si sceglie il nome | dice solo sì o no |
| `classifica`, `classifica_settimana` | primi 51, amici o chi ha scelto di comparire | niente esami né ore |
| `mio_invito`, `chi_invita`, `usa_invito` | link d'invito | codici di 12 caratteri, non indovinabili |
| `aggiorna_presenza`, `amici_in_studio` | chi è in Focus adesso | solo studio o pausa e da quando, mai l'esame |
| `invita_a_studiare`, `inviti_studio_per_me` | inviti a studiare insieme | uno ogni 10 minuti per amico |
| `mio_bonus_insieme`, `mie_sessioni_insieme` | bonus e reparti speciali | calcolati dal database |
| `elimina_account` | elimina l'account e, a cascata, tutti i dati | solo il proprio, conferma scritta nell'app |
| `condividi_appelli`, `appelli_amici` | date degli appelli con gli amici | solo se lo studente lo sceglie, 200 date, solo amici |

- **Punti in classifica** calcolati dal database dai dati di studio (`privato.punti_base`), con tetti giornalieri:
  l'app non può gonfiarli.
- **Dimensioni**: il documento di ogni utente (`stato_utente`) ha un tetto di 1 MB. Niente file caricati: lo Storage
  non si usa (la cartella `materiali`, vuota e senza regole, si elimina dal pannello).
- **Notifiche**: al massimo 10 dispositivi iscritti per utente (aggiunto oggi) e un avviso ogni 30 minuti per coppia.
- **Indici** aggiunti oggi sulle chiavi esterne (`avvisi_inviati`, `inviti_studio`, `push_iscrizioni`) e sugli
  appelli condivisi.

## Da tenere d'occhio
- **Password già rubate**: Supabase la segnala spenta perché la sua è a pagamento; l'app fa lo stesso controllo da
  sé (`src/core/password.js`, Have I Been Pwned con k-anonimato).
- **Limiti di frequenza** (valutato il 26/11/2026): niente limite di chiamate al minuto. Le funzioni delicate hanno
  già un tetto (amicizie, inviti a studiare, notifiche, appelli condivisi, 1 MB di dati), e un limite su presenza in
  Focus o appelli condivisi farebbe perdere aggiornamenti veri fatti a pochi secondi di distanza. Se compare un
  abuso, si aggiunge un contatore per utente sulla funzione interessata.
- **Eliminazione dell'account** (26/11/2026): `elimina_account` e, a cascata, tutti i dati; il dispositivo si svuota.
- **Storage**: non si usa più. La cartella `materiali` (vuota, senza regole) si elimina dal pannello di Supabase:
  Storage › materiali › Delete bucket.
- **Piano gratuito**: 500 MB di database, 5 GB di traffico al mese. Lo Storage (1 GB) non si usa.
- `nome_utente_libero` permette di sapere se un nome utente esiste: voluto (serve a sceglierlo), i nomi utente
  non sono dati personali.
