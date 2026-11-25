# Prompt per ChatGPT: nuovi reparti dell'ospedale di MedlyMate

Copia tutto il blocco qui sotto in ChatGPT. Poi incolla la sua risposta (il JSON) a Claude: i reparti entrano in `src/core/ospedale.js` (dati) e `app/src/ospedale3d/reparti.js` (modello 3D).

```text
Sei un game designer e un medico. Mi aiuti a progettare i reparti di un ospedale da costruire in MedlyMate,
un'app web italiana per studenti di Medicina e Odontoiatria dell'Università di Trieste.

COME FUNZIONA IL GIOCO
- Lo studente guadagna MedlyPoints studiando (circa 300-350 a settimana con uno studio regolare).
- Con i MedlyPoints fa crescere il suo ospedale 3D in sei stadi, in quest'ordine:
  1. ambulatorio (livello 1, gratis)
  2. poliambulatorio (livello 3, 400)
  3. clinica (livello 6, 900)
  4. zona = ospedale di zona (livello 10, 1600)
  5. regionale = ospedale regionale (livello 15, 2600)
  6. policlinico = policlinico universitario (livello 20, 4000)
- Ogni reparto appartiene a uno stadio: si può comprare solo dopo aver raggiunto quello stadio.
  Ogni reparto si compra una volta sola.
- Prezzi per stadio (MedlyPoints):
  ambulatorio 120-250 · poliambulatorio 250-400 · clinica 350-500 · zona 450-650 ·
  regionale 550-800 · policlinico 700-1000.
  Regola: con una settimana di studio regolare si deve poter comprare circa un reparto.

REPARTI CHE ESISTONO GIÀ (non ripeterli, non usare i loro colori)
- laboratorio, "Laboratorio analisi", ambulatorio, 200, #9B6CF0 (provette sul tetto)
- giardino, "Giardino", ambulatorio, 150, #6FCF7F (alberi, aiuole, fontana)
- radiologia, "Radiologia", poliambulatorio, 300, #4C8DF6 (anello della TAC)
- odontoiatria, "Odontoiatria", poliambulatorio, 300, #36D995 (un dente)
- biblioteca, "Biblioteca", poliambulatorio, 250, #C9A27A (pila di libri)
- sala-operatoria, "Sala operatoria", clinica, 450, #2BA392 (lampada scialitica)
- pediatria, "Pediatria", clinica, 400, #F2B33D (palloni colorati)
- pronto-soccorso, "Pronto soccorso", zona, 550, #E5484D (croce rossa e ambulanza)
- cardiologia, "Cardiologia", zona, 500, #F25F8C (un cuore)
- terapia-intensiva, "Terapia intensiva", regionale, 650, #5AC8D8 (antenna con faro)
- eliporto, "Eliporto", policlinico, 800, #AEBFBC (piattaforma con la H)

COLORI GIÀ USATI DALL'APP (evitali o stai lontano almeno 25° di tinta):
#0E2A2B, #12302F, #183C3B (fondi scuri), #36D995 e #128470 (azione), #F0B94A (oro dei MedlyPoints),
più i colori dei reparti qui sopra. Il rosso #E5484D è riservato al pronto soccorso.
Ogni colore nuovo deve: essere unico, distinguibile dagli altri a colpo d'occhio, leggibile come tetto
su un fondo verde petrolio scuro (#0E2A2B) e su fondo chiaro (#EEF5F3), non essere grigio puro.

COME SONO FATTI I MODELLI 3D (Three.js, solo forme semplici costruite in codice, niente file esterni)
- Ogni reparto è un padiglione di base uguale per tutti: corpo 1,8 (largo) × 1,1 (alto) × 1,5 (profondo),
  facciata nel colore del reparto schiarito, tetto e una fascia luminosa nel colore del reparto, una porta.
- Sopra il tetto c'è il SEGNO che lo fa riconoscere: deve stare in un ingombro di 1,2 × 1,2 × 1,0 (alto).
  Può anche avere un piccolo oggetto davanti alla porta (come l'ambulanza del pronto soccorso), entro 1 di distanza.
- Forme disponibili: box (lati), cilindro (raggio sopra, raggio sotto, altezza), sfera (raggio),
  cono (raggio, altezza), toro (raggio, spessore), icosaedro (raggio), forma 2D estrusa (contorno + spessore).
  Ogni forma ha: posizione (x, y, z, con y = 0 sul tetto), rotazione in gradi se serve, colore hex,
  e se è luminosa (emissiva sì/no). Al massimo 8 forme per segno.
- Il segno deve essere un'icona leggibile da lontano, non un dettaglio realistico: pensa a un'insegna 3D.

COSA TI CHIEDO
Proponi 30 reparti nuovi, distribuiti così: 4 ambulatorio, 5 poliambulatorio, 6 clinica, 6 zona,
5 regionale, 4 policlinico. Usa reparti e servizi veri di un ospedale italiano (clinici, diagnostici,
chirurgici, di supporto come farmacia ospedaliera, mensa, aule e simulazione per gli studenti),
con un buon equilibrio tra Medicina e Odontoiatria (almeno 4 legati all'odontoiatria).
Niente simboli religiosi, politici o militari.

FORMATO DELLA RISPOSTA
Solo un blocco JSON valido: un array di oggetti, ciascuno così:
{
  "id": "nome-in-minuscolo-con-trattini-senza-accenti",
  "nome": "Nome in italiano come in un'insegna d'ospedale",
  "stadio": "ambulatorio | poliambulatorio | clinica | zona | regionale | policlinico",
  "costo": 300,
  "colore": "#RRGGBB",
  "descrizione": "Una frase in italiano, massimo 70 caratteri, che dice a cosa serve",
  "segno": {
    "idea": "In una frase: che cosa rappresenta il segno sul tetto",
    "forme": [
      { "forma": "box | cilindro | sfera | cono | toro | icosaedro | estrusa",
        "misure": { ... secondo la forma ... },
        "posizione": [x, y, z],
        "rotazione": [x, y, z],
        "colore": "#RRGGBB",
        "luminosa": true }
    ]
  }
}
Per "estrusa" metti in "misure" il contorno come lista di punti [x, y] e lo spessore.
Prima del JSON non scrivere niente; dopo il JSON scrivi una tabella riassuntiva (id, nome, stadio, costo, colore).
Controlla tu stesso che: gli id siano unici, i colori unici e lontani tra loro, i prezzi nelle fasce, ogni
segno stia nell'ingombro.
```
