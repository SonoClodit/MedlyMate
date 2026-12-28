// Stanze di studio insieme: chi apre la stanza (l'host) guida Focus per tutti. Qui solo funzioni pure:
// come la sessione Focus di ognuno (src/core/focus.js) segue i comandi dell'host, e come si mostrano stanze e membri.
// La stanza arriva dal database (supabase/stanze.sql, stato_stanza): tempi in millisecondi dell'orologio del server.
//
// stanza: { id, turno, versione, fase: 'attesa'|'studio'|'pausa', segmenti: [{ tipo: 'studio'|'pausa', da, a }] }
//   turno: cresce a ogni "Inizia" dell'host; versione: cresce a ogni comando (inizia, pausa, riprendi, termina).
// La sessione locale collegata porta { stanza: { id, turno, versione } }: la versione dice fin dove è arrivata.
//
// Regole (CLAUDE.md, Focus): il tempo viene dai timestamp; le pause le decide uno studente, l'host, e chi non è
// d'accordo esce dalla stanza e continua da solo; l'assenza lunga si chiede come sempre (useFocus, ripristina).
import * as focus from './focus.js';

export const MAX_MEMBRI = 8;
export const COLLEGATO_MS = 90_000;

// Differenza tra l'orologio del server e il mio, dal punto medio tra invio e risposta (ms da sommare al mio).
export function scarto({ adesso, inviata, ricevuta }) {
  if (typeof adesso !== 'number') return 0;
  return Math.round(adesso - (inviata + ricevuta) / 2);
}

const segue = (io) => io === 'host' || io === 'membro';
const aperta = (s) => s && (s.stato === 'attiva' || s.stato === 'pausa');

// I cambi di fase della stanza dopo `dopo` (ora locale), applicati alla sessione in ordine.
function ripercorri(s, stanza, offset, dopo, ora) {
  let x = s;
  stanza.segmenti.forEach((seg, i) => {
    if (i === 0) return;
    const t = Math.min(ora, seg.da - offset);
    if (t <= dopo) return;
    x = seg.tipo === 'pausa' ? focus.pausa(x, t) : focus.riprendi(x, t);
  });
  return x;
}

// Allinea la mia sessione Focus alla stanza. Ritorna { sessione, evento }:
// evento 'avviata' | 'pausa' | 'ripresa' | 'finita' | 'staccata' | 'occupato' | null.
// entratoMs: quando sono entrato nella stanza (orologio del server); turnoChiuso: l'ultimo turno che ho già chiuso
// io (riepilogo fatto o sessione terminata a mano), che non si riapre; liberoMs (mio orologio): quando ho chiuso la
// sessione precedente, già registrata: la nuova non parte mai prima, così nessun minuto conta due volte.
export function sincronizza({ sessione, stanza, io, offset = 0, ora, attivita, nuovoId, entratoMs = null, turnoChiuso = 0, liberoMs = null }) {
  const legata = sessione?.stanza ?? null;

  if (sessione && !aperta(sessione)) return { sessione, evento: null }; // finita: prima il riepilogo

  if (aperta(sessione) && legata) {
    if (!stanza || !segue(io) || stanza.id !== legata.id) return { sessione: { ...sessione, stanza: null }, evento: 'staccata' };
    if (stanza.turno !== legata.turno) { // turno finito e ricominciato mentre ero via: chiudo il mio all'ultimo segno
      return { sessione: focus.termina(sessione, Math.min(ora, sessione.ultimoSegno ?? ora)), evento: 'finita' };
    }
    if (stanza.fase === 'attesa') {
      const ultimo = sessione.segmenti.at(-1);
      const fine = stanza.segmenti.at(-1)?.a;
      const t = Math.max(ultimo?.da ?? sessione.inizio, Math.min(ora, typeof fine === 'number' ? fine - offset : ora));
      return { sessione: focus.termina(sessione, t), evento: 'finita' };
    }
    if (stanza.versione <= legata.versione) return { sessione, evento: null };
    const ultimoDa = sessione.segmenti.at(-1)?.da ?? sessione.inizio;
    const x = ripercorri(sessione, stanza, offset, ultimoDa, ora);
    const evento = x.stato === sessione.stato ? null : x.stato === 'pausa' ? 'pausa' : 'ripresa';
    return { sessione: { ...x, stanza: { ...legata, versione: stanza.versione } }, evento };
  }

  if (!stanza || !segue(io) || stanza.fase === 'attesa' || !stanza.segmenti.length) return { sessione: sessione ?? null, evento: null };
  if (aperta(sessione)) return { sessione, evento: 'occupato' }; // una sessione da solo non si tocca
  if (stanza.turno <= turnoChiuso) return { sessione: null, evento: null };

  const primo = stanza.segmenti[0].da - offset;
  const inizio = Math.min(ora, Math.max(primo, typeof entratoMs === 'number' ? entratoMs - offset : primo, typeof liberoMs === 'number' ? liberoMs : primo));
  let s = focus.avvia({ id: nuovoId, ora: inizio, attivita, modo: 'libero' });
  const dentro = [...stanza.segmenti].reverse().find((seg) => seg.da - offset <= inizio);
  if (dentro?.tipo === 'pausa') s = focus.pausa(s, inizio);
  s = ripercorri(s, stanza, offset, inizio, ora);
  return { sessione: { ...s, stanza: { id: stanza.id, turno: stanza.turno, versione: stanza.versione } }, evento: 'avviata' };
}

