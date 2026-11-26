# MedlyMate: kit del logo (direzione B, "Doppio nastro")

La direzione B è stata scelta il 24/11/2026. Tutti i file sono vettori veri (tracciati, nessun testo, immagine o filtro)
oppure PNG generati da quei vettori. Si rigenerano con `sorgenti/costruisci_kit.py` (vedi in fondo).

## L'idea

Due M intrecciate come un nastro. La V esterna passa sopra le gambe, le gambe passano sopra la V interna: un intreccio
vero, simmetrico, con la connessione al centro. La V interna ricorda la spunta con cui lo studente segna lo studio fatto.

## Costruzione

Tela di 256 unità. Tutte le misure derivano da tre numeri:

| | Principale | In negativo | Piccole dimensioni |
|---|---|---|---|
| Spessore del nastro (x) | 30 | 30 | 36 |
| Spazio dell'intreccio | 9 | 10 | 16 |
| Angolo delle diagonali | 45° | 45° | 45° |

- Gambe verticali, terminale in basso arrotondato con raggio x/2, taglio orizzontale in alto.
- V esterna allineata ai bordi esterni delle gambe; V interna identica, a distanza "spazio" dalla prima.
- Gli spazi sono tagli nella forma, non maschere né tratti bianchi: il logo funziona su qualsiasi fondo.
- In negativo (chiaro su scuro) lo spazio è 1 unità più largo, perché il chiaro sul fondo scuro sembra più spesso.
- Il simbolo è centrato in verticale 2 unità sopra il centro geometrico (centro ottico).

## File

| Cartella | Contenuto |
|---|---|
| `simbolo/` | monogramma in Emerald, Deep Green, nero (su chiaro), Green Mint e bianco (su scuro, versione in negativo); `monogramma-piccolo-*` per 16–48 px |
| `logo/` | `verticale-*` (logo principale), `orizzontale-*`, `wordmark-*`; varianti `chiaro`, `scuro`, `deep-green`, `nero`, `bianco` |
| `png/` | gli stessi loghi in PNG trasparente, larghi 1200 px; monogrammi 1024 × 1024 |
| `icone/` | `app-icon-1024.png`, `apple-touch-icon.png` (180), `icona-192.png`, `icona-512.png`, `icona-maskable-512.png`, `favicon.svg`, `favicon.ico` (16, 32, 48), `favicon-16/32/48.png`, `icona-monochrome-192/512.png` (simbolo bianco su trasparente, per le icone a tema di Android); sorgenti SVG in `icone/sorgenti/` |
| `presentazione/` | tavola con le prove d'uso (`tavola.html`, slide in `slide/`) |
| `sorgenti/` | geometria (`monogramma.py`), scritta (`wordmark.py`), generatore (`costruisci_kit.py`), carattere Manrope SemiBold con licenza OFL |

## Colori

| Nome | HEX | RGB | Dove |
|---|---|---|---|
| Deep Green | `#0B1F18` | 11 31 24 | MEDLY su chiaro, fondo delle icone e delle versioni scure |
| Emerald | `#0E8F5B` | 14 143 91 | simbolo su chiaro, MATE |
| Green Mint | `#34E29C` | 52 226 156 | simbolo su scuro (mai su fondi chiari: 1,7:1) |
| Soft Mint | `#E6FAF1` | 230 250 241 | solo fondi |
| White | `#FFFFFF` | 255 255 255 | MEDLY e simbolo su scuro |

Combinazioni approvate:
- **su chiaro** (bianco, Soft Mint): simbolo Emerald, MEDLY Deep Green, MATE Emerald (`*-chiaro`);
- **su scuro** (Deep Green): simbolo Green Mint, MEDLY bianco, MATE Emerald (`*-scuro`);
- **a un colore**: tutto Deep Green, nero o bianco;
- **icone**: fondo Deep Green, simbolo Green Mint (10,2:1).

Logo e uso quotidiano sempre piatti; gradienti e luce solo in animazioni e splash.

## Carattere della scritta

Manrope SemiBold (600), spaziatura +6 %, lettere convertite in tracciati. Scelto su Sora perché nella parola MEDLYMATE
la Y di Sora quasi tocca la M che segue. Licenza SIL OFL (`sorgenti/font/OFL.txt`).

## Proporzioni dei loghi

- x = spessore del nastro.
- **Orizzontale**: altezza delle maiuscole = 0,40 × altezza del simbolo; spazio tra simbolo e scritta = 1,5 x.
- **Verticale** (logo principale): altezza delle maiuscole = 0,26 × altezza del simbolo; spazio = 1,2 x.

## Area di rispetto e misure minime

- Attorno al logo lasciare almeno **x** libero su ogni lato. Nei file è già incluso.
- Simbolo principale: da 48 px in su. Sotto i 48 px usare `monogramma-piccolo-*` (leggibile fino a 16 px).
- Logo orizzontale: almeno 160 px di larghezza. Logo verticale: almeno 100 px. Più piccolo: solo il simbolo.

## Da non fare

- Non ridisegnare, deformare, ruotare o cambiare gli spessori del simbolo.
- Non usare Green Mint su fondi chiari, né Emerald per testo piccolo.
- Non aggiungere ombre, contorni o gradienti al logo piatto.
- Non riempire gli spazi dell'intreccio: sono parte del segno.
- Non comporre la scritta con un altro carattere o con il testo vivo: usare i file.
- Non mettere il logo su foto o fondi che ne riducono il contrasto.

## Verifiche fatte

- Audit SVG: nessun testo, immagine o filtro; angoli esatti, simbolo centrato.
  L'unico avviso è un angolo di 108° in una lettera di Manrope, che appartiene al disegno del carattere.
- Leggibilità a 16, 24, 32 e 64 px; versione a un colore e in negativo.
- PNG delle icone senza trasparenza (richiesto da iOS per `apple-touch-icon`); loghi e monogrammi PNG con canale alfa reale.
- Icona maskable: il simbolo sta dentro il cerchio di sicurezza (80 % del lato).

## Rigenerare il kit

```bash
pip install shapely fonttools brotli uharfbuzz
cd design/brand/kit/sorgenti
python3 costruisci_kit.py font/manrope-600.ttf      # SVG
```

I PNG si fanno con `render_png.py` della skill logo-design, dalle sorgenti SVG. Le icone dell'app vanno poi messe
su fondo pieno Deep Green.

## Ancora aperto

- Payoff "Dal piano al camice" (26/11/2026): accanto alla scritta, mai dentro i loghi.
- Animazione del logo (1,5–2 s) e splash screen.
- Icone nell'app (`icone/` alla radice, manifest, `sw.js`) e passaggio dell'interfaccia alla nuova palette.
- Ricerca sui marchi prima dell'uso pubblico.

## Correzioni

- 24/11/2026: `apple-touch-icon.png` era un quadrato Deep Green senza il simbolo (l'icona della schermata Home di iPhone e iPad). Rigenerato a 180 × 180, senza trasparenza, da `icone/sorgenti/app-icon.svg`. Aggiunte le icone monocromatiche da `icone/sorgenti/app-icon-monochrome.svg`.
- Icone sulla schermata Home: iOS usa una sola icona per le app web (niente varianti scure o colorate); in modalità colorata la tinge da sé. Fondo Deep Green e simbolo Green Mint (10,2:1) restano leggibili in chiaro, scuro e colorato. Controllare sempre che il simbolo si veda davvero nel PNG, non solo nell'SVG.
