// Avviso di nuova versione: il service worker installa la versione nuova da solo (skipWaiting) e la pagina
// riceve "controllerchange". Non si ricarica da sola (una sessione Focus non si interrompe): mostra un avviso.
export function avvisaNuovaVersione() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const avevaControllo = Boolean(navigator.serviceWorker.controller); // il primo install non è un aggiornamento
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avevaControllo) mostra(); });
}

function mostra() {
  if (document.getElementById('avviso-versione')) return;
  const box = document.createElement('div');
  box.id = 'avviso-versione';
  box.setAttribute('role', 'status');
  Object.assign(box.style, {
    position: 'fixed', left: '16px', right: '16px', bottom: 'max(16px, env(safe-area-inset-bottom))', zIndex: '60',
    display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', borderRadius: '16px',
    background: '#0F2A2A', color: '#F7F8F5', boxShadow: '0 12px 30px -12px rgba(0,0,0,0.6)', font: '600 15px system-ui, sans-serif',
  });
  const testo = document.createElement('span');
  testo.style.flex = '1';
  testo.textContent = 'È disponibile una nuova versione di MedlyMate.';
  const tasto = document.createElement('button');
  tasto.type = 'button';
  tasto.textContent = 'Aggiorna';
  Object.assign(tasto.style, { minHeight: '44px', padding: '0 16px', borderRadius: '999px', border: '0', background: '#36D995', color: '#0B1511', font: '700 15px system-ui, sans-serif', cursor: 'pointer' });
  tasto.addEventListener('click', () => location.reload());
  box.append(testo, tasto);
  document.body.append(box);
}
