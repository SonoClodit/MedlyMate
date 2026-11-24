# MedlyMate — identità visiva (riferimento ufficiale dal 24/11/2026)

Le immagini in `riferimenti/` sono **riferimenti visivi** (render raster), non asset definitivi.
Non usarle nell'app, come icona o nel manifest.

## Approvato

**Prodotto e personalità**
- Nome: MedlyMate. Wordmark: MEDLYMATE.
- AI companion per studenti di Medicina: organizza lo studio, pianifica gli esami, accompagna il percorso.
- Personalità: amichevole e rassicurante, intelligente e affidabile, moderna e tecnologica, elegante e minimal, premium ma accessibile.
- Direzione creativa: **Continuous Learning / Intelligent Companion**. Comunica continuità, apprendimento, accompagnamento, intelligenza. Niente estetica da ospedale o da software medico tradizionale.

**Monogramma (elemento centrale dell'identità)**
- Due M intrecciate in un unico simbolo, come un nastro continuo.
- Terminali arrotondati, connessione centrale, simmetria ed equilibrio.
- Deve funzionare anche senza la scritta.
- Il concept è approvato; la ricostruzione vettoriale definitiva no (vedi sotto).

**Palette**

| Nome | HEX |
|---|---|
| Deep Green | `#0B1F18` |
| Emerald | `#0E8F5B` |
| Green Mint | `#34E29C` |
| Soft Mint | `#E6FAF1` |
| White | `#FFFFFF` |

**Finitura ibrida**: logo ufficiale e uso quotidiano **piatti** (flat); gradienti e luce controllata solo in animazioni e splash screen.

**Wordmark**: geometrico, elegante, minimal, Medium/Semibold, carattere simile a Sora o Manrope. MEDLY in Deep Green (su chiaro) o bianco (su scuro), MATE in Emerald.

## Da finalizzare

1. **Ricostruzione vettoriale del monogramma**: geometria definitiva, spessori, raggi, versione per le piccole dimensioni. I precedenti SVG semplificati non sono il logo.
2. **Payoff**: proposto "IL TUO COPILOT PER MEDICINA". Da confermare (vedi note).
3. **Carattere del wordmark**: Sora o Manrope (entrambi con licenza libera SIL OFL), lettere da convertire in tracciati.
4. **Asset finali**: primary logo, horizontal logo, monogramma isolato, versioni chiara/scura/monocromatica; app icon 1024×1024, icone iOS/Android/PWA, favicon; animazione.
5. **Animazione** (1,5–2 s): compare MEDLYMATE → le lettere si avvicinano → le due M si fondono → compare il monogramma → riflesso Emerald/Mint → il logo si stabilizza.
6. **Rapporto con l'interfaccia dell'app**: l'app usa ancora lo stile "Carta e inchiostro" (sfondo carta, accento `#1F5E4B`, Newsreader e Instrument Sans). Va deciso come portarla alla nuova palette.

## Note tecniche (verificate)

Contrasto dei colori (WCAG; testo normale ≥ 4,5:1, testo grande e grafica ≥ 3:1):

| Combinazione | Contrasto | Uso |
|---|---|---|
| Green Mint su Deep Green | 10,2:1 | ottimo, anche per testo |
| White su Deep Green | 17,2:1 | ottimo |
| Emerald su White | 4,1:1 | logo e testo grande sì, testo piccolo no |
| Emerald su Deep Green | 4,2:1 | logo e testo grande sì, testo piccolo no |
| Green Mint su White | 1,7:1 | **no**: su fondi chiari il simbolo va in Emerald o Deep Green |
| Soft Mint su White | 1,1:1 | solo come fondo, mai come bordo o testo |

- "Copilot" è un marchio usato da Microsoft (Microsoft Copilot, GitHub Copilot): nel payoff è un rischio da valutare.
- Prima dell'uso pubblico serve una ricerca sui marchi (banche dati e ricerca per immagini): monogrammi a nastro con la M sono diffusi.

## Controlli sugli asset finali (quando arrivano)

- SVG davvero vettoriale: niente immagini incorporate, niente `<text>` (lettere in tracciati), niente filtri nella versione flat.
- PNG con trasparenza reale (canale alfa), alle misure richieste.
- Leggibilità a 16, 32 e 64 px; versione monocromatica e in negativo.
- Geometria: simmetria, spessori e raggi coerenti, angoli esatti, centratura ottica.
- Compatibilità con l'app: icone del manifest (192, 512, maskable con margine di sicurezza), `apple-touch-icon` 180 px senza trasparenza, favicon.
