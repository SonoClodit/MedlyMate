---
name: MedlyMate
description: Il piano di studio per Medicina e Odontoiatria a Trieste, nello stile di una sala operatoria.
colors:
  sala-illuminata: "#EEF5F3"
  camice-bianco: "#FFFFFF"
  telo-chiaro: "#DCEBE7"
  traccia: "#E1EDE9"
  inchiostro-sala: "#0D2424"
  inchiostro-secondario: "#2F4A48"
  inchiostro-terzo: "#4B6663"
  camice-scuro: "#0B6B5C"
  verde-grafica: "#128470"
  verde-marchio: "#0B7A52"
  verde-tenue: "#D4ECE5"
  recupero-mattone: "#C2410C"
  lezione-blu: "#2563C9"
  impegno-viola: "#8B4FC2"
  oro-sigillo: "#8F6200"
  oro-medlypoints: "#F0B94A"
  oro-testo: "#8A5C00"
  telo-di-notte: "#0B2223"
  superficie-notte: "#12302F"
  superficie-notte-2: "#183C3B"
  smeraldo-acceso: "#36D995"
  scena-fondo: "#0E2A2B"
  scena-alto: "#1D4C4A"
  focus-fondo: "#071A1A"
  focus-superficie: "#0F2A2A"
  focus-testo-secondario: "#94B3AB"
  luce-scialitica: "#F4FBF8"
  bordo-campo: "#738B88"
  bordo-campo-notte: "#6A9089"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "4rem"
    fontWeight: 300
    lineHeight: 1
  headline:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 650
    lineHeight: 1.15
  title:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 650
    lineHeight: 1.25
  body:
    fontFamily: "Manrope, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  detail:
    fontFamily: "Manrope, system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  campo: "10px"
  riga: "16px"
  scheda: "22px"
  focus: "40px"
  pillola: "999px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
  s-8: "72px"
components:
  button-primary:
    backgroundColor: "{colors.camice-scuro}"
    textColor: "{colors.camice-bianco}"
    rounded: "{rounded.pillola}"
    padding: "0 20px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.camice-bianco}"
    textColor: "{colors.inchiostro-secondario}"
    rounded: "{rounded.pillola}"
    padding: "0 16px"
    height: "48px"
  button-text:
    textColor: "{colors.camice-scuro}"
    rounded: "{rounded.pillola}"
    padding: "0 12px"
    height: "48px"
  card:
    backgroundColor: "{colors.camice-bianco}"
    rounded: "{rounded.scheda}"
    padding: "16px"
  row:
    backgroundColor: "{colors.telo-chiaro}"
    rounded: "{rounded.riga}"
    padding: "12px"
  input:
    backgroundColor: "{colors.sala-illuminata}"
    textColor: "{colors.inchiostro-sala}"
    rounded: "{rounded.campo}"
    height: "44px"
    padding: "0 12px"
  chip-verde:
    backgroundColor: "{colors.verde-tenue}"
    textColor: "{colors.camice-scuro}"
    rounded: "{rounded.pillola}"
    height: "24px"
    padding: "0 10px"
  focus-button:
    backgroundColor: "{colors.smeraldo-acceso}"
    textColor: "{colors.focus-fondo}"
    rounded: "{rounded.pillola}"
    size: "76px"
---

# Design System: MedlyMate

## Overview

**Creative North Star: "La sala operatoria"**

MedlyMate è un turno in ospedale per chi studia Medicina: il telo verde petrolio, l'acciaio, la luce bianca della scialitica e l'oro dei MedlyPoints. Lo studio è il lavoro, l'ospedale 3D al centro cresce con quello. È un'app da usare tutti i giorni su iPhone e iPad (anche da computer), quindi l'aspetto è preciso e calmo: superfici chiare e ordinate di giorno ("sala illuminata"), petrolio profondo di sera ("sala di notte"), e due ambienti sempre scuri, la scena dell'ospedale e Focus, il "santuario dello studio".

La densità è quella di un'app di lavoro: schede con dentro righe, numeri grandi solo dove contano (ore, giorni all'esame, MedlyPoints), testo in frasi intere e in italiano semplice. Il gioco è professionale, non infantile: premi come sigillo, timbri, corona d'alloro e reparti, mai emoji, coriandoli o mascotte.

Rifiuti confermati: niente emoji, niente etichette in maiuscolo sopra i titoli, niente vetro fuori da navigazione e pillola Focus, niente rosso per lo studio (il recupero è arancio mattone), niente colori di attività che si confondono tra loro.

