// Modulo di un pasto (pranzo o cena): orari, "solo oggi" o "di solito". Usato per correggere il pasto dal turno di
// Oggi e dalla domanda "Hai pranzato?" (DomandaPasto.jsx). Scrive nelle impostazioni con le funzioni di
// src/core/abitudini.js, nello stesso salvataggio dello storico dei pasti.
import { useState } from 'react';
import { impostaPasto, togliPasto, rifiutaPasto, pastiDelGiorno } from '@core/abitudini.js';
import { modificaGiorno } from '@core/giorno.js';
import { Pulsante } from './base.jsx';
import { Foglio } from './Foglio.jsx';
import { orario } from '@core/testi.js';
import { Campo, Segmenti, Esito } from './moduli.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const minuti = (t) => { const x = /^(\d{1,2}):(\d{2})$/.exec(t ?? ''); return x ? Number(x[1]) * 60 + Number(x[2]) : NaN; };
export const NOME_PASTO = { pranzo: 'Pranzo', cena: 'Cena' };
const nuovoId = () => `e${Date.now().toString(36)}`;

// Scrive in un colpo solo il giorno e lo storico delle registrazioni (stesso salvataggio, stessa sincronia).
function scriviImp(data, { giorno, pastiStorico }) {
  const imp = leggi(CHIAVI.impostazioni, {});
  scrivi(CHIAVI.impostazioni, { ...imp, pastiStorico, perGiorno: modificaGiorno(imp.perGiorno ?? {}, data, () => giorno) });
}
// Ritorna il messaggio d'errore, oppure null se il pasto è stato salvato.
export function salvaPasto(data, oggi, fascia, orarioNuovo, soloOggi) {
  const imp = leggi(CHIAVI.impostazioni, {});
  const r = impostaPasto(imp, data, fascia, orarioNuovo, { soloOggi, id: nuovoId(), oggi });
  if (!r.errore) scriviImp(data, r);
  return r.errore;
}
export function eliminaPasto(data, fascia) {
  scriviImp(data, togliPasto(leggi(CHIAVI.impostazioni, {}), data, fascia));
}

// `semplice`: niente scelta "Solo oggi / Di solito" (il pasto vale come registrazione di oggi), usato dalla domanda.
// `onTogli`: se presente compare "Togli" (correzione di un pasto già segnato).
export function FormPasto({ fascia, data, oggi, inizio, perDefault = 'solito', semplice = false, testoAnnulla = 'Annulla', onTogli, onFatto, onAnnulla }) {
  const futuro = data > oggi;
  const [x, setX] = useState({ da: hhmm(inizio.daMin), a: hhmm(inizio.aMin), quando: futuro ? 'oggi' : perDefault });
  const [esito, setEsito] = useState(null);
  const invia = (e) => {
    e.preventDefault();
    const errore = salvaPasto(data, oggi, fascia, { daMin: minuti(x.da), aMin: minuti(x.a) }, !semplice && x.quando === 'oggi');
    if (errore) return setEsito({ errore });
    onFatto();
  };
  const idCampo = `${fascia}-${data}`;
  return (
    <form onSubmit={invia} noValidate className="grid gap-3 rounded-riga p-3 bordo-sottile">
      <div className="grid grid-cols-2 gap-3">
        <Campo id={`${idCampo}-da`} etichetta="Dalle" type="time" step={300} value={x.da} onChange={(e) => setX({ ...x, da: e.target.value })} />
        <Campo id={`${idCampo}-a`} etichetta="Alle" type="time" step={300} value={x.a} onChange={(e) => setX({ ...x, a: e.target.value })} />
      </div>
      {!futuro && !semplice && (
        <>
          <Segmenti etichetta="Vale" valore={x.quando} onCambia={(v) => setX({ ...x, quando: v })}
            opzioni={[{ valore: 'oggi', testo: 'Solo oggi' }, { valore: 'solito', testo: 'Di solito' }]} />
          <p className="text-dettaglio text-testo-3">{x.quando === 'oggi' ? 'Un’eccezione di oggi: le tue abitudini non cambiano.' : 'Conta come una tua abitudine, una volta al giorno: serve a prevedere i giorni dopo.'}</p>
        </>
      )}
      {futuro && <p className="text-dettaglio text-testo-3">Vale solo per quel giorno: le tue abitudini non cambiano.</p>}
      <Esito esito={esito} />
      <div className="flex flex-wrap gap-2">
        <Pulsante type="submit">Salva</Pulsante>
        {onTogli && <Pulsante variante="secondario" onClick={onTogli}>Togli</Pulsante>}
        <Pulsante variante="testo" onClick={onAnnulla ?? onFatto}>{testoAnnulla}</Pulsante>
      </div>
    </form>
  );
}

// Foglio per correggere il pasto di oggi dalla riga del turno: cambia gli orari ("Solo oggi" o "Di solito") oppure lo toglie.
export function FoglioPasto({ fascia, imp, oggi, onChiudi }) {
  const p = pastiDelGiorno(imp, oggi).find((x) => x.fascia === fascia);
  if (!p) return null;
  const togli = () => {
    if (p.origine === 'del-giorno') eliminaPasto(oggi, fascia);
    else {
      const corrente = leggi(CHIAVI.impostazioni, {});
      scrivi(CHIAVI.impostazioni, { ...corrente, perGiorno: modificaGiorno(corrente.perGiorno ?? {}, oggi, (g) => rifiutaPasto(g, fascia)) });
    }
    onChiudi();
  };
  return (
    <Foglio titolo={NOME_PASTO[fascia]} onChiudi={onChiudi}>
      <p className="text-dettaglio text-testo-3">{p.origine === 'previsto' ? `Previsto dalle tue abitudini, ${orario(p.daMin)}–${orario(p.aMin)}.` : 'Correggi gli orari o toglilo: il piano si ricalcola.'}</p>
      <FormPasto fascia={fascia} data={oggi} oggi={oggi} inizio={p} perDefault="oggi" onTogli={togli} onFatto={onChiudi} />
    </Foglio>
  );
}
