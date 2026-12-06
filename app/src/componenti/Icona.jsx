// Icone lineari, tratto 1,5, angoli arrotondati (design/sistema/README.md).
const TRATTI = {
  oggi: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  planner: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  focus: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M10 2.5h4" /></>,
  avvia: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  pausa: <><rect x="7" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="13.5" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none" /></>,
  ferma: <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none" />,
  cambia: <path d="M4 7h13l-3-3M20 17H7l3 3" />,
  ruota: <><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v4.5h-4.5" /></>,
  spunta: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  scambia: <><path d="M20 11a8 8 0 0 0-14-4.5L4 9" /><path d="M4 4v5h5" /><path d="M4 13a8 8 0 0 0 14 4.5L20 15" /><path d="M20 20v-5h-5" /></>,
  occhio: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  occhioBarrato: <><path d="M9.9 5.7A9.4 9.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.3 7.4A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4.1-1" /><path d="M9.9 9.9a2.8 2.8 0 0 0 4 4M3.5 3.5l17 17" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  avviso: <><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4M12 17h.01" /></>,
  freccia: <path d="M9 5l7 7-7 7" />,
  indietro: <path d="M15 5l-7 7 7 7" />,
  chiudi: <path d="M6 6l12 12M18 6 6 18" />,
  novita: <><path d="M10 4.5 11.6 9l4.4 1.6-4.4 1.6L10 16.5l-1.6-4.3L4 10.6 8.4 9z" /><path d="M18 3.5v4M16 5.5h4M18 15.5v4M16 17.5h4" /></>,
  megafono: <><path d="M4 10v4a1 1 0 0 0 1 1h2.5l7 4V5l-7 4H5a1 1 0 0 0-1 1z" /><path d="M18.5 9.5a3.5 3.5 0 0 1 0 5" /><path d="M8 15l1 4.5h2.5" /></>,
  campana: <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>,
  esci: <><path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7" /><path d="M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" /></>,
  stanza: <><path d="M4 20.5V9.5L12 4l8 5.5v11" /><circle cx="9.3" cy="13" r="1.8" /><circle cx="14.7" cy="13" r="1.8" /><path d="M6.5 20.5c.4-2 1.4-3.2 2.8-3.2s2.3 1.1 2.7 2.6c.4-1.5 1.3-2.6 2.7-2.6s2.4 1.2 2.8 3.2" /></>,
  profilo: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" /></>,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4.5 7.5 7.5 5.5 7.5-5.5" /></>,
  corso: <><path d="M21.4 10.9a1 1 0 0 0 0-1.8L12.8 5.2a2 2 0 0 0-1.6 0L2.6 9.1a1 1 0 0 0 0 1.8l8.6 3.9a2 2 0 0 0 1.6 0z" /><path d="M22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5" /></>,
  piu: <path d="M12 5v14M5 12h14" />,
  meno: <path d="M5 12h14" />,
  calendario: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  orologio: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  condividi: <><path d="M12 3.5v11M8 7.5l4-4 4 4" /><path d="M8.5 10.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2h-1.5" /></>,
  aggiungiHome: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></>,
  puntini: <><circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" /></>,
  telefono: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  tema: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" stroke="none" /></>,
  ospedale: <><path d="M4 20.5V8.5l8-4.5 8 4.5v12" /><path d="M2.5 20.5h19" /><path d="M12 8.5v5M9.5 11h5" /><path d="M10 20.5v-3.5h4v3.5" /></>,
  costruisci: <><path d="M3.5 20.5h17" /><path d="M6 20.5V11h5v9.5M13 20.5V6.5h5v14" /><path d="M8.5 8.5V5h7" /></>,
  amici: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19.5c.9-3 3.1-4.6 6-4.6s5.1 1.6 6 4.6" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.9M17.5 14.9c1.6.6 2.8 2.2 3.5 4.6" /></>,
  classifica: <><path d="M8.5 20.5v-7h7v7" /><path d="M3 20.5v-4.5h5.5M15.5 20.5V11H21v9.5" /><path d="M2 20.5h20" /><path d="m12 4 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5L11 6z" /></>,
  esami: <><rect x="5" y="4" width="14" height="17" rx="3" /><path d="M9.5 4V3h5v1M9 13.2l2.2 2.2L15.2 11" /></>,
  regola: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></>,
  luna: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  segnala: <><path d="M5.5 21V4" /><path d="M5.5 4.5h11l-2 4 2 4h-11" /></>,
};

export function Icona({ nome, size = 20, className = '', titolo }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden={titolo ? undefined : true} role={titolo ? 'img' : undefined}>
      {titolo && <title>{titolo}</title>}
      {TRATTI[nome]}
    </svg>
  );
}

// Monogramma MM del kit approvato (design/brand/kit/simbolo).
export const PERCORSO_MM = 'M128 87.57L88.43 48L46 48L128 130L210 48L167.57 48ZM76 92.14L46 62.14L46 189A15 15 0 0 0 76 189ZM210 62.14L180 92.14L180 189A15 15 0 0 0 210 189ZM86 104.57L86 144.57L128 186.57L170 144.57L170 104.57L167.57 104.57L128 144.14L88.43 104.57Z';

export function Monogramma({ size = 28, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" className={className} aria-hidden="true">
      <path fill="currentColor" d={PERCORSO_MM} />
    </svg>
  );
}
