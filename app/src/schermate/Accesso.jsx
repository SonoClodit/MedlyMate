// Prima dell'app: accesso, iscrizione, password dimenticata, nuova password dal link dell'email.
import { useState } from 'react';
import { validaCredenziali } from '@core/account.js';
import { Pulsante, BarraTreParti, Sigillo } from '../componenti/base.jsx';
import { Campo, Esito } from '../componenti/moduli.jsx';
import { Monogramma } from '../componenti/Icona.jsx';
import { account } from '../dati/sincronia.js';

const TESTI = {
  accedi: { titolo: 'Accedi', invio: 'Accedi', password: 'current-password' },
  registrati: { titolo: 'Crea il tuo account', invio: 'Crea l’account', password: 'new-password' },
  recupera: { titolo: 'Password dimenticata', invio: 'Mandami il link', password: null },
};

// Il segno del prodotto: tre righe del libretto che si riempiono, una già con il sigillo (illustrazione).
function LibrettoEsempio() {
  const righe = [['Anatomia', 1, 0], ['Fisiologia', 0.55, 0.3], ['Biochimica', 0.2, 0.6]];
  return (
    <div className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda" aria-hidden="true">
      {righe.map(([nome, f, p]) => (
        <div key={nome} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
          <span className="text-[0.9rem] font-bold">{nome}</span>
          {f === 1 ? <Sigillo size={30} className="-my-2" /> : <span className="text-dettaglio font-semibold text-testo-3 numeri">{Math.round(f * 100)}%</span>}
          <div className="col-span-2"><BarraTreParti fatto={f} pianificato={p} fabbisogno={1} etichetta="" /></div>
        </div>
      ))}
    </div>
  );
}

function Guscio({ children, conEsempio = false }) {
  return (
    <main className="gutter mx-auto grid min-h-dvh w-full max-w-[1080px] content-center gap-8 py-10 tablet:grid-cols-2 tablet:items-center tablet:gap-12">
      <header className="grid gap-5">
        <span className="inline-flex items-center gap-2 text-testo">
          <Monogramma size={32} className="text-grafica" />
          <span className="text-[1.05rem] font-semibold tracking-[0.06em]">MEDLY<span className="text-grafica">MATE</span></span>
        </span>
        <h1 className="text-[clamp(1.9rem,5vw,2.8rem)] font-[650] leading-[1.08]">Dal calendario delle lezioni alla data dell’esame</h1>
        <p className="max-w-[46ch] text-testo-2">Il piano di studio per Medicina e Odontoiatria a Trieste: quanto studiare ogni giorno, e cosa recuperare.</p>
        {conEsempio && <div className="hidden max-w-[380px] tablet:block"><LibrettoEsempio /></div>}
      </header>
      {children}
      <p className="text-center text-dettaglio text-testo-3 tablet:col-span-2">MedlyMate · ideato e sviluppato da Alfonso De Rosa</p>
    </main>
  );
}

export function Accesso({ esitoIniziale, onEntrato }) {
  const [modo, setModo] = useState('accedi');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [esito, setEsito] = useState(esitoIniziale ?? null);
  const [inCorso, setInCorso] = useState(false);
  const t = TESTI[modo];

  const invia = async (e) => {
    e.preventDefault();
    const errore = validaCredenziali({ email, password, modo });
    if (errore) { setEsito({ errore }); return; }
    setInCorso(true); setEsito(null);
    try {
      if (modo === 'accedi') { await account.accedi(email, password); onEntrato(); return; }
      if (modo === 'registrati') {
        if (await account.registrati(email, password)) { onEntrato(); return; }
        setModo('accedi'); setPassword('');
        setEsito({ ok: `Ti abbiamo mandato un’email a ${email.trim()}: apri il link per confermare l’indirizzo, poi accedi` });
      } else {
        await account.recuperaPassword(email);
        setEsito({ ok: 'Se l’email è registrata ti arriva un link per scegliere una nuova password' });
      }
    } catch (err) {
      setEsito({ errore: err.message });
    } finally { setInCorso(false); }
  };
  const vai = (m) => { setModo(m); setEsito(null); };

  return (
    <Guscio conEsempio>
      <section aria-labelledby="titolo-accesso" className="grid gap-4 rounded-scheda bg-superficie p-5 shadow-scheda tablet:p-7">
        <h2 id="titolo-accesso" className="text-sezione font-[650]">{t.titolo}</h2>
        {modo === 'recupera' && <p className="text-[0.95rem] text-testo-2">Ti mandiamo un’email con il link per sceglierne una nuova.</p>}
        {modo === 'registrati' && <p className="text-[0.95rem] text-testo-2">Almeno 8 caratteri. Dopo ti arriva un’email per confermare l’indirizzo.</p>}
        <form onSubmit={invia} noValidate className="grid gap-4">
          <Campo etichetta="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false}
            value={email} onChange={(e) => setEmail(e.target.value)} required aria-describedby="accesso-esito" />
          {t.password && (
            <Campo etichetta="Password" type="password" autoComplete={t.password} minLength={modo === 'registrati' ? 8 : undefined}
              value={password} onChange={(e) => setPassword(e.target.value)} required aria-describedby="accesso-esito" />
          )}
          <Esito id="accesso-esito" esito={esito} />
          <Pulsante type="submit" disabled={inCorso} className="w-full">{inCorso ? 'Un momento…' : t.invio}</Pulsante>
        </form>
        <div className="grid justify-items-start gap-0.5 border-t border-linea pt-3">
          {modo !== 'accedi' && <Pulsante variante="testo" className="!px-0" onClick={() => vai('accedi')}>Hai già un account? Accedi</Pulsante>}
          {modo !== 'registrati' && <Pulsante variante="testo" className="!px-0" onClick={() => vai('registrati')}>Non hai un account? Crealo</Pulsante>}
          {modo === 'accedi' && <Pulsante variante="testo" className="!px-0" onClick={() => vai('recupera')}>Password dimenticata</Pulsante>}
        </div>
      </section>
    </Guscio>
  );
}

export function NuovaPassword({ onFatto }) {
  const [password, setPassword] = useState('');
  const [esito, setEsito] = useState(null);
  const [inCorso, setInCorso] = useState(false);
  const invia = async (e) => {
    e.preventDefault();
    if (password.length < 8) { setEsito({ errore: 'La password deve avere almeno 8 caratteri' }); return; }
    setInCorso(true);
    try { await account.nuovaPassword(password); onFatto(); } catch (err) { setEsito({ errore: err.message }); } finally { setInCorso(false); }
  };
  return (
    <Guscio>
      <section aria-labelledby="titolo-nuova" className="grid gap-4 rounded-scheda bg-superficie p-5 shadow-scheda tablet:p-7">
        <h2 id="titolo-nuova" className="text-sezione font-[650]">Scegli una nuova password</h2>
        <form onSubmit={invia} noValidate className="grid gap-4">
          <Campo etichetta="Nuova password" type="password" autoComplete="new-password" minLength={8} value={password}
            onChange={(e) => setPassword(e.target.value)} required aria-describedby="nuova-esito" />
          <Esito id="nuova-esito" esito={esito} />
          <Pulsante type="submit" disabled={inCorso} className="w-full">{inCorso ? 'Un momento…' : 'Salva la password'}</Pulsante>
        </form>
      </section>
    </Guscio>
  );
}