**Key Characteristics:**
- Due temi (chiaro, scuro) più automatico, con la scena e Focus scuri in entrambi.
- Un verde d'azione per tema, oro riservato a MedlyPoints e premi.
- Bricolage Grotesque per titoli e numeri, Manrope per il testo.
- Schede morbide (22 px) con ombra lunga e leggera; righe e campi più squadrati dentro.
- Movimento con molla e uscita morbida, sempre rispettoso di "riduci movimento".

## Colors

Telo verde petrolio e acciaio chiaro, un verde d'azione deciso, l'oro come unico colore caldo di premio; le attività hanno colori propri e distinti.

### Primary
- **Camice scuro** (#0B6B5C; nel buio Smeraldo acceso #36D995): pulsanti principali, link, testo d'azione, tasto Focus su computer.
- **Verde grafica** (#128470; nel buio #36D995): anelli, barre, studio fatto; studio da fare nello stesso verde a righe (`.tratteggio`).

### Secondary
- **Oro MedlyPoints** (#F0B94A): la Moneta MM, importi, bordo dei reparti speciali, foglie della corona nel buio. Sul chiaro il testo in oro usa **Oro testo** (#8A5C00) e i premi **Oro sigillo** (#8F6200).

### Tertiary (colori delle attività, solo nelle barre e nel turno)
- **Lezione blu** (#2563C9 / #6FA8FF): lezioni e tirocini.
- **Impegno viola** (#8B4FC2 / #C59BF2): impegni personali.
- **Recupero mattone** (#C2410C / #FF8F5E): recuperi, errori e "a rischio".

### Neutral
- **Sala illuminata** (#EEF5F3): fondo della pagina nel chiaro. **Telo di notte** (#0B2223) nel buio.
- **Camice bianco** (#FFFFFF): schede. Nel buio **Superficie notte** (#12302F) e (#183C3B).
- **Telo chiaro** (#DCEBE7): fasce, righe dentro le schede, tab non attive.
- **Inchiostro sala** (#0D2424), **secondario** (#2F4A48), **terzo** (#4B6663): testo principale, secondario, dettagli.
- **Focus** (#071A1A, #0F2A2A, testo secondario #94B3AB): l'ambiente di Focus, uguale nei due temi.

### Named Rules
**The Oro Rule.** L'oro è solo per MedlyPoints e premi (sigillo, timbri, corona, reparti speciali). Mai per pulsanti o stati.
**The Attività Rule.** Lezioni, impegni, recuperi e studio devono restare distinti tra loro (ΔE ≥ 25) e dal fondo: lo controlla `test/sistema.test.js`. Un colore che lo fa fallire non va bene.
**The Contrasto Rule.** Testo ≥ 4,5:1, grafica ≥ 3:1 in entrambi i temi, verificati dai test.

## Typography

**Display Font:** Bricolage Grotesque (con Manrope, system-ui)
**Body Font:** Manrope (con system-ui, -apple-system)

**Character:** Bricolage dà carattere ai titoli e ai numeri (ore, giorni, punti) con le cifre tabulari; Manrope è pulito e leggibile per frasi intere.

### Hierarchy
- **Display** (300, 4rem, 1): il cronometro di Focus.
- **Headline** (650, 1.75rem): titolo della pagina (Piano, Buongiorno).
- **Title** (650, 1.25rem): titolo di sezione e di scheda.
- **Body** (400, 1rem, 1.5): frasi, massimo circa 60–66 caratteri per riga (`max-w-[60ch]`).
- **Detail** (600, 0.8125rem): righe sotto i titoli, date, ore; con `numeri` per le cifre tabulari.

### Named Rules
**The Frase Intera Rule.** Etichette e aiuti sono frasi in italiano semplice, mai sigle o maiuscolo spaziato sopra i titoli.

## Layout

Una colonna su telefono con margine di 16 px; da 744 px (tablet) griglie a due colonne dove servono; da 1180 px (desktop) barra laterale a sinistra e contenuto in due colonne. Spaziatura su base 4 (4, 8, 12, 16, 24, 32, 48, 72). Su telefono e iPad la navigazione è una barra di vetro in basso con Focus al centro, rialzato; il contenuto lascia lo spazio sotto. Bersagli di tocco ≥ 44 px (48 per le azioni, 76 per il tasto Focus).

## Elevation & Depth

Profondità ibrida: schede su fondo tonale con un'ombra lunga e leggera, righe e fasce interne piatte e tonali. Il vetro solo per la navigazione e la pillola di Focus. Le scene scure hanno la luce della scialitica (gradiente radiale dall'alto) al posto delle ombre.

### Shadow Vocabulary
- **Scheda** (`box-shadow: 0 1px 2px rgba(13,36,36,0.06), 0 12px 30px -16px rgba(13,52,50,0.28)`): tutte le schede.
- **Tasto Focus** (`box-shadow: 0 10px 24px -8px var(--ombra-azione)`): il cerchio verde rialzato della barra.
- **Conferma** (`box-shadow: 0 -12px 30px -12px rgba(0,0,0,0.45), inset 0 0 0 2px var(--grafica)`): la richiesta di conferma che sale dal fondo di un foglio.

## Shapes

Forme morbide e mediche: schede da 22 px, righe da 16, campi da 10, pulsanti e chip a pillola, Focus con raggi da 40. Bordi sottili come ombra interna da 1 px (`bordo-sottile`), mai linee spesse. Icone lineari a 1,5 di tratto. Il sigillo, i timbri e la corona d'alloro sono le uniche forme decorative.

## Components

### Buttons
- **Shape:** pillola, altezza 48 px (44 nelle righe).
- **Primary:** fondo Camice scuro, testo bianco, grassetto, 0 20 px.
- **Secondary:** bordo sottile, testo inchiostro secondario. **Text:** solo testo in Camice scuro.
- **Press:** si rimpicciolisce appena alla pressione (molla); disattivato al 50%.
- **Salva:** `PulsanteSalva` diventa verde con la spunta "Salvato" se va bene, resta fermo se no e l'errore compare in rosso sotto il campo.

### Chips
- **Style:** fondo Verde tenue, testo Camice scuro, 24 px. Badge "A rischio" con bordo e testo mattone.

### Cards / Containers
- **Corner Style:** 22 px. **Background:** Camice bianco / Superficie notte. **Shadow:** Scheda. **Padding:** 16, 20 da tablet. Dentro, righe tonali da 16 px e pannelli a scomparsa (`details`) con bordo sottile.

### Inputs / Fields
- **Style:** classe `.campo`: fondo `--campo` (Sala illuminata nel chiaro, Telo di notte nel buio) che si stacca dalla scheda, bordo `--bordo-campo` da 1,5 px (#738B88 / #6A9089, ≥ 3:1), raggio 10, altezza 48.
- **Date e orari:** stessa altezza, testo a sinistra, icona calendario o orologio a destra, tutto il campo apre il selettore; su telefono le coppie Dal/Al vanno una sotto l'altra.
- **Focus:** anello interno verde grafica da 2 px. **Error:** anello mattone e messaggio sotto il campo.

### Navigation
- Telefono e iPad: barra di vetro in basso (Ospedale, Turno, Focus, Piano, Profilo), Focus al centro come cerchio verde rialzato; scheda attiva in Telo chiaro. Computer: barra laterale con il pulsante Focus pieno in alto. Tab del Piano come segmenti a pillola.

### Focus (signature)
Ambiente scuro proprio: quadrante a scialitica di 12 lampade che si accendono con il progresso, luce che respira, pausa che spegne l'ambiente.

### Corona d'alloro (signature)
Una foglia per ogni esame del corso, d'oro quando è superato; le nuove spuntano una dopo l'altra.

## Do's and Don'ts

### Do:
- **Do** usare i token di `design/sistema/tokens.css` (nomi italiani: `--azione`, `--grafica`, `--superficie`) e mai i colori della palette PRD direttamente.
- **Do** tenere la scena dell'ospedale e Focus scuri in entrambi i temi.
- **Do** dare a ogni controllo almeno 44 px e un nome accessibile che contenga il testo visibile.
- **Do** rispettare "riduci movimento": niente animazioni di ingresso, molle o luci che respirano.
- **Do** scrivere frasi intere in italiano, con il perché delle cose ("Appello il 10 febbraio, tra 77 giorni").

### Don't:
- **Don't** usare emoji, etichette in maiuscolo sopra i titoli o il vetro fuori da navigazione e pillola Focus.
- **Don't** usare l'oro per qualcosa che non sia un premio o i MedlyPoints.
- **Don't** usare il rosso per lo studio: i recuperi sono arancio mattone.
- **Don't** introdurre un colore di attività senza passare `test/sistema.test.js`.
- **Don't** cambiare logo o icone del kit approvato (`design/brand/kit/`).
