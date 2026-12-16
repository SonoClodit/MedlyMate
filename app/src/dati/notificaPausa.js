// Avviso di pausa nel modo cicli: una sola notifica per tratto di studio, anche se l'app ricontrolla più volte.
const ICONA = '/icone/v2/icona-192.png';
const inviate = new Set();

export async function avvisaPausa({ sessione, numero, minuti }) {
  const chiave = `${sessione.id}|${numero}`;
  if (inviate.has(chiave)) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const r = await navigator.serviceWorker?.ready.catch(() => null);
  if (!r) return;
  inviate.add(chiave);
  await r.showNotification('È ora di fare pausa', {
    body: `Hai studiato ${minuti} min. Quando vuoi, metti in pausa.`,
    tag: `focus-pausa-${sessione.id}`, renotify: true, requireInteraction: true,
    icon: ICONA, badge: ICONA, data: { url: '/#focus' },
  }).catch(() => {});
}
