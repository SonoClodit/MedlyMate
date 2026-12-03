# Fasi 2 e 3: proposte (03/12/2026) — nessuna è implementata, in attesa di approvazione

Branch `integrazione-fase-c`. Qui non cambia né codice, né SQL, né prezzi: sono solo proposte con i numeri.

---
## FASE 2 — MedlyPoints solo dal tempo effettivo in Focus

### 2.1 Come si assegnano oggi (audit)
| Fonte | Regola attuale | Dove |
|---|---|---|
| Sessione del piano spuntata | 10 | `traguardi.js punti()`, SQL `privato.punti_base` |
| Sessione Focus (≥ 10 min di studio) | 15 | idem |
| Focus ≥ 90 min | +10 | idem |
| Giorno con studio | 5 | idem |
| Timbri (25/50/75 %) | 20 ciascuno | solo app, colonna `premi` dichiarata dal client (max 110 per esame) |
| Sigillo "esame pronto" | 50 | idem |
| Studio insieme | `bonus_insieme` | database |
| Ore a mano / studio autonomo | 0 (`manuale`) | già escluse |

Due sistemi paralleli (app e database) con le stesse regole, più i premi dichiarati dal client. Con "solo Focus" tutte le righe tranne Focus spariscono. Una fonte di punti oggi nascosta: i timbri/sigilli crescono anche con ore a mano e studio autonomo (le ore contano per `fattiMin`): vanno tolti dai punti.

### 2.2 Formula proposta
`punti_sessione = floor(minuti_effettivi / 5)` con `minuti_effettivi` = studio in Focus **esclusa la pausa**, solo se ≥ 10 min.
- Proporzionale ai minuti: 12 punti per ora effettiva (1 punto ogni 5 minuti). Nessun moltiplicatore, bonus, serie, "sessione profonda", premio per numero di sessioni.
- Arrotondamento per sessione (floor): spezzare una sessione in due da 9 min non regala nulla (sotto 10 min = 0); due da 10 min = 4 punti, una da 20 = 4: neutro.
- Tetti antiabuso (non premi): al massimo 180 min conteggiati per sessione e 600 min al giorno (= 120 punti/giorno); `studioMin` non può superare la durata della sessione dai suoi timestamp.
- Studio insieme: `bonus_insieme` va tolto (nessun bonus) o convertito in minuti Focus normali (stessa formula). Proposta: tolto.

### 2.3 Impatto economico
Punti a settimana (formula nuova a 12 pt/h) contro regole attuali (stime di `taratura.js`):
| Profilo | Focus/sett | Nuova | Attuale |
|---|---|---|---|
| saltuario (non tutti i giorni) | 3 h | 36 | ~60 |
| leggero | 6 h | 72 | 109 |
| regolare | 12 h | 144 | 342 |
| intenso | 22 h | 264 | 853 |

Gli studenti regolari e intensi guadagnano **da 2,4 a 3,2 volte meno**: i prezzi attuali (25.070 punti per i 41 reparti) diventano troppo alti. Vedi Fase 3 per la riscalatura.

