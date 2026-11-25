# Brainstorming MedlyMate (25/11/2026)

Idee di Alfonso De Rosa più ricerca su app e guide allo studio. Le ricerche non hanno restituito thread di Reddit o di forum: le fonti sono app concorrenti, i loro blog e guide italiane allo studio (elenco in fondo). Ogni idea è legata ai dati che MedlyMate ha già, perché l'app calcola senza modelli di AI a pagamento.

## Le tre idee di partenza

### 1. Abitudini che prevedono la giornata (non le pause)
- **Fatto (25/11/2026)**: pranzo e cena abituali proposti in Oggi (`src/core/abitudini.js`). Restano da fare: ora d'inizio abituale ed esame preferito all'inizio.
- **Cosa impara**: a che ora inizi davvero a studiare (inizio delle sessioni Focus per giorno della settimana), quando pranzi e ceni (pause e pasti segnati in "Oggi cambia qualcosa?"), quale esame preferisci all'inizio (primo segmento delle sessioni), quanto dura di solito un tuo tratto di studio.
- **Cosa propone**: "Di solito il martedì inizi alle 9:30, non alle 8:00: sposto l'inizio?" oppure "Di solito pranzi alle 13:00: lo aggiungo a oggi?". Sempre come proposta da confermare (PRD §8.5), con il perché e i dati usati (PRD §8.6).
- **Cosa non fa**: non prevede né propone pause dentro lo studio. Pause e pasti restano decisi dallo studente; un pasto ricorrente si propone solo come impegno della giornata.
- **Dati già disponibili**: storico delle sessioni (`medlymate.sessioni`), eventi del giorno (`perGiorno`), blocchi fatti. Serve qualche settimana di dati: prima di 2–3 settimane non si propone nulla.

### 2. Focus come "mini app" della giornata
Fatto nel modulo Focus: si apre, si vede cosa studiare, si avvia, pausa e ripresa a mano, cambio materia senza perdere il tempo, chiusura e riapertura senza perdere niente, animazioni. Da aggiungere:
- **"Studia fino alle…"**: obiettivo per orario ("fino alle 12:30") oltre che per durata.
- **Pausa con nome**: "Pranzo" e "Cena" come tipi di pausa rapidi; finita la sessione diventano anche eventi di Oggi, così il piano del giorno si ricalcola.
- **Ritorno in un tocco**: notifica locale o pillola fissa che riporta alla sessione aperta (sulle app installate su iPhone le notifiche web esistono da iOS 16.4).

### 3. Semplificare le pagine (meno selettori)
- Profilo: le ore per giorno diventano una riga di 7 pulsanti +/– con un totale; le opzioni rare (preparazione prima della lezione, ore in sessione) vanno in "Altre impostazioni".
- Configurazione iniziale: valori predefiniti sensati, ogni passo con una sola domanda.
- Esami: "Personalizza" resta chiuso; la scelta del semestre sparisce quando il piano ufficiale lo dà con certezza.
- Regola generale: un selettore compare solo se cambia davvero il piano; il resto si deduce o si propone.

## Idee dalla ricerca, in ordine di priorità

| Idea | Perché | Con cosa si fa | Priorità |
|---|---|---|---|
| **Ricalibrare le ore sui dati reali** | Il carico ora è 15 h/CFU; le app migliori stimano dal ritmo dello studente | Pagine fatte e minuti registrati in Focus → pagine all'ora per esame → stima personale, mostrata accanto a quella standard e mai applicata senza conferma | Alta |
| **"Sono indietro": ridistribuire con anteprima** | Gli studenti apprezzano soprattutto poter ribilanciare il piano quando restano indietro (Blueprint) | Motore del piano (recuperi già sottratti dal residuo); serve la schermata "prima e dopo" con Conferma (PRD §8.4) | Alta |
| **Propedeuticità e pre-appelli** | Violare le propedeuticità può annullare un esame (Sapienza); i pre-appelli aiutano a portarsi avanti (WAU) | `piani.json` ha già le propedeuticità del 2° anno di Medicina: avviso in Esami se si sceglie un appello prima dell'esame richiesto | Alta |
| **Ripassi programmati** | Ripetizione dilazionata e ripassi automatici sono il cuore delle app per studenti di Medicina (PrepMed) | "Da ripassare" in Focus → blocchi di ripasso a 1, 3, 7 giorni (tipo `ripasso` già nel motore), proposti, non imposti | Media |
| **Settimana in breve** | Il tempo tracciato è ciò che gli studenti guardano di più, e le app gratuite spesso lo limitano | Domenica sera: studiato contro pianificato, materie, nessun giudizio (PRD §9.4) | Media |
| **Prontezza all'esame trasparente** | PRD §10: copertura, ripassi, tempo disponibile | Ore fatte sul fabbisogno, ripassi fatti, giorni rimasti; mai presentata come probabilità | Media |
| **Studio in compagnia silenzioso** | Responsabilità sociale (Flora, gruppi di studio di PrepMed) senza classifiche | Stanza Focus condivisa: si vede solo chi sta studiando e da quanto. Supabase Realtime nel piano gratuito, da verificare | Bassa |
| **Limitare il telefono** | Il motivo per cui Forest e Opal funzionano | Una PWA non può bloccare le altre app: si può solo tenere lo schermo acceso (già fatto) e suggerire "Non disturbare". Da dire chiaramente | Bassa |

## Cose da evitare (dalla ricerca)
- Molti abbandonano le app di studio entro una settimana: la prima sessione deve partire in due tocchi (Focus lo fa) e i promemoria devono essere pochi.
- Niente streak punitive o classifiche (PRD §9.4): la ricompensa resta il sigillo e il tempo registrato.
- Non promettere quello che una web app non può fare (bloccare app, notifiche certe su ogni telefono).

## Fonti
- Study Pulser (App Store): https://apps.apple.com/ee/app/studypulser/id6746382422
- PrepMed (App Store): https://apps.apple.com/ma/app/prepmed/id6744301587
- Blueprint, Med School Study Planner: https://blog.blueprintprep.com/medical/how-to-use-cram-fighters-mobile-app-to-manage-your-board-exam-study-schedules/
- Lecturio, strumenti per studenti di Medicina: https://www.lecturio.com/blog/medical/the-best-study-and-self-management-tools-for-medical-students/
- Confronto app timer di studio 2026: https://croclab.pages.dev/blog/best-study-timer-apps-2026/
- Alternative a Forest: https://dev.to/thedolceway/5-forest-app-alternatives-that-actually-help-you-focus-in-2026-2c62
- Studenti.it, metodo per il semestre filtro: https://www.studenti.it/come-superare-il-semestre-filtro-di-medicina-metodo-di-studio-settimana-per-settimana.html
- Peer4Med, come studiare Medicina: https://peer4med.it/blog/esami-universitari-medicina/come-studiare-medicina
- WAU, sessione d'esame: https://wauniversity.it/sessione-desame-universitario-scopri-tutto/
- Sapienza, memento del corso di Medicina e Chirurgia: https://elearning.uniroma1.it/pluginfile.php/1625607/mod_resource/content/1/MEMENTO%20CORSO%20MEDICINA%20E%20CHIRURGIA%20C_betav.pdf
