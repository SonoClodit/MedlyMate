---
name: MedlyMate
description: Il piano di studio per Medicina e Odontoiatria a Trieste, nello stile di una sala operatoria.
colors:
  sala-illuminata: "#F3F6F4"
  camice-bianco: "#FFFFFF"
  telo-chiaro: "#E8EEEB"
  traccia: "#E3EBE7"
  inchiostro-sala: "#0F1F1A"
  inchiostro-secondario: "#44574F"
  inchiostro-terzo: "#4F635B"
  camice-scuro: "#0B7A52"
  verde-grafica: "#0C7A54"
  verde-marchio: "#0B7A52"
  verde-tenue: "#DDF1E8"
  recupero-mattone: "#C2410C"
  lezione-blu: "#2563C9"
  impegno-viola: "#8B4FC2"
  oro-sigillo: "#8F6200"
  oro-medlypoints: "#F5B800"
  oro-testo: "#8A5C00"
  telo-di-notte: "#0B1814"
  superficie-notte: "#132520"
  superficie-notte-2: "#1B3029"
  smeraldo-acceso: "#34E29C"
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
    height: "48px"
    padding: "0 14px"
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

<!-- impeccable:design-map -->
Name: MedlyMate
Colors: primary: camice-scuro #0B7A52; secondary: oro-medlypoints #F5B800; tertiary: lezione-blu #2563C9; neutral: sala-illuminata #F3F6F4; primary: verde-grafica #0C7A54 (+3 more in the sidecar)
Fonts: Bricolage Grotesque (display, headline, title); Manrope (body, detail)
Spacing: s-1 4px, s-2 8px, s-3 12px, s-4 16px, s-5 24px, s-6 32px, s-7 48px, s-8 72px
Radius: campo 10px, riga 16px, scheda 22px, focus 40px, pillola 999px
North Star: "La sala operatoria"
Rules:
- The Oro Rule. Oro solo per MedlyPoints e premi.
- The Attività Rule. Colori delle attività distinti (ΔE ≥ 25), controllati dai test.
- The Contrasto Rule. Testo ≥ 4,5:1, grafica e bordi dei campi ≥ 3:1, nei due temi.
- The Frase Intera Rule. Frasi intere in italiano, niente maiuscolo sopra i titoli.
Elevation:
- Scheda: 0 1px 2px rgba(13,36,36,0.06), 0 12px 30px -16px rgba(13,52,50,0.28)
- Tasto Focus: 0 10px 24px -8px var(--ombra-azione)
- Conferma: 0 -12px 30px -12px rgba(0,0,0,0.45), inset 0 0 0 2px var(--grafica)
Don't:
- Don't usare emoji, né vetro fuori da navigazione e pillola Focus.
- Don't usare il rosso per lo studio (recupero = mattone).
- Don't cambiare logo e icone del kit.
Do:
- Do usare i token (`--azione`, `--grafica`, `--campo`…), mai la palette PRD.
- Do tenere scena e Focus scuri nei due temi.
- Do bersagli ≥ 44 px, nome accessibile con il testo visibile.
- Do rispettare "riduci movimento".
- Do dire il perché ("Appello il 10 febbraio, tra 77 giorni").
Map: test/sistema.test.js
Map: design/sistema/tokens.css
Map: design/brand/kit/
Full: .impeccable/design-full.md (read a section when you need its detail)

## Fase C (02/12/2026)

I valori di colore qui sopra sono quelli di `design/sistema/tokens.css` dopo la Fase C (stessi nomi di token, valori nuovi: sala illuminata #F3F6F4, azione #0B7A52, grafica #0C7A54, sala di notte #0B1814, accento notte #34E29C, oro #F5B800). Il verde della grafica è stato scurito rispetto al prototipo per leggersi anche come testo (4,5:1) su bianco, fondo e fasce. Navigazione: Oggi, Piano, Focus (al centro), Ospedale, Community; Profilo dall'avatar. La luce dell'ospedale 3D segue l'ora (giorno, tramonto, sera) solo nel Mondo. Contrasti controllati da `test/sistema.test.js`. Il dettaglio delle schermate è in `CLAUDE.md`.
