// Stanze di studio insieme nell'app: elenco delle stanze che mi riguardano, stato della stanza in cui sono (in tempo
// reale, con un aggiornamento di riserva), comandi e notifiche push. Regole e permessi nel database
// (supabase/stanze.sql); come Focus segue l'host in src/core/stanza.js.
import { useEffect, useRef, useState } from 'react';
import { sincronizza, scarto, firmaStanza, invitoNuovo } from '@core/stanza.js';
import { dati, utente } from './supabase.js';
import { ascolta, inTempoReale, osservaCollegamento } from './tempoReale.js';
import { CHIAVI, leggi, scrivi } from './archivio.js';

const rpc = (nome, corpo = {}) => dati(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo });
const push = (corpo) => dati('/functions/v1/avvisa-amici', { metodo: 'POST', corpo }).catch(() => {});
const visibile = () => typeof document === 'undefined' || document.visibilityState === 'visible';

// ---------- stanza su questo dispositivo: { id, attivita, turnoChiuso: { [id]: n } } ----------
export const statoLocale = () => leggi(CHIAVI.stanza, {}) ?? {};
const aggiornaLocale = (x) => scrivi(CHIAVI.stanza, { ...statoLocale(), ...x });
export const scegliAttivitaStanza = (attivita) => aggiornaLocale({ attivita });
export const chiudiTurno = (id, turno) => { const t = statoLocale().turnoChiuso ?? {}; aggiornaLocale({ turnoChiuso: { ...t, [id]: Math.max(t[id] ?? 0, turno) } }); };
const ricordaStanza = (id) => aggiornaLocale({ id });
export const dimenticaStanza = () => aggiornaLocale({ id: null });
// Sessione chiusa e registrata adesso (o scartata): la prossima della stanza non parte prima di qui (src/core/stanza.js)
export const segnaLibero = () => aggiornaLocale({ libero: Date.now() });
// "Rientra nel turno" dopo averlo chiuso: si riapre e conta da adesso (ora del server)
export const riapriTurno = (id, adessoServer) => {
  const l = statoLocale();
  const t = { ...(l.turnoChiuso ?? {}) }; delete t[id];
  aggiornaLocale({ turnoChiuso: t, rientro: { ...(l.rientro ?? {}), [id]: adessoServer } });
};

// ---------- comandi ----------
export async function creaStanza({ invitati = [], accesso = 'inviti' } = {}) {
  const id = await rpc('crea_stanza', { p_accesso: accesso, p_invitati: invitati });
  ricordaStanza(id);
  invitati.forEach((a) => push({ tipo: 'stanza-invito', stanza: id, a }));
  return id;
}
export async function invitaInStanza(stanza, amico) {
  const r = await rpc('invita_stanza', { p_stanza: stanza, p_amico: amico });
  if (r === 'invitato') push({ tipo: 'stanza-invito', stanza, a: amico });
  return r;
}
// 'entrato' | 'richiesta' | 'rifiutata' | 'piena' | 'non_trovata'
export async function entraInStanza(stanza) {
  const r = await rpc('entra_stanza', { p_stanza: stanza });
  if (r === 'entrato') ricordaStanza(stanza);
  if (r === 'richiesta') push({ tipo: 'stanza-richiesta', stanza });
  return r;
}
export async function esciDaStanza(stanza) {
  await rpc('esci_stanza', { p_stanza: stanza });
  if (statoLocale().id === stanza) dimenticaStanza();
}
// Solo l'host: la stanza si chiude per tutti, ognuno continua la sua sessione da solo. false = non la guido più io
export const chiudiStanza = (stanza) => rpc('chiudi_stanza', { p_stanza: stanza });
// Chi segue propone una pausa all'host: 'proposta' | 'gia_proposta' | 'non_si_studia' | …
export async function proponiPausa(stanza) {
  const r = await rpc('proponi_pausa', { p_stanza: stanza });
  if (r === 'proposta') push({ tipo: 'stanza-pausa', stanza });
  return r;
}
// Ho finito il mio turno prima degli altri (o ci rientro): gli altri lo vedono nella stanza
export const finisciTurno = (stanza, finito = true) => rpc('finisci_turno', { p_stanza: stanza, p_finito: finito });
export const lasciaProposta = (stanza, u) => rpc('lascia_proposta', { p_stanza: stanza, p_utente: u });
export const rispondiRichiesta = (stanza, u, accetta) => rpc('rispondi_richiesta', { p_stanza: stanza, p_utente: u, p_accetta: accetta });
export const impostaAccesso = (stanza, accesso) => rpc('imposta_accesso', { p_stanza: stanza, p_accesso: accesso });
export async function comandaStanza(stanza, azione) {
  const v = await rpc('comanda_stanza', { p_stanza: stanza, p_azione: azione });
  if (azione === 'avvia' && v) push({ tipo: 'stanza-avvio', stanza });
  return v;
}