### 2.4 Idempotenza verificabile a livello di database
Una sessione paga una volta sola perché si identifica per `id` (stessa chiave già usata da `unisciSessioni`). Casi:
| Caso | Garanzia proposta |
|---|---|
| Sessione interrotta | si archivia con i minuti effettivi fino all'ultimo segno di vita (30 s); chiusa senza studio non si registra |
| Focus ripreso o riaperto | stesso `id` sessione: un solo record, i minuti si aggiornano, non si sommano |
| Ricarica, doppia richiesta | `id` univoco: la seconda scrittura è la stessa riga |
| Due dispositivi | unione per `id` (già c'è); i punti si ricalcolano dall'insieme unito |
| Problemi di rete | scrittura locale subito, sincronia dopo; il DB ricalcola, non incrementa |
| Più Focus aperti | una sola sessione Focus per dispositivo; due dispositivi = due `id`: i minuti sovrapposti nel tempo contano una volta (il DB toglie l'intersezione) |
Il DB ricalcola `punti_focus(utente)` come somma su `sessioni` distinte per `id` (funzione, non contatore incrementale): non c'è nulla da "raddoppiare". Limite onesto: i timestamp sono dichiarati dal client, il DB può solo limitarli (tetti sopra), non verificarli.

### 2.5 Niente retroattività: strategia di migrazione (da approvare prima di toccare SQL)
Istante di attivazione ufficiale `T` (un solo valore, nel database e nel documento `ospedale`).
1. **Storico**: tutti i dati di studio e le sessioni restano, nulla si cancella.
2. **Punti vecchi guadagnati**: congelati al valore calcolato con le regole attuali fino a `T`; si mostrano come "Punti storici" e tengono il **livello storico** (titolo, classifica "sempre"). Non sono spendibili.
3. **Saldo nuovo spendibile**: parte da **0** a `T`.
4. **Focus dopo `T`**: solo le sessioni con inizio ≥ `T` danno punti nuovi (`floor(min/5)`), che alimentano saldo e avanzamento.
5. Ospedali già costruiti: restano (nessun reset irreversibile); i reparti già acquistati diventano "ereditati" (costruiti, livello 1) e non costano nulla di nuovo. Decisione tua: ereditati così, oppure ripartono tutti da zero (sconsigliato: perdita visibile).
6. Reversibile: `T` e i nuovi punti stanno in funzioni/colonne nuove; le vecchie `punti_base`/`punti_dal` restano finché non approvi la rimozione.
Passi tecnici previsti (dopo approvazione): migrazione additiva con funzione `punti_focus`, colonna `punti_storici`, costante `T`; test su transazione annullata; nessun `UPDATE` distruttivo.

---
## FASE 3 — Hospital Builder: proposte

### 3.1 Zone funzionali (41 reparti, ognuno in una sola zona)
- **Accoglienza e servizi (3)**: giardino, mensa ospedaliera, farmacia ospedaliera
- **Diagnostica (6)**: laboratorio analisi, radiologia, microbiologia, anatomia patologica, medicina nucleare, medicina trasfusionale
- **Area medica (8)**: medicina generale, dermatologia, pneumologia, cardiologia, nefrologia, gastroenterologia, neurologia, ematologia
- **Chirurgia (6)**: sala operatoria, chirurgia vascolare, chirurgia maxillo-facciale, urologia, neurochirurgia, centro trapianti
- **Emergenza e critica (4)**: pronto soccorso, terapia intensiva, anestesia e rianimazione, eliporto
- **Materno-infantile e organi di senso (4)**: pediatria, ginecologia, oculistica, otorinolaringoiatria
- **Odontoiatria (5)**: odontoiatria, igiene orale, ortodonzia, endodonzia, protesi dentaria
- **Oncologia e terapie (2)**: oncologia, radioterapia
- **Didattica (3)**: biblioteca, centro di simulazione medica, aule universitarie

### 3.2 Tabella dei 41 reparti (prima proposta, da correggere)
Livello di sblocco = livello del suo stadio (Ambulatorio 1, Poliambulatorio 3, Clinica 8, Zona 15, Regionale 25, Policlinico 40). P = principale (necessario per il Policlinico, 22), S = secondario (extra, 19). Potenziamenti: livelli 2 e 3 per **requisiti** (ore Focus effettive dopo la costruzione + progetto a tempo), nessun punto.
| Reparto | Sblocco | Zona | P/S | Prerequisiti | Sinergie | Pot. tipo |
|---|---|---|---|---|---|---|
| Laboratorio analisi | 1 | Diagnostica | P | — | Medicina generale, Microbiologia | A |
| Giardino | 1 | Servizi | S | — | tutti (benessere) | A |
| Medicina generale | 1 | Area medica | P | — | Laboratorio | A |
| Dermatologia | 1 | Area medica | S | Medicina generale | Oncologia | A |
| Oculistica | 1 | Sensi | S | — | Neurologia | A |
| Igiene orale | 1 | Odontoiatria | S | — | Odontoiatria | A |
| Radiologia | 3 | Diagnostica | P | Laboratorio | Medicina nucleare, Sala operatoria | A |
| Odontoiatria | 3 | Odontoiatria | P | — | Igiene orale, Ortodonzia | A |
| Biblioteca | 3 | Didattica | S | — | Aule, Centro simulazione | A |
| Microbiologia | 3 | Diagnostica | P | Laboratorio | Farmacia | A |
| Farmacia ospedaliera | 3 | Servizi | S | — | Microbiologia, Oncologia | A |
| Ortodonzia | 3 | Odontoiatria | S | Odontoiatria | Endodonzia | A |
| Endodonzia | 3 | Odontoiatria | S | Odontoiatria | Protesi | A |
| Otorinolaringoiatria | 3 | Sensi | S | — | Pediatria | A |
| Sala operatoria | 8 | Chirurgia | P | Radiologia | Anestesia, Terapia intensiva | B |
| Pediatria | 8 | Materno-infantile | P | Medicina generale | Ginecologia | B |
| Anatomia patologica | 8 | Diagnostica | P | Laboratorio | Oncologia | B |
| Ginecologia | 8 | Materno-infantile | P | — | Pediatria | B |
| Pneumologia | 8 | Area medica | P | Radiologia | Terapia intensiva | B |
| Chirurgia maxillo-facciale | 8 | Chirurgia | S | Sala operatoria | Odontoiatria | B |
| Protesi dentaria | 8 | Odontoiatria | S | Endodonzia | Ortodonzia | B |
| Nefrologia | 8 | Area medica | S | Laboratorio | Urologia | B |
| Pronto soccorso | 15 | Emergenza | P | Sala operatoria | Eliporto, Radiologia | C |
| Cardiologia | 15 | Area medica | P | Radiologia | Terapia intensiva | C |
| Neurologia | 15 | Area medica | P | Radiologia | Neurochirurgia | C |
| Gastroenterologia | 15 | Area medica | P | Laboratorio | Anatomia patologica | C |
| Urologia | 15 | Chirurgia | S | Nefrologia | Sala operatoria | C |
| Medicina nucleare | 15 | Diagnostica | S | Radiologia | Oncologia | C |
| Ematologia | 15 | Area medica | P | Laboratorio | Medicina trasfusionale | C |
| Mensa ospedaliera | 15 | Servizi | S | — | Giardino | C |
| Terapia intensiva | 25 | Emergenza | P | Pneumologia | Anestesia | D |
| Chirurgia vascolare | 25 | Chirurgia | S | Cardiologia | Sala operatoria | D |
| Oncologia | 25 | Oncologia | P | Anatomia patologica | Radioterapia | D |
| Radioterapia | 25 | Oncologia | P | Oncologia | Medicina nucleare | D |
| Medicina trasfusionale | 25 | Diagnostica | S | Ematologia | Trapianti | D |
| Anestesia e rianimazione | 25 | Emergenza | P | Sala operatoria | Terapia intensiva | D |
| Eliporto | 40 | Emergenza | S | Pronto soccorso | Trapianti | E |
| Neurochirurgia | 40 | Chirurgia | P | Neurologia | Terapia intensiva | E |
| Centro trapianti | 40 | Chirurgia | P | Medicina trasfusionale* | Eliporto | E |
| Centro di simulazione medica | 40 | Didattica | P | Biblioteca | Aule | E |
| Aule universitarie | 40 | Didattica | S | Biblioteca | Simulazione | E |
(*) il prerequisito di un P non può essere S: per Centro trapianti proporrei Ematologia invece di Medicina trasfusionale. Per chi frequenta Odontoiatria il set dei principali dovrebbe cambiare (Odontoiatria, Ortodonzia, Endodonzia, Protesi al posto di quattro dell'area medica): decisione tua.
Conteggio principali per stadio: 2, 3, 5, 5, 4, 3 = 22; secondari 19. Tipi di potenziamento A–E = scala di durata e requisiti per stadio.

### 3.3 Simulazione economica aggiornata (solo acquisto iniziale costa MedlyPoints)
Punti da spendere con i prezzi attuali: 22 principali **14.520**, 19 secondari 10.550, tutti 25.070. Il livello 40 richiede 7.800 punti guadagnati (200 punti per livello, i punti spesi non lo abbassano). Il vincolo è quindi max(7.800, costo principali).
Con la formula Focus (12 pt/h), anni di studio effettivo (40 settimane/anno):
| Prezzi | Profilo | Policlinico (22 P) | Tutti i 41 |
|---|---|---|---|
| attuali ×1 | saltuario 3 h | 10 anni | 17 anni |
| | leggero 6 h | 5 | 8,7 |
| | regolare 12 h | 2,5 | 4,4 |
| | intenso 22 h | 1,4 | 2,4 |
| **×0,6** (principali 8.712, tutti 15.042) | saltuario 3 h | 6 | 10,4 |
| | leggero 6 h | 3 | 5,2 |
| | regolare 12 h | 1,5 | 2,6 |
| | intenso 22 h | 0,8 | 1,4 |
Lettura: con i prezzi attuali nessun profilo sostenibile tranne intenso. Raccomandazione: prezzi ×0,6 e curva livelli più dolce (150 punti per livello fino al 40: soglia 5.850, il livello non è più il vincolo per i regolari). Policlinico: regolare ~1,5 anni, leggero ~3, intenso < 1; i completisti (tutti i 41) 2,6 anni il regolare. Il saltuario (3 h/sett) resta a ~6 anni: è accettabile se Policlinico è l'obiettivo di un percorso 2°→6° anno solo per chi studia con Focus almeno 6 h/settimana; per i saltuari proporrei soglia livello 40 → 30 (sblocco a 4.350 punti).

**Spostamenti, progetti, costruttori, tempi (nessun costo in punti)**
- Costruttori per stadio: 1, 2, 2, 3, 3, 4 (come deciso). Durate proposte per i progetti a tempo (timestamp, nessuna penalità per inattività): lavori piccoli (spostamento, rifinitura) partono da soli e durano 0–2 ore; reparto: 0,5 / 1 / 1 / 2 / 2 / 3 giorni per stadio; grandi opere: 3–7 giorni, avvio manuale.
- Calendario minimo per costruire i 22 principali con i costruttori disponibili: Σ(durate) / costruttori ≈ 22 × ~1,5 gg / ~3 ≈ 11 giorni: ben sotto il vincolo dei punti (settimane o anni), quindi i timer non rallentano chi studia, danno solo ritmo.
- Spostamenti e progetti architettonici: nessun punto; solo tempo e, per le grandi opere, requisiti di Focus effettivo.

### 3.4 Architettura proposta (senza nuove tabelle)
- Estendere il documento `ospedale` già in `stato_utente`: `{ versione: 2, attivazione: T, reparti: { id: { livello, posizione:{zona,slot}, costruitoIl } }, progetti: [{ id, tipo, reparto?, inizio, fine, stato }], costruttori }`; unione per `id` come ora (la sincronia per id è già in questo branch).
- Motore in `src/core/` (TDD): `costruzione.js` (progetti e timer da timestamp, costruttori, requisiti), `mappa.js` (zone, slot, spostamenti validi), `ospedale.js` aggiornato (acquisto con punti, potenziamento per requisiti); punti solo da `punti_focus`.
- Mappa isometrica/2.5D semi-libera: zone come aree, slot per reparto, reparti spostabili; Three.js già nel pacchetto.
- Nulla da fare su Supabase se non la funzione `punti_focus` (Fase 2). Il profilo pubblico degli amici resta di sola lettura sugli stessi campi.

### 3.5 Da decidere (tue risposte)
1. Formula 1 pt / 5 min con tetti (180 min a sessione, 600 al giorno), bonus insieme tolto? 2. Data/ora di attivazione `T`. 3. Reparti già costruiti: ereditati. 4. Prezzi ×0,6 e curva livelli a 150? 5. Principali/secondari e prerequisiti della tabella; set diverso per Odontoiatria. 6. Soglia ridotta per i saltuari.
