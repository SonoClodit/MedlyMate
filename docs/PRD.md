# MEDLYMATE — Product Requirements Document (PRD)

Versione: 1.0 · Stato: Specifica funzionale definitiva · Categoria: AI Study Companion / Academic Productivity
Piattaforme: Web responsive, PWA-ready · Target principale: studenti universitari, con particolare attenzione agli studenti di Medicina.

Ricevuto il 24/11/2026. Testo dell'utente, riportato senza modifiche di contenuto. Le decisioni prese su questo documento
(conflitti con regole o scelte già approvate) sono in fondo, nella sezione "Note di adozione".

---

## 1. Visione del prodotto

### 1.1 Cos'è MedlyMate
MedlyMate è un AI Study Companion progettato per accompagnare lo studente durante l'intero percorso universitario.

Non deve essere semplicemente un calendario, un timer o un chatbot. Deve diventare un sistema personale che comprende:
- Gli esami da preparare.
- Il programma da completare.
- Le abitudini e i ritmi di studio.
- Il tempo realmente dedicato a ogni materia.
- I progressi e le difficoltà.
- Le attività ancora da completare.
- Le priorità accademiche.

Sulla base di queste informazioni, MedlyMate aiuta lo studente a organizzare la giornata, mantenere la concentrazione, monitorare i progressi e adattare il piano di studio.

### 1.2 Mission
Trasformare l'organizzazione dello studio universitario da un'attività manuale e stressante in un processo intelligente, dinamico e personalizzato.

### 1.3 Promessa del prodotto
Plan smarter. Focus deeper. Learn better.

MedlyMate deve permettere allo studente di:
1. Aprire l'app e capire immediatamente cosa fare.
2. Iniziare a studiare senza dover organizzare continuamente la giornata.
3. Registrare automaticamente il lavoro realmente svolto.
4. Comprendere i propri progressi.
5. Ricevere suggerimenti intelligenti e realistici.
6. Arrivare agli esami con una preparazione monitorabile.

### 1.4 Principi fondamentali
1. Student-first: l'app si adatta allo studente, non il contrario.
2. Focus-first: la concentrazione è il centro dell'esperienza.
3. AI as a Copilot: l'AI assiste e anticipa, ma non prende decisioni importanti senza autorizzazione.
4. Real progress over planned progress: distinguere sempre ciò che era programmato da ciò che è stato effettivamente svolto.
5. Flexible productivity: niente pause obbligatorie o cicli imposti.
6. Clarity over complexity: dashboard ricca, ma mai caotica.
7. Continuous learning: ogni sessione contribuisce a migliorare la comprensione del percorso dello studente.

---

## 2. Target e utenti

### 2.1 Target principale
Studenti universitari che devono gestire:
- Più esami contemporaneamente.
- Programmi di studio articolati.
- Materiale didattico consistente.
- Scadenze e lezioni.
- Ripetizioni e consolidamento.
- Periodi di studio intensivo.

### 2.2 Persona di riferimento
Studente universitario di Medicina. Ha:
- Numerose materie.
- Programmi suddivisi in argomenti e sottoargomenti.
- Esami con CFU e date differenti.
- Necessità di alternare studio nuovo e ripasso.
- Difficoltà nel valutare realisticamente il tempo necessario.
- Necessità di monitorare l'effettivo completamento del programma.

L'architettura deve essere flessibile e riutilizzabile anche per altri corsi universitari.

---

## 3. Architettura generale dell'app

### 3.1 Navigazione principale
La navigazione deve essere semplice e composta da quattro aree principali.

**1. Oggi** — Dashboard personale con:
- Saluto e riepilogo.
- Prossimi esami.
- Attività prioritarie.
- Timeline giornaliera.
- Progresso.
- Suggerimenti AI.
- Accesso immediato a Focus.

**2. Planner** — Centro di organizzazione accademica:
- Calendario.
- Esami.
- Materie.
- Programmi e argomenti.
- Attività.
- Ripassi.
- Quiz.
- Materiali didattici.
- Pianificazione intelligente.

Il Learning è integrato qui. Non deve esistere una sezione separata che obblighi lo studente a passare continuamente da un ambiente all'altro.

**3. Focus** — Ambiente immersivo dedicato allo studio. Deve avere una propria interfaccia, una propria gerarchia visiva e una navigazione ridotta al minimo.

**4. AI Mate** — Companion conversazionale:
- Domande sul programma.
- Analisi dei progressi.
- Suggerimenti.
- Pianificazione.
- Modifica delle attività.
- Supporto allo studio.
- Consultazione delle informazioni accademiche personali.

Statistiche, profilo, impostazioni e notifiche saranno raggiungibili da elementi contestuali, senza aggiungere ulteriori voci alla navigazione principale.

