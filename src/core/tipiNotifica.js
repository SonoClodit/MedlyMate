// Tipi di notifica che lo studente può spegnere uno per uno. Si salva l'elenco di quelli spenti (tabella
// preferenze_notifiche): chi non ha mai scelto riceve tutto. Le funzioni di Supabase usano gli stessi id.
export const TIPI_NOTIFICA = [
  ['mattino', 'Buongiorno e check-in', 'ogni mattina, all’inizio della giornata di studio'],
  ['esami', 'Esami', 'inizio del ripasso, in bocca al lupo e voto da segnare'],
  ['amici-studiano', 'Amici che iniziano a studiare', 'quando un amico avvia una sessione in Focus'],
  ['amicizie', 'Richieste di amicizia', 'chi ti chiede l’amicizia e chi accetta la tua'],
  ['stanze', 'Stanze di studio insieme', 'inviti, richieste di entrare, sessione avviata e proposte di pausa'],
  ['novita', 'Novità e avvisi di MedlyMate', 'aggiornamenti dell’app e comunicazioni importanti'],
];
export const ID_TIPI = TIPI_NOTIFICA.map(([id]) => id);

// tipo delle notifiche programmate (notifiche_programmate.tipo) → tipo che lo studente può spegnere
export const TIPO_DI_PROGRAMMATA = { mattino: 'mattino', ripasso: 'esami', esame: 'esami', esito: 'esami', novita: 'novita' };

// ripulisce un elenco letto dal database o dal dispositivo: solo id noti, senza doppioni
export const tipiSpenti = (v) => [...new Set(Array.isArray(v) ? v.filter((x) => ID_TIPI.includes(x)) : [])];

export const attiva = (spenti, id) => !tipiSpenti(spenti).includes(id);
export const cambia = (spenti, id, acceso) => {
  const s = tipiSpenti(spenti).filter((x) => x !== id);
  return acceso ? s : [...s, id];
};
