// "Riepilogo della settimana": riapre il foglio del riepilogo (RiepilogoSettimana.jsx) da Piano, in Settimana e in Andamento.
import { Pulsante } from './base.jsx';
import { Icona } from './Icona.jsx';
import { settimanaPerAndamento } from './RiepilogoSettimana.jsx';
import { oraLocale } from '../dati/tempo.js';

export function PulsanteRiepilogo({ oggi, className = '' }) {
  return (
    <Pulsante variante="secondario" className={`!h-11 ${className}`}
      onClick={() => window.dispatchEvent(new CustomEvent('medlymate:riepilogo', { detail: settimanaPerAndamento(oggi, oraLocale(new Date())) }))}>
      <Icona nome="calendario" size={18} />Riepilogo della settimana
    </Pulsante>
  );
}