### 3.2 Regole di navigazione
- Focus deve essere sempre facilmente raggiungibile.
- Una sessione Focus attiva deve rimanere accessibile da qualsiasi pagina.
- Il cambio pagina non deve interrompere una sessione.
- La navigazione deve mantenere il contesto.
- Le funzioni di apprendimento devono essere raggiungibili direttamente dalla materia, dall'argomento o dall'attività interessata.
- Evitare schermate intermedie e selettori non necessari.

---

## 4. Design System e identità visiva

### 4.1 Direzione artistica
MedlyMate deve avere un'estetica premium, contemporanea e riconoscibile.

Riferimenti stilistici:
- Modern editorial design.
- Premium minimalism.
- Glassmorphism controllato.
- Gradienti morbidi.
- Superfici stratificate.
- Microinterazioni.
- Grafici e visualizzazioni dinamiche.
- Tipografia moderna.

L'interfaccia deve sembrare un prodotto tecnologico di fascia alta, non un semplice gestionale universitario.

### 4.2 Palette di riferimento
Identità Emerald / Dark Green.

| Colore | Codice | Utilizzo |
|---|---|---|
| Deep Forest | #10271F | Superfici scure principali |
| Emerald | #18A66B | Azioni primarie e accenti |
| Mint | #A4E8C4 | Evidenziazioni e progressi |
| Soft Sage | #DDEBE2 | Superfici secondarie |
| Warm White | #F7F8F5 | Background light |
| Charcoal | #171C19 | Testi e superfici dark |

Il verde non deve essere utilizzato indiscriminatamente. Deve convivere con superfici neutre e contrasti ben calibrati.

### 4.3 Temi
Tre modalità:
- Light.
- Dark.
- System.

Le due modalità devono essere progettate separatamente, non ottenute semplicemente invertendo i colori.

### 4.4 Componenti visuali
Creare un design system riutilizzabile composto da:
- Card adattive.
- Progress ring.
- Progress bar.
- Timeline.
- Grafici.
- Badge.
- Chips.
- Tooltip.
- Modali.
- Bottom sheet.
- Toast.
- Skeleton loading.
- Empty states.
- Stati di caricamento.
- Indicatori di attività.
- Animazioni di transizione.

### 4.5 Animazioni
Le animazioni devono contribuire alla percezione di qualità. Prevedere:
- Transizioni fluide tra pagine.
- Apertura e chiusura delle card.
- Progress ring animati.
- Feedback al completamento delle attività.
- Transizioni degli stati Focus.
- Microanimazioni sui pulsanti.
- Animazioni di caricamento.
- Feedback visivo per XP e achievement.

Le animazioni devono essere rapide, eleganti e non ostacolare l'utilizzo.
Prevedere supporto per reduced motion e dispositivi meno performanti.

### 4.6 Responsive design
L'interfaccia deve adattarsi a smartphone, tablet e desktop.

**Smartphone**
- Navigazione compatta.
- Contenuti prioritariamente verticali.
- Azioni principali facilmente raggiungibili.
- Focus a schermo intero.

**Tablet**
- Sfruttamento intelligente dello spazio.
- Dashboard con sezioni affiancate.
- Planner con calendario e pannello dettagli.
- Focus immersivo.

**Desktop**
- Sidebar persistente.
- Dashboard a più colonne.
- Planner con visualizzazione estesa.
- Pannelli contestuali.
- Focus a schermo intero, senza elementi superflui.

Non limitarsi a ingrandire la versione mobile: progettare layout specifici per i diversi breakpoint.

---

## 5. Modulo Oggi — Dashboard

### 5.1 Obiettivo
Rispondere immediatamente a tre domande:
1. Cosa devo fare oggi?
2. A che punto sono?
3. Qual è la prossima cosa da fare?

### 5.2 Struttura

**A. Header personale**
- Saluto dinamico.
- Data.
- Avatar.
- Notifiche.
- Accesso alle impostazioni.

**B. Exam Overview** — Visualizzazione dei prossimi esami:
- Nome esame.
- Data.
- Countdown.
- Avanzamento del programma.
- Priorità.

La card principale deve evidenziare l'esame più rilevante, non necessariamente quello cronologicamente più vicino.

**C. Daily Progress** — Riepilogo della giornata:
- Tempo di studio effettivo.
- Attività completate.
- Argomenti completati.
- Progresso rispetto al piano.
- XP guadagnati.

Distinguere chiaramente tempo pianificato e tempo realmente registrato.

**D. What's Next?** — Elemento centrale della dashboard. MedlyMate propone la prossima attività consigliata.

Visualizza:
- Materia.
- Argomento.
- Attività.
- Tempo stimato.
- Motivazione del suggerimento.
- Pulsante Start Focus.

La proposta deve considerare:
- Priorità degli esami.
- Tempo disponibile.
- Attività incomplete.
- Velocità di studio individuale.
- Necessità di ripasso.
- Progressi effettivi.

**E. Daily Timeline** — Timeline delle attività giornaliere:
- Lezioni.
- Studio.
- Attività personali.
- Sessioni completate.
- Sessioni in corso.
- Attività pianificate.
- Attività non completate.