// Avvisi in tempo reale per me (invito ricevuto, richiesta accolta, elenco da rileggere)
function useCanaleMio(fn) {
  const rif = useRef(fn);
  rif.current = fn;
  const id = utente()?.id;
  useEffect(() => (id ? ascolta(`utente:${id}`, (e) => rif.current(e)) : undefined), [id]);
}

function useCollegato() {
  const [v, setV] = useState(inTempoReale());
  useEffect(() => osservaCollegamento(setV), []);
  return v;
}

// Elenco delle stanze (stanze_per_me) e l'ultimo avviso per me da mostrare: { tipo: 'invito'|'accolto', stanza, voce }
export function useStanze({ attivo }) {
  const [elenco, setElenco] = useState([]);
  const [avviso, setAvviso] = useState(null);
  const collegato = useCollegato();
  const vivo = useRef(true);
  const giro = useRef(0); // uscendo da una stanza le risposte partite prima non contano più
  const chiesto = useRef(new Set()); // stanze in cui aspetto che l'host mi faccia entrare
  // L'elenco porta anche gli avvisi: un invito mai mostrato o una richiesta accolta si vedono pure senza tempo reale
  // e quando l'invito è arrivato ad app chiusa.
  const avvisa = (r) => {
    const accolta = r.find((s) => s.mio === 'membro' && chiesto.current.has(s.id));
    chiesto.current = new Set(r.filter((s) => s.mio === 'richiesta').map((s) => s.id));
    if (accolta) { setAvviso({ tipo: 'accolto', stanza: accolta.id, voce: accolta, quando: Date.now() }); return; }
    const visti = statoLocale().invitiVisti ?? [];
    const n = invitoNuovo(r, visti);
    if (!n) return;
    aggiornaLocale({ invitiVisti: [...visti, n.chiave].slice(-30) });
    setAvviso({ tipo: 'invito', stanza: n.voce.id, voce: n.voce, quando: Date.now() });
  };
  const ricarica = () => {
    if (!attivo || !utente()) return Promise.resolve([]);
    const mio = giro.current;
    return rpc('stanze_per_me').then((r) => {
      if (!vivo.current || mio !== giro.current) return r ?? [];
      setElenco(r ?? []); avvisa(r ?? []);
      return r ?? [];
    }).catch(() => elenco);
  };
  const togli = (id) => { giro.current += 1; setElenco((e) => e.filter((s) => s.id !== id)); };

  useCanaleMio(({ evento, dati: x }) => {
    if (!attivo) return;
    if (['stanze', 'unito'].includes(evento)) ricarica();
    if (evento === 'invito' || evento === 'accolto') {
      if (evento === 'accolto') chiesto.current.add(x?.stanza);
      ricarica(); // l'avviso lo mostra l'elenco, una volta sola
    }
  });

  useEffect(() => {
    vivo.current = true;
    if (!attivo) { setElenco([]); return () => { vivo.current = false; }; }
    ricarica();
    const t = setInterval(() => { if (visibile()) ricarica(); }, collegato ? 60_000 : 15_000);
    const torna = () => { if (visibile()) ricarica(); };
    document.addEventListener('visibilitychange', torna);
    return () => { vivo.current = false; clearInterval(t); document.removeEventListener('visibilitychange', torna); };
  }, [attivo, collegato]); // eslint-disable-line react-hooks/exhaustive-deps

  const mia = elenco.find((s) => s.mio === 'membro') ?? null;
  // la stanza in cui sono secondo il database vale più di quella ricordata sul dispositivo
  useEffect(() => { if (mia && statoLocale().id !== mia.id) ricordaStanza(mia.id); }, [mia?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return { elenco, mia, ricarica, togli, avviso, chiudiAvviso: () => setAvviso(null) };
}

// La stanza aperta: stato completo e scarto dell'orologio. Rilegge a ogni avviso; senza tempo reale ogni 4 s.
// Segno di vita ogni 30 s con l'app visibile.
export function useStanza(id) {
  const [stato, setStato] = useState(null);
  const [scartoMs, setScarto] = useState(0);
  const [chiusa, setChiusa] = useState(false);
  const collegato = useCollegato();
  const ultima = useRef(0);

  const ricarica = () => {
    if (!id || !utente()) return Promise.resolve(null);
    const inviata = Date.now();
    return rpc('stato_stanza', { p_stanza: id }).then((s) => {
      const ricevuta = Date.now();
      if (!s) { setStato(null); setChiusa(true); return null; }
      setChiusa(false);
      // lo scarto si aggiorna solo con risposte veloci (più precise)
      if (ricevuta - inviata < 1500 || !ultima.current) { setScarto(scarto({ adesso: s.adesso, inviata, ricevuta })); ultima.current = ricevuta; }
      setStato(s);
      return s;
    }).catch(() => null);
  };

  useEffect(() => {
    setStato(null); setChiusa(false);
    if (!id) return undefined;
    ricarica();
    return ascolta(`stanza:${id}`, () => ricarica());
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!id) return undefined;
    const t = setInterval(() => { if (visibile()) ricarica(); }, collegato ? 30_000 : 4000);
    const torna = () => { if (visibile()) ricarica(); };
    document.addEventListener('visibilitychange', torna);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', torna); };
  }, [id, collegato]); // eslint-disable-line react-hooks/exhaustive-deps

  const dentro = stato?.io === 'host' || stato?.io === 'membro';
  useEffect(() => {
    if (!id || !dentro) return undefined;
    const segno = () => { if (visibile()) rpc('segno_stanza', { p_stanza: id }).catch(() => {}); };
    segno();
    const t = setInterval(segno, 30_000);
    return () => clearInterval(t);
  }, [id, dentro]);

  return { stato, scarto: scartoMs, chiusa, collegato, ricarica };
}

// Focus segue la stanza: a ogni nuovo stato (e quando cambia la stanza) la mia sessione si allinea ai comandi
// dell'host. Ritorna l'ultimo evento ('avviata', 'pausa', 'ripresa', 'finita', 'staccata') per un avviso breve.
export function useSincroStanza({ id, stato, chiusa = false, scartoMs, attivitaPredefinita }) {
  const [evento, setEvento] = useState(null);
  const qui = statoLocale();
  const firma = firmaStanza({ stanza: stato, id, chiusa, aperta: Boolean(leggi(CHIAVI.focus, null)), turnoChiuso: qui.turnoChiuso?.[id] ?? 0, rientro: qui.rientro?.[id] ?? 0 });
  useEffect(() => {
    if (id && !stato && !chiusa) return; // stato non ancora letto: si aspetta
    const io = utente()?.id;
    const locale = statoLocale();
    const sessione = leggi(CHIAVI.focus, null);
    const me = stato?.membri?.find((m) => m.user_id === io);
    const r = sincronizza({
      sessione, stanza: stato, io: stato?.io ?? null, offset: scartoMs, ora: Date.now(),
      attivita: locale.attivita ?? attivitaPredefinita ?? { esameId: null, argomento: 'Studio insieme', bloccoId: null },
      nuovoId: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      entratoMs: me ? Math.max(me.entrato, locale.rientro?.[stato.id] ?? 0) : null, turnoChiuso: stato ? locale.turnoChiuso?.[stato.id] ?? 0 : 0, liberoMs: locale.libero ?? null,
    });
    if (r.sessione !== sessione) scrivi(CHIAVI.focus, r.sessione);
    if (r.evento && r.evento !== 'occupato') setEvento({ tipo: r.evento, quando: Date.now() });
  }, [firma, scartoMs]); // eslint-disable-line react-hooks/exhaustive-deps
  return evento;
}
