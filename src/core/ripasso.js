// Ripasso finale in base ai CFU: 1 h per CFU, fino a 2 h se c'è tempo, nei CFU ÷ 2 giorni prima dell'appello
// (da 1 a 10). Un CFU di tirocinio o laboratorio pesa 0,2, come nel fabbisogno. Coefficienti non tarati su dati.
export const RIPASSO_MIN_PER_CFU = 60;
export const RIPASSO_MASSIMO = 2;

const peso = (cfu = 0, cfuPratici = 0) => {
  const pratici = Math.min(cfu, Math.max(0, cfuPratici));
  return cfu - pratici + pratici * 0.2;
};

export const ripassoPrevistoMin = (cfu, cfuPratici) => Math.max(60, Math.round(RIPASSO_MIN_PER_CFU * peso(cfu, cfuPratici)));
export const giorniRipasso = (cfu, cfuPratici) => Math.min(10, Math.max(1, Math.ceil(peso(cfu, cfuPratici) / 2)));
// Il minimo sempre protetto, anche quando le ore di studio non bastano: metà del previsto, almeno un'ora.
export const ripassoMinimoMin = (cfu, cfuPratici) => Math.max(60, Math.round(ripassoPrevistoMin(cfu, cfuPratici) / 2));