Le attività devono avere stati visivamente distinguibili.

**F. AI Insights** — Piccolo spazio dedicato ai suggerimenti contestuali. Esempi:
- "Anatomia richiede mediamente più tempo del previsto."
- "Hai completato il 70% del programma pianificato."
- "Conviene anticipare il ripasso di neuroanatomia."

Non mostrare troppi suggerimenti contemporaneamente.

**G. Quick Actions**
- Avvia Focus.
- Aggiungi attività.
- Registra un ripasso.
- Visualizza Planner.

### 5.3 Requisiti funzionali
- La dashboard deve aggiornarsi quando una sessione Focus termina.
- Il progresso deve derivare dai dati effettivamente registrati.
- Le attività devono essere modificabili.
- L'AI deve motivare i suggerimenti.
- L'utente deve poter ignorare o modificare una raccomandazione.
- La dashboard deve adattarsi alla quantità di informazioni disponibili.

---

## 6. Modulo Planner — Centro accademico

### 6.1 Obiettivo
Gestire tutto il percorso universitario in un unico ambiente.
Il Planner integra organizzazione, apprendimento e preparazione agli esami.

### 6.2 Struttura del Planner

**A. Calendar**

Visualizzazioni:
- Giorno.
- Settimana.
- Mese.
- Lista attività.

Gestione di:
- Lezioni.
- Sessioni di studio.
- Esami.
- Scadenze.
- Ripassi.
- Attività personali.

**B. Exams** — Ogni esame deve avere una scheda dedicata. Informazioni:
- Nome.
- Data.
- CFU.
- Priorità.
- Stato.
- Programma.
- Materiali.
- Tempo disponibile.
- Progresso.
- Livello di preparazione.

**C. Subjects** — Ogni materia deve essere collegata agli esami e alle attività pertinenti. Informazioni:
- Nome.
- Colore identificativo.
- Esami collegati.
- Programma.
- Argomenti.
- Tempo totale studiato.
- Velocità di completamento.
- Progressi.
- Argomenti da consolidare.

**D. Syllabus Management** — Struttura gerarchica: Esame → Materia/Modulo → Argomento → Sottoargomento.

Ogni elemento deve poter avere:
- Nome.
- Descrizione.
- Pagine o quantità di materiale.
- Stato di apprendimento.
- Priorità.
- Tempo stimato.
- Tempo effettivo.
- Note.
- Materiali associati.

Stati:
- Da iniziare.
- In corso.
- Da consolidare.
- Completato.
- Padroneggiato.

Lo stato "completato" non deve essere confuso con "padroneggiato".

**E. Activities** — Ogni attività deve contenere:
- Titolo.
- Materia.
- Argomento.
- Tipo di attività.
- Data prevista.
- Durata stimata.
- Priorità.
- Stato.
- Eventuali materiali.
- Collegamento a Focus.

Tipologie:
- Studio nuovo.
- Ripasso.
- Active Recall.
- Flashcard.
- Quiz.
- Simulazione.
- Lettura.
- Attività personalizzata.

**F. Learning integrato** — Il Learning non è una sezione indipendente: è una serie di strumenti contestuali disponibili nel Planner.

Funzionalità previste:
- Flashcard.
- Quiz.
- Active Recall.
- Ripetizione dilazionata.
- Ripasso programmato.
- Domande generate da materiali.
- Simulazioni d'esame.
- Rilevamento degli argomenti deboli.

Ogni attività di apprendimento deve essere collegata a un argomento del programma.
Esempio: Esame di Anatomia → Sistema nervoso → Midollo spinale → Quiz di verifica.

I risultati devono aggiornare il profilo di apprendimento e le informazioni sull'argomento.

**G. Material Library** — Archivio dei materiali:
- PDF.
- Slide.
- Appunti.
- Documenti.
- Materiali personali.

I materiali possono essere collegati a materie, esami e argomenti.
In una fase successiva, l'AI potrà analizzarli e generare domande, riassunti e flashcard.

---

## 7. Modulo Focus — Esperienza immersiva

### 7.1 Priorità assoluta
Focus è il cuore di MedlyMate.
Deve sembrare quasi un'app separata, con un'identità visiva e un'esperienza dedicata.
Quando lo studente entra in Focus, deve percepire un cambiamento netto rispetto alla dashboard.

### 7.2 Principi
- Nessuna distrazione inutile.
- Timer sempre visibile.
- Controlli essenziali.
- Animazioni eleganti.
- Nessuna pausa obbligatoria.
- Possibilità di cambiare attività.
- Salvataggio automatico.
- Ripresa esatta dopo chiusura o riapertura.

### 7.3 Focus Home
Prima di iniziare, mostrare:
- Attività consigliata.
- Materia.
- Argomento.
- Obiettivo.
- Durata stimata.
- Tempo di studio già accumulato nella giornata.
- Pulsante Start Focus.
- Possibilità di avviare una sessione libera.

