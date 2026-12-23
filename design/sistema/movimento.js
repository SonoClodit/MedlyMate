// Token di movimento per motion/react (Motion per React, gratuito). Stessi valori di tokens.css.
// 25/11/2026: tutto un po' più lento e morbido (circa +25%), tranne il passaggio a Focus e la luce di Focus.
// Con "riduci movimento" usare useReducedMotion() e le varianti `ridotto`.

export const curvaUscita = [0.23, 1, 0.32, 1];
// Curva "da foglio iOS": parte decisa e si posa lentamente. Per aperture, pannelli, interruttori.
export const curvaIos = [0.32, 0.72, 0, 1];

export const durate = {
  pressione: 0.14,
  comparsa: 0.28,
  schermata: 0.36,
  progresso: 0.75,
  sigillo: 0.85,
  focus: 0.45,
};

// Molle per gesti e fogli trascinabili (fisica, non durata fissa).
export const molle = {
  foglio: { type: 'spring', stiffness: 300, damping: 36, mass: 1 },
  tasto: { type: 'spring', stiffness: 460, damping: 30 },
  // Feedback tattile di pulsanti, chip e voci del dock (Esami e nuovo guscio).
  tocco: { type: 'spring', stiffness: 450, damping: 32 },
  // Indicatore che scivola sotto il dito (barra, schede, segmenti): rapido, senza rimbalzo percettibile.
  indicatore: { type: 'spring', stiffness: 560, damping: 42, mass: 0.85 },
  // Sezioni che si aprono e si chiudono, con la freccia che gira insieme: morbide, appena elastiche.
  sezione: { type: 'spring', stiffness: 380, damping: 37, mass: 0.9 }, // smorzamento critico: nessun rimbalzo, nessuno schiacciamento
};

// Avvisi (toast, banner): arrivano e se ne vanno dallo stesso lato; l'uscita è più rapida dell'entrata.
// verso: 1 dal basso (toast), -1 dall'alto (banner). Uso: <motion.div {...motoAvviso(ridotto)} />
export const motoAvviso = (ridotto, verso = 1) => ({
  initial: ridotto ? { opacity: 0 } : { opacity: 0, y: 14 * verso },
  animate: { opacity: 1, y: 0 },
  exit: ridotto ? { opacity: 0, transition: { duration: 0.12 } } : { opacity: 0, y: 10 * verso, transition: { duration: 0.2, ease: curvaUscita } },
  transition: { duration: 0.32, ease: curvaIos },
});

// Pressione dei pulsanti: piccola, rapida, mai su un'azione ripetuta di continuo.
export const pressione = { scale: 0.97, transition: { duration: durate.pressione, ease: curvaUscita } };

// Entrata della schermata, solo al cambio di scheda.
export const schermata = {
  iniziale: { opacity: 0, y: 8 },
  visibile: { opacity: 1, y: 0, transition: { duration: durate.schermata, ease: curvaUscita } },
  ridotto: { opacity: 1, y: 0, transition: { duration: 0.14 } },
};

// Transizioni tra pagine (solo transform e opacity, mai scale sulla scena 3D).
// Dock: la pagina nuova entra di 14 px dal lato verso cui scorre la pillola, la vecchia esce di 14 px dal lato opposto.
export const curvaPagina = [0.22, 1, 0.36, 1];
export const pagina = {
  scarto: 14,
  entra: 0.16,
  esce: 0.06,
  focusEntra: 0.24,
  focusEsce: 0.16,
  profiloEntra: 0.2,
  schedaScarto: 10,
  scheda: 0.18,
};

// Sigillo: il monogramma MM impresso quando le ore di un esame sono coperte o la giornata è completa.
export const sigillo = {
  iniziale: { opacity: 0, scale: 1.6, rotate: -12 },
  visibile: {
    opacity: 0.9, scale: 1, rotate: -12,
    transition: { duration: durate.sigillo, ease: curvaUscita, opacity: { duration: 0.3 } },
  },
  ridotto: { opacity: 0.9, scale: 1, rotate: -12, transition: { duration: 0 } },
};

// Entrata in Focus: la luce si accende dall'alto.
export const luceFocus = {
  iniziale: { opacity: 0 },
  visibile: { opacity: 1, transition: { duration: durate.focus, ease: curvaUscita } },
};
