# Community: prove su due dispositivi reali

Da questo ambiente i WebSocket di Supabase non passano dal proxy, quindi tempo reale, notifiche push e sincronizzazione
delle stanze non sono verificabili qui. Servono due dispositivi con due account amici tra loro (A = host, B = partecipante),
meglio un iPhone con l'app sulla Home e un iPad o un computer.

## Prima di cominciare
- [ ] A e B sono amici (richiesta, accettazione) e hanno entrambi un profilo di gioco.
- [ ] Notifiche attive su entrambi (su iPhone/iPad solo dall'icona sulla Home).
- [ ] Community: A e B vedono "1 amico" e il proprio nome in intestazione.

## Stanza di studio
- [ ] A: Community › Insieme › "Apri una stanza": si apre la sala d'attesa in Focus.
- [ ] B: vede la stanza di A in Community › Insieme (entro 4 s, o subito con il tempo reale) e riceve la notifica d'invito.
- [ ] B: "Entra" (stanza aperta agli amici) oppure "Chiedi di entrare" (solo su invito); A accetta dalla sala d'attesa.
- [ ] Entrambi vedono l'ospedale di chi c'è e la fila dei presenti; chi entra compare con "X è entrato".
- [ ] A: "Inizia per tutti": la sessione parte su entrambi con lo stesso tempo (scarto massimo 1–2 s).
- [ ] A: pausa e ripresa valgono per tutti. B: "Proponi pausa": A vede "B propone una pausa", con notifica se l'app è chiusa; "Metti in pausa" / "Non ora".
- [ ] B: "Termina" chiude solo la sua sessione e resta nella stanza. B: "Esci dalla stanza e continua da solo".
- [ ] Durante la sessione A e B: "Invita" in alto apre l'elenco degli amici; anche B (che non guida) può invitare C, e l'avviso di C dice chi ha invitato.
- [ ] C ha il check-in aperto quando arriva l'invito: l'avviso compare appena lo chiude. "No, grazie" toglie l'invito.
- [ ] "Esci" in alto: una sola finestra con continua da solo, termina ed esci e, per chi guida, chiudi la stanza per tutti.
- [ ] A: termina per tutti; se A esce, la guida passa a chi è entrato prima; da soli la stanza si chiude.
- [ ] Chiudere e riaprire l'app su B durante la sessione: il tempo è corretto; oltre 15 minuti di assenza compare "Stavi studiando?".
- [ ] Studio insieme almeno 25 minuti: i MedlyPoints bonus (10%) compaiono, e contano per i reparti speciali.

## Link e inviti
- [ ] "Invita un amico": QR e link; aprendo il link `?invito=codice` da un account nuovo con profilo si diventa amici subito.
- [ ] Notifica di invito a una stanza: toccandola con l'app chiusa si entra in Focus nella stanza (`?stanza=`).
- [ ] Notifica di richiesta di amicizia e di amicizia accettata.

## Amici e classifica
- [ ] "Aggiungi un amico" per nome utente esatto; accetta, rifiuta, annulla una richiesta inviata.
- [ ] Ospedale di un amico in 3D; "Togli dagli amici" con conferma; segnala un nome.
- [ ] Classifica Amici / Tutti e Questa settimana / Sempre; la settimana riparte da lunedì.
- [ ] "Quando studi": spegnendo la visibilità, l'altro non vede più che sei in Focus.

## Aspetto
- [ ] iPhone, iPad verticale e orizzontale, computer: schede Insieme / Classifica / Amici sotto 1180 px, tutto in due colonne da 1180 px.
- [ ] Tema chiaro e scuro; con "Riduci movimento" niente pulsazioni nei pallini "in Focus".