### 7.4 Modalità Focus
Tre modalità:

**Free Flow**
- Nessuna durata imposta.
- Nessun ciclo predefinito.
- Lo studente studia liberamente.
- Può interrompere o mettere in pausa quando vuole.

**Scheduled Session**
- Obiettivo temporale configurabile.
- Il timer mostra il progresso rispetto all'obiettivo.
- Il raggiungimento del tempo non interrompe automaticamente la sessione.

**Custom Cycle**
- L'utente configura autonomamente i cicli di studio e pausa.
- Nessuna durata predefinita obbligatoria.
- Il sistema non forza il passaggio alla pausa.

### 7.5 Active Focus Interface
Elementi principali:
1. Timer centrale, molto visibile.
2. Nome della materia.
3. Argomento corrente.
4. Obiettivo della sessione.
5. Indicatore di progresso.
6. Pulsante Pause/Resume.
7. Pulsante Change Activity.
8. Pulsante End Session.

La UI deve essere pulita, immersiva e con pochissimi elementi.

**Quick Pause** — L'utente può avviare una pausa manualmente. Durante la pausa:
- Il timer di studio si ferma.
- Il tempo di pausa viene registrato separatamente.
- Lo stato rimane visibile.
- L'utente decide quando riprendere.

L'AI non deve suggerire o imporre automaticamente pause sulla base del tempo trascorso.

**Change Activity** — Lo studente può cambiare materia o argomento senza perdere la sessione precedente. Il sistema deve:
- Salvare il segmento precedente.
- Registrare il cambio.
- Avviare un nuovo segmento.
- Mantenere la cronologia completa.

**End Session** — Alla conclusione:
- Mostrare il tempo effettivo di studio.
- Mostrare il tempo di pausa.
- Chiedere eventualmente cosa è stato completato.
- Permettere di aggiornare il progresso.
- Registrare la sessione.
- Aggiornare la dashboard e le statistiche.

Non segnare automaticamente un argomento come padroneggiato soltanto perché è stata completata una sessione.

### 7.6 Focus Session Persistence
Requisito critico. La sessione deve sopravvivere a:
- Cambio di pagina.
- Chiusura del pannello Focus.
- Chiusura dell'app.
- Aggiornamento della pagina.
- Sospensione del dispositivo.
- Temporanea assenza di connessione.

Dati da salvare:
- Session ID.
- Materia.
- Argomento.
- Attività.
- Stato.
- Timestamp di inizio.
- Timestamp dell'ultima ripresa.
- Durata effettiva di studio.
- Durata delle pause.
- Segmenti di attività.
- Ultimo stato persistito.

La durata deve essere calcolata tramite timestamp, non esclusivamente tramite un contatore incrementato ogni secondo.

Regole:
- Se la sessione è attiva, il tempo trascorso viene ricostruito dai timestamp.
- Se è in pausa, il tempo di studio rimane fermo.
- La chiusura dell'app non deve trasformare automaticamente l'inattività in studio.
- Al riavvio, ripristinare lo stato esatto.
- Se la connessione manca, registrare localmente e sincronizzare successivamente.

### 7.7 Session Timeline
Ogni sessione deve generare una cronologia con:
- Inizio.
- Segmenti di studio.
- Pause volontarie.
- Cambi di attività.
- Interruzioni.
- Fine.

Il sistema deve distinguere tempo effettivo di studio, tempo di pausa e tempo pianificato.

---

## 8. AI Mate — Intelligenza personale

### 8.1 Ruolo
AI Mate è il companion che conosce il percorso accademico dello studente.
Non deve limitarsi a rispondere alle domande: deve poter interpretare dati, individuare problemi e proporre azioni.

### 8.2 Habit Intelligence
Il sistema apprende progressivamente:
- Orari abituali di studio.
- Giorni più produttivi.
- Materie preferite.
- Velocità media per materia.
- Pagine o argomenti completati per ora.
- Attività frequentemente rimandate.
- Differenza tra piano e realtà.
- Ritmi settimanali.
- Preferenze personali.

Può considerare le abitudini alimentari e gli impegni personali per comprendere meglio la giornata, senza usarli per imporre pause.

### 8.3 Smart Planning
L'AI deve:
- Valutare il carico di lavoro.
- Considerare gli esami.
- Distribuire le attività.
- Stimare la durata.
- Identificare sovraccarichi.
- Proporre ripassi.
- Suggerire la prossima attività.

Le stime devono migliorare grazie ai dati reali.

### 8.4 Smart Rescheduling
Esempio: lo studente aveva programmato 40 pagine, ma ne ha completate 25.

L'AI deve:
1. Rilevare le 15 pagine rimanenti.
2. Valutare gli impegni successivi.
3. Considerare gli altri esami.
4. Calcolare il tempo disponibile.
5. Distribuire il lavoro in modo realistico.
6. Presentare una proposta modificabile.

