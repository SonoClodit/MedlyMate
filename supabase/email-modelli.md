# Modelli email in italiano (Supabase → Authentication → Emails → Templates)

## Confirm sign up

Oggetto:

    Conferma il tuo account MedlyMate

Testo (HTML):

```html
<h2>Benvenuto in MedlyMate</h2>
<p>Per attivare il tuo account conferma questo indirizzo email:</p>
<p><a href="{{ .ConfirmationURL }}">Conferma l’email</a></p>
<p>Se non hai creato tu un account MedlyMate, ignora questa email.</p>
```

## Reset password

Oggetto:

    Scegli una nuova password per MedlyMate

Testo (HTML):

```html
<h2>Nuova password</h2>
<p>Hai chiesto di cambiare la password del tuo account MedlyMate. Apri questo link per sceglierne una nuova:</p>
<p><a href="{{ .ConfirmationURL }}">Scegli una nuova password</a></p>
<p>Se non l’hai chiesto tu, ignora questa email: la password resta quella di prima.</p>
```

## Change email address (se serve)

Oggetto:

    Conferma il nuovo indirizzo email

Testo (HTML):

```html
<p>Conferma il nuovo indirizzo email del tuo account MedlyMate:</p>
<p><a href="{{ .ConfirmationURL }}">Conferma il nuovo indirizzo</a></p>
```
