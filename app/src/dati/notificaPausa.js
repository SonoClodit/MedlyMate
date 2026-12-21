// Avviso di una tappa di Focus (obiettivo, fine tratto dei cicli, fine materia del programma).
// Usa il tag 'focus', lo stesso del server (invia-programmate): sul dispositivo ne arriva una sola, senza suono doppio.
const ICONA = '/icone/v2/icona-192.png';

export async function avvisaTappa({ titolo, testo }) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const r = await navigator.serviceWorker?.ready.catch(() => null);
  if (!r) return;
  await r.showNotification(titolo, {
    body: testo, tag: 'focus', renotify: false, requireInteraction: true,
    icon: ICONA, badge: ICONA, data: { url: '/#focus' },
  }).catch(() => {});
}
