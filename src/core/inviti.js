// Inviti agli amici: un link con il codice segreto dello studente (supabase/gioco.sql, tabella inviti). Chi lo apre
// diventa subito amico di chi l'ha condiviso, perché condividerlo è già il consenso.
const VALIDO = /^[a-z0-9]{12}$/;

export const linkInvito = (origine, codice) => `${String(origine).replace(/\/$/, '')}/?invito=${codice}`;

export function codiceDaIndirizzo(ricerca) {
  const c = new URLSearchParams(String(ricerca ?? '').replace(/^\?/, '')).get('invito')?.trim().toLowerCase();
  return c && VALIDO.test(c) ? c : null;
}

// Traguardi da amico: calcolati dal numero di amici e da quante persone sono entrate con il proprio invito.
export function traguardiSociali({ amici = 0, invitati = 0 }) {
  return [
    { id: 'primo-amico', titolo: 'Primo amico', descrizione: 'Aggiungi il tuo primo amico.', ottenuto: amici >= 1 },
    { id: 'cinque-amici', titolo: 'Reparto affiatato', descrizione: 'Arriva a 5 amici.', ottenuto: amici >= 5 },
    { id: 'invito-accettato', titolo: 'Passaparola', descrizione: 'Qualcuno entra con il tuo invito.', ottenuto: invitati >= 1 },
  ];
}
