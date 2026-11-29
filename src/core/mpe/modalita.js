// Modalità d'esame letta dal testo ufficiale "Modalità di verifica dell'apprendimento" delle schede UniTS (il campo
// "tipo esame" del catalogo vale "Orale" per tutti, anche per i quiz: non è affidabile). Regole a parole chiave,
// deterministiche: senza testo la modalità resta sconosciuta, non si indovina.

/** @returns {'orale'|'scritto-multipla'|'scritto-aperta'|'scritto-misto'|'scritto-orale'|'pratico'|'quiz-nazionale'|null} */
export function classificaModalita(testo) {
  const t = String(testo ?? '').toLowerCase();
  if (!t.trim()) return null;
  if (/decreto|dm\s*418|mur\.gov/.test(t)) return 'quiz-nazionale'; // semestre filtro: prova nazionale a quiz
  if (/pratic|vademecum|tirocini|griglia di valutazione/.test(t) && !/\bscritt|\boral/.test(t)) return 'pratico';
  const scritto = /\bscritt|\btest\b|quiz|moodle|scelta multipla|risposta multipla|vero\/falso/.test(t);
  const orale = /\boral|colloquio/.test(t);
  if (scritto && orale) return 'scritto-orale';
  if (orale) return 'orale';
  if (scritto) {
    const multipla = /multipl|quiz|vero\/falso|\btest\b/.test(t);
    const aperta = /aperta|aperte|risposta breve|domande brevi|esercizi/.test(t);
    if (multipla && aperta) return 'scritto-misto';
    return aperta ? 'scritto-aperta' : 'scritto-multipla';
  }
  if (/pratic/.test(t)) return 'pratico';
  return null;
}

export const NOMI_MODALITA = {
  orale: 'orale', 'scritto-multipla': 'scritto a scelta multipla', 'scritto-aperta': 'scritto a risposta aperta',
  'scritto-misto': 'scritto con quiz e domande aperte', 'scritto-orale': 'scritto e orale', pratico: 'prova pratica',
  'quiz-nazionale': 'quiz nazionale del semestre filtro',
};

// Come dividere le ore tra le attività. È una regola di pianificazione (non un dato misurato) e non cambia il totale:
// un orale chiede di esporre e richiamare a voce, uno scritto esercizi e simulazioni con il formato della prova.
const ATTIVITA = {
  acquisizione: 'Prima acquisizione e comprensione', memoria: 'Ripetizione e memorizzazione', esercizi: 'Esercizi e quiz',
  esposizione: 'Esposizione a voce e richiamo attivo', simulazioni: 'Simulazioni d’esame', ripasso: 'Ripasso finale',
};
const QUOTE = {
  orale: { acquisizione: 40, memoria: 25, esposizione: 25, ripasso: 10 },
  'scritto-multipla': { acquisizione: 40, memoria: 25, esercizi: 15, simulazioni: 10, ripasso: 10 },
  'quiz-nazionale': { acquisizione: 40, memoria: 20, esercizi: 20, simulazioni: 10, ripasso: 10 },
  'scritto-aperta': { acquisizione: 40, memoria: 25, esercizi: 15, simulazioni: 10, ripasso: 10 },
  'scritto-misto': { acquisizione: 40, memoria: 25, esercizi: 15, simulazioni: 10, ripasso: 10 },
  'scritto-orale': { acquisizione: 40, memoria: 20, esercizi: 10, esposizione: 15, simulazioni: 5, ripasso: 10 },
  pratico: { acquisizione: 30, esercizi: 40, simulazioni: 20, ripasso: 10 },
  ignota: { acquisizione: 40, memoria: 25, esercizi: 10, esposizione: 10, ripasso: 15 },
};
export function attivitaPer(modalita) {
  return Object.entries(QUOTE[modalita] ?? QUOTE.ignota).map(([id, quota]) => ({ id, nome: ATTIVITA[id], quota }));
}

// Studio individuale previsto dal regolamento: 1 CFU = 25 ore di lavoro, meno le ore di didattica della scheda
// (lezione, esercitazione, laboratorio, tirocinio). Indicatore strutturale, non una previsione delle ore necessarie.
export function studioUfficialePerCfu({ cfu, ore }) {
  const didattica = Object.values(ore ?? {}).reduce((t, v) => t + (Number(v) || 0), 0);
  if (!cfu || !didattica) return null;
  return Math.max(0, Math.round((25 - didattica / cfu) * 10) / 10);
}
