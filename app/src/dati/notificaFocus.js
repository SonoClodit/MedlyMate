// Notifica di Focus sul telefono: resta in alto mentre la sessione è aperta, con Pausa o Riprendi.
// Il cronometro non scorre nella notifica: il testo si aggiorna ogni minuto (stesso tag, senza suono).
// Serve che lo studente abbia consentito le notifiche; altrimenti non fa nulla.
import { notificaFocus } from '@core/focus.js';

const TAG = 'medlymate-focus';
const ICONA = '/icone/v2/icona-192.png';

async function registrazione() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return null;
  return navigator.serviceWorker?.ready.catch(() => null) ?? null;
}

export async function mostraNotificaFocus(s, ora, nomeEsame) {
  const r = await registrazione();
  if (!r) return;
  const n = notificaFocus(s, ora, nomeEsame);
  await r.showNotification(n.titolo, {
    body: n.corpo, tag: TAG, renotify: false, silent: true, requireInteraction: true,
    icon: ICONA, badge: ICONA, data: { tipo: 'focus' },
    actions: [{ action: n.azione, title: n.azione === 'pausa' ? 'Pausa' : 'Riprendi' }],
  }).catch(() => {});
}

export async function chiudiNotificaFocus() {
  const r = await registrazione();
  if (!r) return;
  const aperte = await r.getNotifications({ tag: TAG }).catch(() => []);
  aperte.forEach((n) => n.close());
}
