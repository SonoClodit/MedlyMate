// Avviso di avanzamento di Focus sul dispositivo in uso: una sola notifica silenziosa, aggiornata con lo stesso tag.
// Si aggiorna solo finché l'app è in esecuzione (su iPhone e iPad non si può di più).
import { TAG_AVANZAMENTO } from '@core/avanzamentoFocus.js';

const ICONA = '/icone/v2/icona-192.png';

const registrazione = () => navigator.serviceWorker?.ready.catch(() => null);

export async function mostraAvanzamento(testo) {
  if (!testo || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const r = await registrazione();
  if (!r) return;
  await r.showNotification(testo.titolo, {
    body: testo.corpo, tag: TAG_AVANZAMENTO, silent: true, renotify: false, requireInteraction: false,
    icon: ICONA, badge: ICONA, data: { url: '/#focus' },
  }).catch(() => {});
}

export async function chiudiAvanzamento() {
  const r = await registrazione();
  if (!r) return;
  const aperte = await r.getNotifications({ tag: TAG_AVANZAMENTO }).catch(() => []);
  aperte.forEach((n) => n.close());
}
