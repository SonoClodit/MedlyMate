// La sequenza del primo accesso, una sola volta per dispositivo: Home (solo dal browser), notifiche (solo dove si
// possono attivare: non su iPhone e iPad dal browser), check-in. Decide solo questa funzione. Funzioni pure.
// modalita: 'browser' | 'app'; checkinVisto: giorno (AAAA-MM-GG) in cui la sequenza è arrivata al check-in su questo
// dispositivo, o null; giorno: oggi.
export function prossimoFoglio({ modalita, notificheAttive, notifichePossibili, homeGia, notificheGia, checkinVisto, checkinFattoOggi }) {
  if (checkinVisto || checkinFattoOggi) return null;
  if (modalita === 'browser' && !homeGia) return 'home';
  if (!notificheAttive && !notificheGia && notifichePossibili) return 'notifiche';
  return 'checkin';
}

// Gli altri fogli automatici (riepilogo, nome utente, pasti, giornata) restano fuori: aspettano finché la sequenza
// è in corso e per tutto il giorno in cui è finita.
export const fogliSospesi = (stato) => prossimoFoglio(stato) !== null || stato.checkinVisto === stato.giorno;

// Chi aveva già configurato l'app prima di questa versione ha già fatto il primo accesso: il check-in non deve tornare.
// primaVersione: la versione della sequenza è già segnata su questo dispositivo.
export function statoIniziale({ salvato, primaVersione, configurato }) {
  if (primaVersione || !configurato || salvato.checkin !== undefined) return salvato;
  return { ...salvato, checkin: 'gia-visto' };
}
