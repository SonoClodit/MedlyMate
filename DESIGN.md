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
Colors: primary: camice-scuro #0B6B5C; secondary: oro-medlypoints #F0B94A; tertiary: lezione-blu #2563C9; neutral: sala-illuminata #EEF5F3; primary: verde-grafica #128470 (+3 more in the sidecar)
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