Non deve semplicemente trasferire tutto il lavoro al giorno successivo.

### 8.5 Livelli di autonomia
- Observe: analizza le abitudini.
- Suggest: propone modifiche e suggerimenti.
- Adapt: aggiorna stime e pianificazione secondo le autorizzazioni configurate.

Richiedere sempre conferma per:
- Modifiche importanti al piano.
- Spostamento di scadenze.
- Modifiche a date d'esame.
- Cambiamenti significativi degli impegni.
- Riprogrammazioni che alterano sensibilmente il carico.

Ogni intervento deve essere comprensibile e reversibile.

### 8.6 AI Transparency
L'AI deve distinguere:
- Dati registrati.
- Stime.
- Previsioni.
- Suggerimenti.

Le informazioni utilizzate per generare una raccomandazione devono essere consultabili.

---

## 9. Gamification

### 9.1 Obiettivo
Rendere gratificante la costanza senza trasformare lo studio in una competizione.

### 9.2 Sistema XP
Assegnare punti per:
- Sessioni Focus completate.
- Attività completate.
- Ripassi effettuati.
- Quiz completati.
- Progressi nel programma.
- Obiettivi raggiunti.

I punti devono premiare l'impegno e la continuità, non esclusivamente le ore trascorse nell'app.

### 9.3 Achievement
Esempi:
- First Focus.
- Deep Focus.
- Consistency.
- Revision Master.
- Exam Ready.

### 9.4 Regole
- Niente penalità per le pause.
- Niente senso di colpa per le giornate poco produttive.
- Niente classifiche competitive obbligatorie.
- Niente streak punitive.
- Gamification sempre discreta e configurabile.

---

## 10. Statistiche e progressi

Dashboard statistiche con:
- Tempo totale di studio.
- Tempo per materia.
- Sessioni giornaliere.
- Andamento settimanale.
- Attività completate.
- Progresso dei programmi.
- Velocità di studio.
- Pianificato vs effettivo.
- Argomenti da consolidare.
- Risultati dei quiz.

I dati devono essere filtrabili per:
- Giorno.
- Settimana.
- Mese.
- Materia.
- Esame.

L'Exam Readiness deve essere un indicatore operativo trasparente, basato su copertura del programma, ripassi, risultati e tempo disponibile. Non deve essere presentato come una probabilità scientificamente validata di superare l'esame.

---

## 11. Mappa delle schermate

### 11.1 Struttura principale
App:
- Onboarding
- Oggi
- Planner
- Focus
- AI Mate
- Profilo e impostazioni

### 11.2 Onboarding
- Welcome.
- Creazione profilo.
- Università e corso di studi.
- Configurazione materie.
- Inserimento esami.
- Importazione programma.
- Preferenze di studio.
- Abitudini e routine.
- Preferenze AI.
- Scelta tema.

L'onboarding deve essere progressivo, consentendo di saltare i passaggi non indispensabili.

### 11.3 Oggi
- Dashboard.
- Exam Overview.
- Daily Progress.
- What's Next.
- Daily Timeline.
- AI Insights.
- Quick Actions.

### 11.4 Planner
- Planner Home.
- Calendar.
- Exams List.
- Exam Detail.
- Subjects List.
- Subject Detail.
- Syllabus.
- Topic Detail.
- Activities.
- Activity Detail.
- Revision Center.
- Quiz.
- Flashcards.
- Exam Simulation.
- Material Library.

### 11.5 Focus
- Focus Home.
- Session Setup.
- Active Focus.
- Paused Focus.
- Change Activity.
- Session Summary.
- Session History.

### 11.6 AI Mate
- Chat.
- Suggested Actions.
- Study Insights.
- Planning Suggestions.
- Habit Insights.
- AI Preferences.

### 11.7 Profilo e impostazioni
- Account.
- Preferenze.
- Tema.
- Notifiche.
- Privacy.
- Gestione dati.
- Livello di autonomia AI.
- Gamification.
- Statistiche personali.

---

## 12. Flussi utente principali

**Flow 1 — Primo accesso**
1. Lo studente apre MedlyMate.
2. Visualizza la schermata Welcome.
3. Configura il profilo.
4. Inserisce corso di studi e materie.
5. Aggiunge gli esami.
6. Inserisce o importa i programmi.
7. Configura le preferenze.
8. Visualizza la prima dashboard.
9. MedlyMate propone una prima pianificazione.

Risultato: ambiente accademico pronto per essere utilizzato.

**Flow 2 — Inizio della giornata**
1. Lo studente apre Oggi.
2. Visualizza i prossimi esami.
3. Consulta le attività.
4. Controlla il progresso.
5. MedlyMate propone What's Next.
6. Lo studente accetta o modifica il suggerimento.
7. Avvia Focus.

Risultato: passaggio immediato dall'organizzazione allo studio.

