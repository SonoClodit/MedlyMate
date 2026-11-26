// Materiali per esame: link (Moodle, video, dispense online) e file caricati dallo studente (PDF, immagini…).
// Stanno in impostazioni.materiali['corso|anno'][nome esame][id], un oggetto per id così due dispositivi si
// uniscono senza perdere nulla. I file veri sono nello Storage di Supabase, cartella privata dello studente.
export const LIMITE_FILE = 20 * 1024 * 1024;
const VIETATI = /\.(exe|bat|cmd|com|msi|sh|app|dmg|apk|js|html?|svg)$/i;

export const materialiDi = (imp, chiave, esame) => Object.values(imp?.materiali?.[chiave]?.[esame] ?? {}).sort((a, b) => a.aggiunto.localeCompare(b.aggiunto) || a.id.localeCompare(b.id));

function metti(imp, chiave, esame, voce) {
  const tutti = imp?.materiali ?? {};
  const delCorso = tutti[chiave] ?? {};
  return { ...imp, materiali: { ...tutti, [chiave]: { ...delCorso, [esame]: { ...(delCorso[esame] ?? {}), [voce.id]: voce } } } };
}

export function aggiungiLink(imp, chiave, esame, { url, titolo = '' }, id, giorno) {
  let u = String(url ?? '').trim();
  if (!u) return { errore: 'Scrivi l’indirizzo del link' };
  if (!/^[a-z]+:/i.test(u)) u = `https://${u}`;
  let indirizzo;
  try { indirizzo = new URL(u); } catch { return { errore: 'Questo non sembra un indirizzo web' }; }
  if (!['http:', 'https:'].includes(indirizzo.protocol) || !indirizzo.hostname.includes('.')) return { errore: 'Questo non sembra un indirizzo web' };
  const t = String(titolo).trim();
  if (t.length > 120) return { errore: 'Il titolo può avere al massimo 120 caratteri' };
  return { imp: metti(imp, chiave, esame, { id, tipo: 'link', titolo: t || indirizzo.hostname, url: indirizzo.href, aggiunto: giorno }) };
}

export function aggiungiFile(imp, chiave, esame, { titolo, percorso, dimensione, mime }, id, giorno) {
  return { imp: metti(imp, chiave, esame, { id, tipo: 'file', titolo, percorso, dimensione, mime, aggiunto: giorno }) };
}

export function togliMateriale(imp, chiave, esame, id) {
  const { [id]: _via, ...resto } = imp?.materiali?.[chiave]?.[esame] ?? {};
  const delCorso = imp?.materiali?.[chiave] ?? {};
  return { ...imp, materiali: { ...(imp?.materiali ?? {}), [chiave]: { ...delCorso, [esame]: resto } } };
}

export function controllaFile(f) {
  if (!f || !(f.size > 0)) return 'Il file è vuoto';
  if (f.size > LIMITE_FILE) return 'Il file è troppo grande: al massimo 20 MB';
  if (VIETATI.test(f.name ?? '')) return 'Questo tipo di file non si può caricare';
  return null;
}

export function nomeFileSicuro(nome) {
  const base = String(nome ?? '').split(/[\\/]/).pop().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pulito = base.replace(/[^a-z0-9.]+/g, '-').replace(/-*\.-*/g, '.').replace(/^[-.]+|[-.]+$/g, '').replace(/-+/g, '-');
  return pulito || 'file';
}
