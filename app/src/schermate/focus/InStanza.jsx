// I pezzi della stanza di studio insieme dentro Focus, uguali in sala d'attesa e a sessione aperta: la barra con chi
// c'è, "Invita" ed "Esci" sempre in vista, il foglio della stanza (richieste, inviti, link, presenti, accesso) e l'uscita
// in un solo passaggio. Dati e comandi: app/src/dati/stanze.js; regole: supabase/stanze.sql e stanze-inviti.sql.
import { useEffect, useState } from 'react';
import { MAX_MEMBRI, prossimaGuida } from '@core/stanza.js';
import { Icona } from '../../componenti/Icona.jsx';
import { leMieAmicizie } from '../../dati/gioco.js';
import { Conferma, FoglioScuro, FPulsante } from './parti.jsx';

export const iniziale = (nome = '?') => nome.trim().charAt(0).toUpperCase() || '?';
const persone = (n) => `${n} ${n === 1 ? 'persona' : 'persone'}`;

// Cerchio con l'iniziale; il puntino dice se ha l'app aperta adesso
export function Volto({ m, size = 40, selezionato = false }) {
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full font-display font-semibold ${selezionato ? 'bg-focus-accento text-[#0B1511]' : 'bg-[#24484A] text-focus-testo'} ${m.finito && !selezionato ? 'opacity-55' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {iniziale(m.nome_utente)}
      <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--focus-superficie)] ${m.collegato && !m.finito ? 'bg-focus-accento' : 'bg-focus-testo-2/60'}`} />
    </span>
  );
}

// Barra della stanza a sessione aperta. A sinistra chi c'è (apre il foglio), a destra le due cose che si cercano sempre.
export function BarraStanza({ membri, guida, collegata, onApri, onEsci }) {
  const host = membri.find((m) => m.host);
  const studiano = membri.filter((m) => !m.finito).length;
  const chi = guida ? 'Guidi tu' : `Guida ${host?.nome_utente ?? '…'}`;
  const quanti = !collegata || studiano === membri.length ? persone(membri.length) : `${studiano} di ${membri.length} studiano`;
  return (
    <section aria-label="La stanza" className="focus-scheda flex w-full max-w-[560px] items-center gap-2 rounded-[20px] p-2">
      <button type="button" onClick={onApri} aria-haspopup="dialog" aria-label={`${chi}, ${quanti}: apri la stanza`}
        className="focus-premi flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[14px] pl-1 pr-1.5 text-left hover:bg-white/5">
        <span className="flex shrink-0 -space-x-2.5" aria-hidden="true">
          {membri.slice(0, 2).map((m) => <Volto key={m.user_id} m={m} size={32} />)}
          {membri.length > 2 && <span className="relative grid h-8 w-8 place-items-center rounded-full bg-focus-elevata text-[0.75rem] font-bold shadow-[0_0_0_2px_var(--focus-superficie)]">+{membri.length - 2}</span>}
        </span>
        <span className="grid min-w-0 leading-tight">
          <span className="truncate text-[0.92rem] font-bold">{chi}</span>
          <span className="truncate text-[0.78rem] text-focus-testo-2">{quanti}</span>
        </span>
      </button>
      <FPulsante variante="secondario" className="!h-11 shrink-0 !px-3.5 text-[0.9rem]" onClick={onApri} aria-label="Invita amici nella stanza"><Icona nome="piu" size={18} />Invita</FPulsante>
      <FPulsante variante="secondario" className="!h-11 shrink-0 !px-3.5 text-[0.9rem]" onClick={onEsci} aria-label="Esci dalla stanza">Esci</FPulsante>
    </section>
  );
}

export function Richieste({ richieste, onRispondi }) {
  const [attesa, setAttesa] = useState(null);
  if (!richieste.length) return null;
  const rispondi = (u, si) => { setAttesa(u); Promise.resolve(onRispondi(u, si)).finally(() => setAttesa(null)); };
  return (
    <section aria-label="Vogliono entrare" role="status" className="grid w-full max-w-[560px] gap-2">
      {richieste.map((r) => (
        <div key={r.user_id} className="focus-scheda flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] p-2 pl-3">
          <span className="min-w-0 flex-1 basis-[9rem] text-[0.92rem]"><b className="[overflow-wrap:anywhere]">{r.nome_utente}</b> vuole entrare</span>
          <span className="ml-auto flex gap-2">
            <FPulsante variante="secondario" className="!h-11 !px-4 text-[0.9rem]" disabled={attesa === r.user_id} onClick={() => rispondi(r.user_id, false)} aria-label={`No, non far entrare ${r.nome_utente}`}>No</FPulsante>
            <FPulsante className="!h-11 !px-4 text-[0.9rem]" disabled={attesa === r.user_id} onClick={() => rispondi(r.user_id, true)} aria-label={`Fai entrare ${r.nome_utente}`}>Fai entrare</FPulsante>
          </span>
        </div>
      ))}
    </section>
  );
}

const TITOLO = 'font-sans text-[0.9rem] font-bold tracking-normal text-focus-testo';
const ESITI = {
  gia_dentro: 'È già nella stanza', piena: 'La stanza è piena', troppi: 'Troppi inviti in sospeso: aspetta che qualcuno entri',
  non_amico: 'Non è più tra i tuoi amici', chiusa: 'La stanza è chiusa',
};

// Amici da invitare: chiunque sia dentro invita i suoi. Chi è già invitato si può avvisare di nuovo.
function Invita({ stanza, membri }) {
  const [amici, setAmici] = useState(null);
  const [errore, setErrore] = useState(null);
  const [stati, setStati] = useState({}); // user_id → 'invio' | 'invitato'
  const [cerca, setCerca] = useState('');
  const [copiato, setCopiato] = useState(false);
  const carica = () => { setErrore(null); leMieAmicizie().then((r) => setAmici((r ?? []).filter((x) => x.stato === 'accettata'))).catch(() => { setAmici([]); setErrore('Non riesco a leggere i tuoi amici'); }); };
  useEffect(carica, []);
  const dentro = new Set(membri.map((m) => m.user_id));
  const invitati = stanza.stato.invitati ?? [];
  const piena = membri.length >= MAX_MEMBRI;
  const fuori = (amici ?? []).filter((a) => !dentro.has(a.user_id));
  const lista = fuori.filter((a) => a.nome_utente.toLowerCase().includes(cerca.trim().toLowerCase()));
  const invita = async (a) => {
    setErrore(null); setStati((x) => ({ ...x, [a.user_id]: 'invio' }));
    let esito = null;
    try { esito = await stanza.invita(a.user_id); } catch { setErrore('Non riesco a raggiungere la stanza: riprova'); }
    if (esito && esito !== 'invitato') setErrore(`${a.nome_utente}: ${ESITI[esito] ?? 'non è andata, riprova'}`);
    setStati((x) => ({ ...x, [a.user_id]: esito === 'invitato' ? 'invitato' : null }));
  };
  const link = `${location.origin}/?stanza=${stanza.stato.id}`;
  const condividi = async () => {
    if (typeof navigator.share === 'function') { try { await navigator.share({ title: 'MedlyMate', text: 'Studiamo insieme su MedlyMate: entra nella stanza', url: link }); } catch { /* chiuso dallo studente */ } return; }
    try { await navigator.clipboard.writeText(link); setCopiato(true); setTimeout(() => setCopiato(false), 2500); } catch { setErrore('Non riesco a copiare il link'); }
  };
  return (
    <section aria-labelledby="invita-stanza" className="grid gap-3">
      <h3 id="invita-stanza" className={TITOLO}>Invita amici</h3>
      {piena ? <p className="text-[0.9rem] text-focus-testo-2">La stanza è piena: siete in {MAX_MEMBRI}.</p> : (<>
        {fuori.length > 8 && (
          <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} aria-label="Cerca un amico" placeholder="Cerca un amico" autoComplete="off"
            className="h-12 w-full rounded-full bg-white/[0.05] px-5 text-[1rem] text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)] outline-none placeholder:text-focus-testo-2 focus:shadow-[inset_0_0_0_2px_var(--focus-accento)]" />
        )}
        {amici === null ? <p className="text-[0.9rem] text-focus-testo-2">Carico i tuoi amici…</p>
          : !lista.length ? (
            <p className="text-[0.9rem] text-focus-testo-2">{cerca ? 'Nessun amico con questo nome.' : amici.length ? 'Tutti i tuoi amici sono già qui.' : errore ? '' : 'Non hai ancora amici su MedlyMate.'}</p>
          ) : (
            <ul className="m-0 grid list-none gap-1 p-0">
              {lista.map((a) => {
                const stato = stati[a.user_id];
                const gia = invitati.includes(a.user_id) || stato === 'invitato';
                return (
                  <li key={a.user_id} className="flex min-h-14 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#24484A] font-display font-semibold" aria-hidden="true">{iniziale(a.nome_utente)}</span>
                    <span className="grid min-w-0 flex-1 leading-tight">
                      <span className="truncate font-bold">{a.nome_utente}</span>
                      {gia && <span className="text-[0.8rem] text-focus-accento" role="status">{stato === 'invitato' ? 'Invito mandato' : 'Invitato, non è ancora entrato'}</span>}
                    </span>
                    <FPulsante variante={gia ? 'secondario' : 'principale'} className="!h-11 shrink-0 !px-4 text-[0.9rem]" disabled={Boolean(stato)} onClick={() => invita(a)}
                      aria-label={gia ? `Ricorda l’invito a ${a.nome_utente}` : `Invita ${a.nome_utente}`}>
                      {stato === 'invitato' ? <><Icona nome="spunta" size={16} />Fatto</> : gia ? 'Ricorda' : 'Invita'}
                    </FPulsante>
                  </li>
                );
              })}
            </ul>
          )}
        {errore && <p role="alert" className="text-[0.88rem] font-semibold text-[#FF8F5E]">{errore}</p>}
        <div className="flex flex-wrap gap-2">
          <FPulsante variante="secondario" onClick={condividi} aria-live="polite"><Icona nome={copiato ? 'spunta' : 'condividi'} size={18} />{copiato ? 'Link copiato' : 'Manda il link'}</FPulsante>
          {amici?.length === 0 && !errore && <a href="#amici" className="focus-premi inline-flex h-12 items-center gap-2 rounded-full px-5 text-[0.95rem] font-semibold text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)]"><Icona nome="amici" size={18} />Aggiungi un amico</a>}
          {errore && amici?.length === 0 && <FPulsante variante="secondario" onClick={carica}>Riprova</FPulsante>}
        </div>
        <p className="text-[0.82rem] text-focus-testo-2">Il link vale per chi hai invitato e per gli amici di chi guida la stanza.</p>
      </>)}
    </section>
  );
}

// Aperta / solo su invito (solo l'host)
export function Accesso({ valore, onCambia }) {
  const voci = [['libero', 'Tutti gli amici', 'I tuoi amici la vedono ed entrano quando vogliono.'], ['inviti', 'Solo su invito', 'Entra chi è invitato; gli altri amici chiedono e decidi tu.']];
  return (
    <fieldset className="m-0 grid gap-2.5 border-0 p-0">
      <legend className={`mb-2.5 ${TITOLO}`}>Chi può entrare</legend>
      <div className="grid grid-cols-2 gap-1 rounded-full bg-[var(--focus-tasto)] p-1 shadow-[inset_0_0_0_1px_var(--focus-linea)]">
        {voci.map(([v, n]) => (
          <button key={v} type="button" aria-pressed={valore === v} onClick={() => valore !== v && onCambia(v)}
            className={`focus-premi h-11 rounded-full px-2 text-[0.88rem] font-bold transition-colors ${valore === v ? 'bg-focus-testo text-[#0B1511]' : 'text-focus-testo-2 hover:text-focus-testo'}`}>{n}</button>
        ))}
      </div>
      <p className="text-[0.85rem] text-focus-testo-2">{voci.find(([v]) => v === valore)?.[2]}</p>
    </fieldset>
  );
}

export function FoglioStanza({ stanza, membri, onChiudi, onEsci }) {
  const guida = stanza.stato.io === 'host';
  const [errore, setErrore] = useState(null);
  const prova = (p) => { setErrore(null); return p.catch(() => setErrore('Non riesco a raggiungere la stanza: riprova')); };
  return (
    <FoglioScuro titolo={guida ? 'La tua stanza' : `La stanza di ${membri.find((m) => m.host)?.nome_utente ?? ''}`} onChiudi={onChiudi}>
      <div className="grid gap-6">
        {guida && <Richieste richieste={stanza.stato.richieste ?? []} onRispondi={(u, si) => prova(stanza.rispondi(u, si))} />}
        <Invita stanza={stanza} membri={membri} />
        <section aria-labelledby="presenti-stanza" className="grid gap-2">
          <h3 id="presenti-stanza" className={TITOLO}>Nella stanza, {membri.length} di {MAX_MEMBRI}</h3>
          <ul className="m-0 grid list-none gap-1 p-0">
            {membri.map((m) => (
              <li key={m.user_id} className="flex min-h-12 items-center gap-3">
                <Volto m={m} size={36} />
                <span className="min-w-0 flex-1 truncate font-semibold">{m.nome_utente}{m.user_id === stanza.io ? ' (tu)' : ''}</span>
                <span className="text-[0.85rem] text-focus-testo-2">{m.stato}</span>
              </li>
            ))}
          </ul>
        </section>
        {guida && <Accesso valore={stanza.stato.accesso} onCambia={(v) => prova(stanza.accesso(v))} />}
        {errore && <p role="alert" className="text-[0.88rem] font-semibold text-[#FF8F5E]">{errore}</p>}
        <FPulsante variante="secondario" className="w-full" onClick={onEsci}><Icona nome="esci" size={18} />Esci dalla stanza</FPulsante>
      </div>
    </FoglioScuro>
  );
}

// Uscita in un solo passaggio: si sceglie qui cosa succede a me e agli altri, senza altre domande dopo.
// sessione: la mia sessione segue la stanza (allora si può continuare da soli o chiuderla).
export function UscitaStanza({ stanza, membri, adesso, sessione, onChiudi, onTermina, onUscito }) {
  const guida = stanza.stato.io === 'host';
  const erede = guida ? prossimaGuida(membri, adesso) : null;
  const host = membri.find((m) => m.host)?.nome_utente;
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);
  const fai = (azione, detto, dopo) => async () => {
    if (inCorso) return;
    setErrore(null); setInCorso(true);
    try { await azione(); onChiudi(); dopo?.(); onUscito?.(detto); } catch (e) { setErrore(e?.message?.startsWith('Ora la stanza') ? e.message : 'Non riesco a raggiungere la stanza: riprova'); setInCorso(false); }
  };
  const avanti = sessione ? ': la tua sessione continua' : '';
  const chiudi = { testo: 'Chiudi la stanza per tutti', onClick: fai(stanza.chiudi, `Stanza chiusa${avanti}`), pericolo: true };
  const finisci = { testo: 'Termina la sessione ed esci', onClick: fai(stanza.esci, null, onTermina) };
  const comuni = { onNo: onChiudi, no: sessione ? 'Resta e continua' : 'Resta', occupato: inCorso, errore };
  if (guida && !erede) return (
    <Conferma {...comuni} titolo="Chiudere la stanza?" si={sessione ? 'Chiudi e continua da solo' : 'Chiudi la stanza'} onSi={fai(stanza.chiudi, `Stanza chiusa${avanti}`)} altre={sessione ? [finisci] : []}>
      Ci sei solo tu.{sessione ? ' La sessione può continuare anche senza la stanza.' : ''}
    </Conferma>
  );
  if (guida) return (
    <Conferma {...comuni} titolo="Uscire dalla stanza?" si={sessione ? 'Esci e continua da solo' : 'Esci'} onSi={fai(stanza.esci, `Sei uscito${avanti}`)} altre={[...(sessione ? [finisci] : []), chiudi]}>
      Se esci, la guida passa a <b className="text-focus-testo">{erede.nome_utente}</b>. Se la chiudi, {sessione ? 'ognuno continua la sua sessione da solo' : 'escono tutti'}.
    </Conferma>
  );
  return (
    <Conferma {...comuni} titolo="Uscire dalla stanza?" si={sessione ? 'Esci e continua da solo' : 'Esci'} onSi={fai(stanza.esci, `Sei uscito${avanti}`)} altre={sessione ? [finisci] : []}>
      {sessione ? `Non segui più ${host ?? 'chi guida'}: pause e fine le decidi tu. Gli altri continuano.` : 'Potrai rientrare se la stanza è aperta agli amici o se ti invitano di nuovo.'}
    </Conferma>
  );
}