**Flow 3 — Sessione Focus**
1. Lo studente seleziona un'attività.
2. Apre Focus.
3. Verifica materia e argomento.
4. Seleziona la modalità.
5. Avvia il timer.
6. Studia.
7. Decide autonomamente se fare una pausa.
8. Riprende.
9. Eventualmente cambia argomento.
10. Termina la sessione.
11. Conferma il lavoro svolto.

Risultato: registrazione fedele dell'attività reale.

**Flow 4 — Chiusura e riapertura dell'app**
1. Sessione attiva.
2. Lo studente chiude l'app.
3. Il sistema salva automaticamente lo stato.
4. Lo studente riapre MedlyMate.
5. Il sistema recupera la sessione.
6. Ripristina timer e stato corretto.
7. Lo studente può riprendere o terminare.

Risultato: nessuna perdita di progressi.

**Flow 5 — Completamento di un'attività**
1. Lo studente termina la sessione.
2. Visualizza il riepilogo.
3. Indica quanto ha completato.
4. Aggiorna l'avanzamento dell'argomento.
5. Il Planner registra i dati.
6. La dashboard aggiorna il progresso.

Risultato: il piano riflette il lavoro realmente svolto.

**Flow 6 — Riprogrammazione intelligente**
1. L'AI rileva un'attività incompleta.
2. Confronta piano e avanzamento.
3. Analizza esami e disponibilità.
4. Calcola una nuova distribuzione.
5. Mostra il motivo delle modifiche.
6. Lo studente approva, modifica o rifiuta.
7. Il Planner viene aggiornato.

Risultato: recupero realistico del lavoro senza sovraccaricare la giornata.

**Flow 7 — Ripasso intelligente**
1. Il sistema identifica un argomento da ripassare.
2. Lo propone nel Planner.
3. Lo studente apre l'argomento.
4. Seleziona flashcard, quiz o Active Recall.
5. Completa l'attività.
6. Il sistema registra il risultato.
7. Aggiorna la pianificazione del ripasso successivo.

Risultato: apprendimento collegato al programma accademico.

**Flow 8 — Interazione con AI Mate**
1. Lo studente apre AI Mate.
2. Formula una domanda.
3. L'AI consulta il contesto accademico autorizzato.
4. Fornisce una risposta contestualizzata.
5. Se utile, propone un'azione.
6. Lo studente conferma l'azione.
7. Il sistema aggiorna il Planner.

Risultato: AI integrata nel flusso operativo.

---

## 13. Modello dati principale

L'architettura deve prevedere entità relazionate.

- **User**: id, profile, preferences, theme, notification_settings, ai_autonomy_level
- **University / Course**: id, user_id, name, degree_program
- **Exam**: id, user_id, name, exam_date, credits, priority, status
- **Subject**: id, user_id, name, color
- **ExamSubject**: exam_id, subject_id
- **Topic**: id, subject_id, parent_topic_id, title, description, estimated_pages, estimated_duration, learning_status, priority
- **Activity**: id, user_id, subject_id, topic_id, exam_id, title, activity_type, scheduled_start, estimated_duration, status, priority
- **FocusSession**: id, user_id, activity_id, subject_id, topic_id, started_at, ended_at, status, total_study_seconds, total_break_seconds
- **FocusSegment**: id, session_id, type, started_at, ended_at, duration_seconds
- **StudyMaterial**: id, user_id, subject_id, topic_id, file_reference, material_type
- **Quiz / Review**: id, user_id, topic_id, activity_id, score, completed_at, next_review_at
- **HabitProfile**: id, user_id, pattern_type, observed_value, confidence, updated_at
- **AIRecommendation**: id, user_id, recommendation_type, explanation, proposed_action, status, created_at
- **Achievement**: id, user_id, achievement_type, unlocked_at, xp_earned

Il modello dovrà supportare più esami, più materie per esame, argomenti gerarchici e sessioni composte da più segmenti.

---

## 14. Requisiti non funzionali

**Performance**
- Navigazione fluida.
- Caricamento progressivo dei contenuti.
- Evitare aggiornamenti grafici non necessari.
- Timer indipendente dal rendering dell'interfaccia.
- Gestione efficiente dei dati storici.

**Affidabilità**
- Autosave.
- Persistenza delle sessioni.
- Gestione offline.
- Sincronizzazione successiva.
- Recupero da errori di rete.
- Prevenzione della duplicazione delle sessioni.

**Sicurezza e privacy**
- Autenticazione sicura.
- Isolamento dei dati tra utenti.
- Autorizzazioni server-side.
- Protezione dei materiali personali.
- Controllo sui dati utilizzati dall'AI.
- Possibilità di esportare ed eliminare i dati.

**Accessibilità**
- Contrasto adeguato.
- Touch target sufficientemente grandi.
- Testi leggibili.
- Navigazione accessibile.
- Supporto reduced motion.
- Etichette chiare per i controlli.

**Responsive**
- Supporto smartphone, tablet e desktop.
- Layout specifici per breakpoint.
- Nessuna funzione principale deve richiedere necessariamente un computer.