// Studio del turno in corso secondo la stanza (per la sala d'attesa e per chi la guarda da fuori).
export function studioStanzaMs(stanza, adessoServer) {
  if (!stanza?.segmenti?.length) return 0;
  return stanza.segmenti.filter((x) => x.tipo === 'studio').reduce((t, x) => t + Math.max(0, (x.a ?? adessoServer) - x.da), 0);
}

// Membri da mostrare: l'host per primo, poi in ordine di ingresso; "collegato" se ha l'app aperta da poco,
// "finito" se ha già chiuso il suo turno mentre la stanza continua (finisci_turno nel database).
export function vistaMembri(membri = [], adessoServer) {
  return [...membri]
    .sort((a, b) => (b.host ? 1 : 0) - (a.host ? 1 : 0) || a.entrato - b.entrato)
    .map((m) => {
      const collegato = typeof m.segno === 'number' && adessoServer - m.segno <= COLLEGATO_MS;
      const finito = Boolean(m.finito);
      // stato: cosa scrivere sotto il nome (chi guida, chi ha già finito il turno, chi ha l'app chiusa)
      return { ...m, collegato, finito, stato: m.host ? 'Guida la stanza' : finito ? 'Ha finito' : collegato ? 'Collegato' : 'Fuori dall’app' };
    });
}

const FASI = { attesa: 'In sala d’attesa', studio: 'Stanno studiando', pausa: 'In pausa' };

// Una stanza nell'elenco (stanze_per_me): titolo, stato e l'azione possibile per me.
// mio: 'membro' | 'invitato' | 'aperta' | 'su_richiesta' | 'richiesta' | 'rifiutata'
export function voceStanza(r) {
  const persone = `${r.membri} ${r.membri === 1 ? 'persona' : 'persone'}`;
  const piena = r.membri >= MAX_MEMBRI;
  const azione = r.mio === 'membro' ? { id: 'entra', testo: 'Torna nella stanza' }
    : piena ? null
    : r.mio === 'invitato' || r.mio === 'aperta' ? { id: 'entra', testo: 'Entra' }
    : r.mio === 'su_richiesta' ? { id: 'chiedi', testo: 'Chiedi di entrare' }
    : null;
  const nota = r.mio === 'invitato' ? `Ti ha invitato${r.invitato_da ? ` ${r.invitato_da}` : ''}`
    : r.mio === 'richiesta' ? 'Richiesta inviata'
    : r.mio === 'rifiutata' ? 'Richiesta non accolta'
    : piena ? 'Stanza piena'
    : r.accesso === 'libero' ? 'Aperta agli amici' : 'Solo su invito';
  return { titolo: `Stanza di ${r.nome_host}`, stato: `${FASI[r.fase] ?? FASI.attesa} · ${persone}`, nota, azione };
}

// Pause proposte da chi segue la stanza: l'host le vede finché si studia, solo se arrivate dopo l'ultimo cambio
// di fase e da meno di 5 minuti. La decisione resta all'host. Ordine di arrivo.
export const PROPOSTA_MS = 5 * 60_000;
export function proposteVisibili(stanza, adessoServer) {
  if (!stanza || stanza.fase !== 'studio' || !stanza.segmenti?.length) return [];
  const dal = stanza.segmenti.at(-1).da;
  return (stanza.proposte ?? [])
    .filter((p) => p.creata >= dal && adessoServer - p.creata <= PROPOSTA_MS)
    .sort((a, b) => a.creata - b.creata);
}

// Cosa fa ricalcolare la mia sessione: lo stato della stanza, ma anche una sessione che si chiude qui (turno nuovo
// partito durante il riepilogo) e "Rientra nel turno", che nel database non cambiano la versione della stanza.
export function firmaStanza({ stanza, id, chiusa = false, aperta: conSessione = false, turnoChiuso = 0, rientro = 0 }) {
  if (!stanza) return `nessuna|${id ?? ''}|${chiusa}`;
  return [stanza.id, stanza.io, stanza.turno, stanza.versione, stanza.fase, conSessione, turnoChiuso, rientro].join('|');
}

// A chi passa la guida se l'host esce: prima chi ha l'app aperta, poi chi sta ancora studiando, poi chi è entrato prima
// (stessa regola di privato.esci in supabase/stanze.sql).
export function prossimaGuida(membri = [], adessoServer) {
  const collegato = (m) => typeof m.segno === 'number' && adessoServer - m.segno <= COLLEGATO_MS;
  return membri.filter((m) => !m.host).sort((a, b) => collegato(b) - collegato(a) || Boolean(a.finito) - Boolean(b.finito) || a.entrato - b.entrato)[0] ?? null;
}

// L'invito da mostrare in alto quando l'app rilegge l'elenco (senza tempo reale, o invitato ad app chiusa): una volta
// sola per invito. chiave = da ricordare tra i `visti`; un invito rimandato ha una data nuova e si rivede.
export const chiaveInvito = (r) => `${r.id}|${r.invitato_il ?? ''}`;
export function invitoNuovo(elenco = [], visti = []) {
  const voce = elenco.find((r) => r.mio === 'invitato' && !visti.includes(chiaveInvito(r)));
  return voce ? { voce, chiave: chiaveInvito(voce) } : null;
}
