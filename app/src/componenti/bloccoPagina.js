// Mentre un foglio è aperto la pagina sotto non scorre (su iPhone e iPad il dito "passava" alla pagina dietro).
// La pagina resta ferma nel punto in cui era e ci torna alla chiusura. Con più fogli aperti si sblocca all'ultimo.
import { useEffect } from 'react';

let aperti = 0;
let salvato = null;

export function useBloccaPagina() {
  useEffect(() => {
    if (aperti++ === 0) {
      const y = window.scrollY;
      const b = document.body.style;
      salvato = { y, position: b.position, top: b.top, left: b.left, right: b.right, overflow: document.documentElement.style.overflow };
      Object.assign(b, { position: 'fixed', top: `-${y}px`, left: '0', right: '0' });
      document.documentElement.style.overflow = 'hidden';
      document.documentElement.classList.add('foglio-aperto'); // la barra in vetro non sfoca più sotto il foglio che entra
    }
    return () => {
      if (--aperti === 0 && salvato) {
        const b = document.body.style;
        Object.assign(b, { position: salvato.position, top: salvato.top, left: salvato.left, right: salvato.right });
        document.documentElement.style.overflow = salvato.overflow;
        document.documentElement.classList.remove('foglio-aperto');
        window.scrollTo(0, salvato.y);
        salvato = null;
      }
    };
  }, []);
}