---

## 15. Roadmap di sviluppo

**P0 — Foundation & Core Experience**
Obiettivo: creare un'app già utilizzabile, solida e visivamente completa.
- Design System.
- Responsive navigation.
- Onboarding.
- Profilo.
- Materie ed esami.
- Gestione programmi.
- Planner di base.
- Dashboard Oggi.
- Focus Home.
- Focus immersivo.
- Timer persistente.
- Pause manuali.
- Cambio attività.
- Session Timeline.
- Session Summary.
- Persistenza e sincronizzazione.
- Statistiche essenziali.

Criterio di completamento: uno studente può configurare il proprio percorso, organizzare una giornata, studiare, chiudere l'app e riprendere esattamente la sessione.

**P1 — Adaptive Intelligence**
- Habit Intelligence.
- Stime personalizzate.
- What's Next.
- Smart Planning.
- Smart Rescheduling.
- AI Mate.
- AI Insights.
- Daily Reflection.
- Gamification.
- Statistiche avanzate.

Criterio di completamento: MedlyMate comprende progressivamente le abitudini e propone pianificazioni realistiche.

**P2 — Learning Intelligence**
- Flashcard.
- Active Recall.
- Quiz.
- Ripetizione dilazionata.
- Weak Topic Detection.
- Exam Simulation.
- Material Library avanzata.
- Analisi PDF e slide.
- Exam Readiness.

Criterio di completamento: il Planner diventa anche il centro operativo per consolidare e verificare l'apprendimento.

**P3 — Ecosystem**
- Voice Assistant.
- Integrazione calendario.
- Funzioni di collaborazione.
- Sincronizzazione multi-dispositivo evoluta.
- Personal Academic Intelligence.
- Automazioni avanzate.

---

## 16. Criteri di accettazione del prodotto

MedlyMate non può essere considerato pronto per il rilascio iniziale finché non soddisfa questi requisiti.

**Dashboard**
- Le informazioni principali sono immediatamente comprensibili.
- Le attività sono collegate a esami e materie.
- Il progresso si aggiorna dopo una sessione.
- What's Next propone attività coerenti.

**Planner**
- È possibile creare e modificare esami.
- È possibile gestire materie e programmi gerarchici.
- È possibile creare attività collegate agli argomenti.
- È possibile distinguere pianificazione e completamento.

**Focus**
- Il timer continua correttamente durante la navigazione.
- La pausa è sempre manuale.
- Lo stato viene recuperato dopo chiusura e riapertura.
- Il tempo di studio non include le pause.
- I cambi di attività vengono registrati.
- Una sessione non viene duplicata.
- Il riepilogo aggiorna i dati del Planner.

**AI**
- Le raccomandazioni hanno una motivazione.
- Le previsioni sono distinguibili dai dati reali.
- Le modifiche importanti richiedono conferma.
- L'utente può rifiutare una proposta.
- L'AI non impone pause.

**Design**
- Esperienza responsive completa.
- Light e Dark Mode coerenti.
- Animazioni fluide.
- Nessun sovraccarico informativo.
- Focus visivamente distinto dal resto dell'app.
- Accessibilità e reduced motion.

---

## 17. Metriche di successo

Le metriche principali sono:
- Focus Activation: percentuale di utenti che avviano sessioni.
- Focus Completion: percentuale di sessioni concluse.
- Plan Adherence: corrispondenza tra piano e attività svolte.
- Rescheduling Acceptance: percentuale di proposte AI accettate.
- Habit Prediction Accuracy: accuratezza delle stime.
- Weekly Retention: utenti che ritornano ogni settimana.
- Study Progress: avanzamento reale dei programmi.
- Planning Efficiency: riduzione del tempo dedicato a organizzare la giornata.

La metrica più importante non è il tempo trascorso nell'app: è quanto MedlyMate riesce a migliorare l'organizzazione e la qualità del lavoro dello studente.

---

## 18. Decisioni di prodotto non negoziabili

1. Focus è il centro dell'esperienza.
2. Le pause sono sempre decise dallo studente.
3. Il timer deve sopravvivere alla chiusura dell'app.
4. Il tempo inattivo non deve essere conteggiato automaticamente come studio.
5. Il Learning è integrato nel Planner.
6. La dashboard deve essere ricca ma gerarchicamente ordinata.
7. L'AI deve essere proattiva, ma non invasiva.
8. Il piano deve riflettere il lavoro realmente svolto.
9. L'AI non deve sovraccaricare automaticamente i giorni successivi.
10. Il design system deve essere implementato fin dall'inizio.
11. Tutte le funzionalità principali devono essere responsive.
12. Ogni funzione deve avere un collegamento logico con il percorso accademico dello studente.

---

## 19. Definizione finale

