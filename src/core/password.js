// Password rubate: controllo gratuito con l'archivio pubblico di Have I Been Pwned (Pwned Passwords).
// Funziona con il k-anonimato: si calcola l'impronta SHA-1 della password, al servizio vanno solo i primi
// 5 caratteri e lui risponde con tutte le impronte che iniziano così; il confronto avviene sul dispositivo.
// La protezione equivalente di Supabase è solo nel piano a pagamento (regola del costo zero).
export const MESSAGGIO_RUBATA = 'Questa password compare tra quelle rubate in siti violati: scegline un’altra che non usi altrove';

export async function sha1Hex(testo) {
  const dati = new TextEncoder().encode(String(testo));
  const h = await globalThis.crypto.subtle.digest('SHA-1', dati);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export const pezziHash = (hash) => ({ prefisso: hash.slice(0, 5), resto: hash.slice(5) });

export function trovataNelleFughe(risposta, resto) {
  for (const riga of String(risposta ?? '').split(/\r?\n/)) {
    const [r, n] = riga.trim().split(':');
    if (r?.toUpperCase() === resto && Number(n) > 0) return true;
  }
  return false;
}

// true = rubata, false = non trovata, null = non si sa (niente rete): in quel caso non si blocca nessuno.
export async function passwordRubata(password, scarica = (p) => fetch(`https://api.pwnedpasswords.com/range/${p}`, { headers: { 'Add-Padding': 'true' } }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))))) {
  try {
    const { prefisso, resto } = pezziHash(await sha1Hex(password));
    return trovataNelleFughe(await scarica(prefisso), resto);
  } catch {
    return null;
  }
}
