# Verifica reale di iscrizione e recupero password (prima del lancio)

Stato al 02/12/2026: **non verificato**. La configurazione SMTP (Gmail) è descritta in `README.md`, ma da questo ambiente
non si può leggere il pannello di Supabase né inviare email (il dominio di Supabase non è raggiungibile e la password
dell'app Gmail la conosce solo l'utente). Nessuna impostazione è stata cambiata.

## Cosa deve essere vero (pannello Supabase › Authentication)
1. **Emails › SMTP Settings**: Custom SMTP attivo (smtp.gmail.com, 587, password per le app di Google).
2. **Emails › Templates**: i quattro modelli in italiano di questa cartella.
3. **URL Configuration**: Site URL = `https://medlymate.vercel.app`; Redirect URLs contiene lo stesso indirizzo.
4. **Rate Limits › emails sent per hour**: non lasciare il valore di partenza (30) se si prevedono molte iscrizioni.

## Attenzione: la Preview
L'app manda `redirect_to = <indirizzo da cui si usa l'app>` (`app/src/dati/supabase.js`). Supabase accetta solo gli indirizzi
elencati in Redirect URLs: dalla Preview (`…vercel.app` di un branch) il link nell'email ricade sul Site URL, cioè sulla
**produzione**. Per provare il link sulla Preview bisogna aggiungere in Redirect URLs, solo per la prova, il suo indirizzo
(o `https://medlymate-git-integrazione-fase-c-alfonsoderosa333-1924.vercel.app/**`) e poi toglierlo. È una modifica al
progetto Supabase di produzione: va fatta solo con l'autorizzazione dell'utente.

## Prova da fare (circa 10 minuti, con un indirizzo che NON sia quello del team)
1. Apri l'app, scegli «Crea account», inserisci email e password nuove → deve comparire «controlla la posta».
2. Arriva «Conferma il tuo indirizzo per MedlyMate» (controlla anche spam). Tocca il link → l'app si apre e si entra.
3. Esci. «Password dimenticata» con la stessa email → arriva «Scegli una nuova password per MedlyMate».
4. Tocca il link → schermata «Nuova password» → scegli la password → si entra. Esci e rientra con la nuova.
5. Se qualcosa non arriva: Supabase › Logs › Auth, e le impostazioni di sicurezza dell'account Gmail.
6. Elimina l'account di prova da Profilo › Account (elimina_account).

Esito da annotare qui: data, indirizzo usato, passi 1–4 riusciti sì/no.