MedlyMate non deve essere percepito come un insieme di strumenti indipendenti. Deve essere un unico ecosistema:
Oggi comprende la giornata. Planner organizza il percorso accademico. Focus accompagna lo studio. AI Mate comprende, assiste e migliora l'esperienza.

Il flusso ideale è: **Plan → Focus → Track → Learn → Adapt**

La priorità di sviluppo è creare un'esperienza Focus eccellente, collegata a una dashboard intelligente e a un Planner solido. L'intelligenza adattiva e le funzioni di apprendimento avanzato devono crescere su dati affidabili, raccolti fin dalle prime sessioni.

MedlyMate deve diventare il compagno che accompagna lo studente dall'organizzazione della giornata fino alla preparazione dell'esame.

---

## Note di adozione

Riferimenti visivi dati dall'utente il 24/11/2026 in `docs/riferimenti/` (immagini, non asset):
- `01-app-focus-riferimento.jpg`: app di focus di terzi, usata come livello di qualità (superfici scure stratificate, timer ad arco protagonista, grafici a barre arrotondate, anelli di avanzamento, suggerimenti con percentuale). Non va copiata: niente arancio (non è nella palette), niente nomi o layout identici.
- `02-palette-prd.jpg`: conferma la palette del PRD (§4.2) come palette dell'interfaccia.
- `03-architettura.jpg`: mappa delle quattro aree (Oggi, Planner, Focus, AI Mate) sopra la piattaforma comune (accesso, database, sincronizzazione, motore AI, notifiche, design system).

Decisioni prese:
1. **Palette dell'interfaccia = PRD §4.2** (Deep Forest, Emerald, Mint, Soft Sage, Warm White, Charcoal). Il logo resta quello del kit approvato (`design/brand/kit/`).
   Vincolo tecnico: Emerald `#18A66B` su Warm White è 2,9:1, quindi nel tema chiaro testo e pulsanti con testo usano una tonalità più scura di Emerald (≥ 4,5:1); Per grafica, anelli e barre nel tema chiaro Emerald pieno non basta (2,94:1 < 3:1): si usa #139760 (3,5:1), approvato il 24/11/2026. Nel tema scuro Emerald e Mint vanno bene anche per il testo (5,0:1 e 11,2:1 su Deep Forest).
2. **Navigazione: Oggi, Planner, Focus, AI Mate** (nomi del PRD e della mappa). Il resto dell'interfaccia resta in italiano.
3. **Dati**: un documento per utente in Supabase (come oggi), organizzato secondo le entità del §13; tabelle separate solo se servono.
4. **Desktop**: si aggiunge (barra laterale), anche se finora l'app era pensata per iPhone e iPad.

5. **Stack: React + Vite + Tailwind**, con Motion per React (`motion/react`) e componenti di 21st.dev. La logica pura di `src/core/` (piano, carico, orari, sincronia, con i suoi test) resta e viene importata dall'interfaccia React.
6. **AI Mate come chat non si fa** (decisione dell'utente, 24/11/2026: nessun modello di AI, costo zero). Restano le sue funzioni calcolabili dai dati, con regole trasparenti e motivate: abitudini di studio (§8.2), stime personali, pianificazione e riprogrammazione (§8.3–8.4, già nel motore del piano), "Prossima attività" e suggerimenti di Oggi, con livelli di autonomia e conferma per le modifiche importanti (§8.5–8.6). Vivono dentro Oggi e Planner, non in una quarta area. La navigazione principale diventa **Oggi, Planner, Focus**; profilo, statistiche e impostazioni restano raggiungibili da elementi contestuali.
7. **Strumenti** (audit del 24/11/2026): skill di design in `.agents/skills` e `.claude/skills`; MCP in `.mcp.json`: Motion, 21st.dev, Playwright. Motion+ è a pagamento ed è escluso.
8. **Direzione artistica "Libretto"** (approvata il 24/11/2026): ogni esame è una riga del libretto che si riempie mentre si studia, con il sigillo MM quando le ore bastano; Focus come sala lettura (Charcoal con luce Emerald). Caratteri: Bricolage Grotesque per titoli e numeri, Manrope per il testo. Design system in `design/sistema/`.
9. **Gioco professionale e ospedale 3D** (decisione dell'utente, 25/11/2026; sostituisce la direzione "Libretto" della nota 8): MedlyMate diventa un gioco professionale nello spirito di Opal, Forest e Focus Tree. Funzione centrale: il proprio ospedale in 3D, che ruota ed è interattivo e cresce da ambulatorio a policlinico comprando reparti e personalizzazioni con i **MedlyPoints**, guadagnati con le regole del §9.2 (impegno e continuità). Simbolo della valuta: Moneta MM. Direzione artistica "Sala operatoria" (telo verde petrolio, acciaio, lampada scialitica che illumina l'ospedale e fa da timer in Focus). Le funzioni di base restano; cambiano aspetto e posizione. Il §9.4 vale ancora, tranne "discreta": il gioco è centrale ma disattivabile. Classifiche più avanti, facoltative e con consenso.
