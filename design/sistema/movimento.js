// Token di movimento per motion/react (Motion per React, gratuito). Stessi valori di tokens.css.
// Con "riduci movimento" usare useReducedMotion() e le varianti `ridotto`.

export const curvaUscita = [0.23, 1, 0.32, 1];

export const durate = {
  pressione: 0.12,
  comparsa: 0.22,
  schermata: 0.28,
  progresso: 0.6,
  sigillo: 0.7,
  focus: 0.45,
};

// Molle per gesti e fogli trascinabili (fisica, non durata fissa).
export const molle = {
  foglio: { type: 'spring', stiffness: 420, damping: 40, mass: 1 },
  tasto: { type: 'spring', stiffness: 600, damping: 32 },
};

// Pressione dei pulsanti: piccola, rapida, mai su un'azione ripetuta di continuo.
export const pressione = { scale: 0.97, transition: { duration: durate.pressione, ease: curvaUscita } };

// Entrata della schermata, solo al cambio di scheda.
export const schermata = {
  iniziale: { opacity: 0, y: 8 },
  visibile: { opacity: 1, y: 0, transition: { duration: durate.schermata, ease: curvaUscita } },
  ridotto: { opacity: 1, y: 0, transition: { duration: 0.12 } },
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
