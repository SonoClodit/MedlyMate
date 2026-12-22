// Mentre un foglio è aperto la pagina sotto non scorre e resta ferma dov'era (bloccoScorrimento.js).
import { useEffect } from 'react';
import { bloccaPagina } from './bloccoScorrimento.js';

export function useBloccaPagina() {
  useEffect(() => bloccaPagina(), []);
}
