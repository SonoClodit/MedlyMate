// La sequenza del primo accesso della giornata: Home (solo dal browser), notifiche (solo dove si
// possono attivare: non su iPhone e iPad dal browser), check-in. Decide solo questa funzione. Funzioni pure.
// modalita: 'browser' | 'app'; checkinVisto: giorno (AAAA-MM-GG) in cui la sequenza è arrivata al check-in su questo
// giornata in cui la sequenza è arrivata al check-in su questo dispositivo, o null; giorno: oggi.
export function prossimoFoglio({ modalita, notificheAttive, notifichePossibili, homeGia, notificheGia, checkinVisto, checkinFattoOggi, giorno }) {
  if (checkinVisto === giorno || checkinFattoOggi) return null;
  // Dal web si propone solo l'app sulla Home (le notifiche arrivano solo da lì); le notifiche si chiedono nell'app.
  if (modalita === 'browser') return homeGia ? 'checkin' : 'home';
  if (!notificheAttive && !notificheGia && notifichePossibili) return 'notifiche';
  return 'checkin';
}

// Gli altri fogli automatici (riepilogo, nome utente, pasti, giornata) restano fuori: aspettano finché la sequenza
// è in corso e per tutto il giorno in cui è finita.
export const fogliSospesi = (stato) => prossimoFoglio(stato) !== null || stato.checkinVisto === stato.giorno;
