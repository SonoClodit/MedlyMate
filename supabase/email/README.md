# Email di MedlyMate (conferma, nuova password)

**Configurazione attuale (28/11/2026): SMTP di Gmail** con l'indirizzo dell'app (`medlymate.app@gmail.com`), perché
Brevo rifiutava un mittente Gmail senza dominio proprio. In Supabase › Authentication › Emails › SMTP Settings:
host `smtp.gmail.com`, porta `587`, utente l'indirizzo Gmail, password = una "password per le app" di Google
(richiede la verifica in due passaggi; si crea in Account Google › Sicurezza). Limite di Gmail: circa 500 email al
giorno. La password la conosce solo l'utente: mai nel codice, mai in chat. I modelli in italiano (sezione 3) valgono
uguali. La guida Brevo qui sotto resta per un eventuale dominio proprio.

Il servizio email di prova di Supabase manda solo agli indirizzi del team e pochi messaggi l'ora: i colleghi non
riceverebbero la conferma dell'iscrizione. Si passa a **Brevo**, gratuito (300 email al giorno, senza carta), con la
sua guida ufficiale per Supabase: https://developers.brevo.com/docs/supabase-smtp-integration

La password SMTP si inserisce solo nel pannello di Supabase: non va scritta qui, né in chat, né nel codice.

## 1. Brevo (una volta)
1. Crea un account gratuito su brevo.com con l'indirizzo che vuoi usare come mittente.
2. Senders, domains & dedicated IPs › Senders › aggiungi e conferma il mittente (es. l'indirizzo dell'account,
   nome "MedlyMate"). Senza un dominio proprio va bene; con un dominio (DKIM) le email finiscono meno nello spam.
3. SMTP & API › SMTP › "Generate a new SMTP key": copiala solo nel passo 2 qui sotto.

## 2. Supabase (progetto medlymate)
Authentication › Emails › SMTP Settings › Enable custom SMTP:
- Sender email: il mittente confermato su Brevo · Sender name: MedlyMate
- Host: `smtp-relay.brevo.com` · Port: `587`
- Username: il login SMTP mostrato da Brevo nella pagina SMTP · Password: la chiave SMTP appena creata
- Save changes. Poi Authentication › Rate Limits: "emails sent per hour" alzabile (con SMTP proprio parte da 30).

Authentication › URL Configuration: Site URL e Redirect URL = `https://medlymate.vercel.app`.

## 3. Testi in italiano
Authentication › Emails › Templates: incolla il contenuto dei file di questa cartella.
| Modello di Supabase | File | Oggetto |
|---|---|---|
| Confirm signup | `conferma-iscrizione.html` | Conferma il tuo indirizzo per MedlyMate |
| Reset password | `nuova-password.html` | Scegli una nuova password per MedlyMate |
| Change email address | `cambio-email.html` | Conferma il nuovo indirizzo per MedlyMate |
| Magic link | `link-accesso.html` | Il tuo link per entrare in MedlyMate |

## 4. Prova
Iscriviti con un indirizzo che non è del team: deve arrivare "Conferma il tuo indirizzo" da MedlyMate. Se non arriva,
guarda Brevo › Transactional › Logs e la cartella spam.

Alternativa senza email: Authentication › Providers › Email › togli "Confirm email" (ci si iscrive subito, ma chiunque
può usare un indirizzo non suo e il recupero password continua a servire le email).
