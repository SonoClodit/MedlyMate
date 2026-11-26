// Moderazione dei nomi che gli altri vedono: nome utente (classifica, amici) e nome dell'ospedale.
// Stesse regole nell'app (qui) e nel database (supabase/moderazione.sql, controllo sulle colonne).
// Il testo si normalizza (minuscole, senza accenti, numeri e simboli al posto delle lettere, lettere ripetute)
// e si confronta con due elenchi: parti vietate ovunque compaiano, e parole vietate solo se intere
// (per non bloccare nomi innocui: Montenegro, Sussex, Peacock, Troiano…).

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '€': 'e' };

// Vietate ovunque, anche dentro un'altra parola (già normalizzate, senza spazi).
export const VIETATE_OVUNQUE = [
  'cazz', 'minchi', 'merd', 'puttan', 'stronz', 'vaffancul', 'fancul', 'coglion', 'porcodi', 'porcamadonn',
  'diocan', 'dioporc', 'madonnaputt', 'bastard', 'frocio', 'froci', 'ricchion', 'sborr', 'pompin', 'segaiol',
  'mignott', 'bocchinar', 'inculat', 'fottut', 'fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'whore',
  'motherf', 'asshole', 'hitler', 'porn',
];
// Vietate solo come parola intera.
export const VIETATE_INTERE = ['culo', 'figa', 'fica', 'troia', 'zoccola', 'negro', 'negri', 'negra', 'cock', 'dick', 'sex', 'nazi', 'tette', 'puta'];
// Nomi utente riservati (ovunque compaiano).
const RISERVATI = ['admin', 'medlymate', 'moderator', 'staff', 'supporto', 'support', 'units', 'amministra'];

export function normalizza(testo) {
  return String(testo ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[0134578@$!€]/g, (c) => LEET[c])
    .replace(/(.)\1{2,}/g, '$1$1');
}

// "p*ttana": l'asterisco vale come una lettera qualsiasi
function contiene(testo, parola) {
  for (let i = 0; i + parola.length <= testo.length; i++) {
    let ok = true;
    for (let j = 0; j < parola.length; j++) {
      const c = testo[i + j];
      if (c !== parola[j] && c !== '*') { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

export function volgare(testo) {
  const n = normalizza(testo);
  const unito = n.replace(/[^a-z*]/g, '');
  if (VIETATE_OVUNQUE.some((p) => contiene(unito, p))) return true;
  const parole = n.split(/[^a-z*]+/).filter(Boolean);
  return parole.some((w) => VIETATE_INTERE.some((p) => w.length === p.length && contiene(w, p)));
}

const MALE = 'Questo nome non va bene: scegline un altro';

// tipo: 'utente' | 'ospedale'. Risposta: { ok, errore, nome } con il nome da salvare.
export function moderaNome(testo, tipo) {
  const no = (errore) => ({ ok: false, errore, nome: null });
  if (tipo === 'utente') {
    const n = String(testo ?? '').trim();
    if (n.length < 3 || n.length > 20) return no('Da 3 a 20 caratteri');
    if (!/^[A-Za-z0-9._]+$/.test(n)) return no('Solo lettere, numeri, punto e trattino basso, senza spazi');
    if (!/^[A-Za-z]/.test(n)) return no('Deve iniziare con una lettera');
    const basso = n.toLowerCase();
    if (RISERVATI.some((r) => basso.includes(r))) return no('Questo nome è riservato');
    if (volgare(n)) return no(MALE);
    return { ok: true, errore: null, nome: basso };
  }
  const n = String(testo ?? '').trim().replace(/\s+/g, ' ');
  if (n.length < 2 || n.length > 40) return no('Da 2 a 40 caratteri');
  if (/(https?:|www\.|\.(com|it|net|org|io|eu)\b|@|\d[\d\s.-]{6,}\d)/i.test(n)) return no('Niente link, email o numeri di telefono');
  if (volgare(n)) return no(MALE); // prima dei caratteri: "P*ttana" è una parolaccia, non un simbolo
  if (!/^[\p{L}\p{N} '’.,&()-]+$/u.test(n)) return no('Usa lettere, numeri, spazi e la punteggiatura semplice');
  return { ok: true, errore: null, nome: n };
}

// Per le anteprime (l'insegna 3D mentre si scrive): le parole che non passano il filtro diventano iniziale,
// asterischi e ultima lettera ("C***o"); il resto del nome resta com'è. Una bestemmia divisa in due parole
// ("Porco Dio") si riconosce guardando le parole vicine e si censurano tutte e due.
const maschera = (w) => (w.length <= 2 ? '*'.repeat(w.length) : w[0] + '*'.repeat(w.length - 2) + w[w.length - 1]);
export function censura(testo) {
  const pezzi = String(testo ?? '').split(/(\s+)/); // tiene gli spazi
  const parole = pezzi.map((p, i) => ({ p, i })).filter((x) => x.p.trim());
  const via = new Set();
  for (const x of parole) if (volgare(x.p)) via.add(x.i);
  // coppie: solo tra parole che da sole passano (così "del Cazzo" censura soltanto "Cazzo")
  parole.forEach((x, k) => {
    const y = parole[k + 1];
    if (y && !via.has(x.i) && !via.has(y.i) && volgare(x.p + y.p)) { via.add(x.i); via.add(y.i); }
  });
  return pezzi.map((p, i) => (via.has(i) ? maschera(p) : p)).join('');
}
