// Prima dell'app: accesso, iscrizione, password dimenticata, nuova password dal link dell'email.
import { lazy, Suspense, useState } from 'react';
import { validaCredenziali } from '@core/account.js';
import { passwordRubata, MESSAGGIO_RUBATA } from '@core/password.js';
import { Pulsante } from '../componenti/base.jsx';
import { Moneta } from '../componenti/Moneta.jsx';
import { Campo, Esito } from '../componenti/moduli.jsx';
import { Monogramma } from '../componenti/Icona.jsx';
import { account } from '../dati/sincronia.js';

const TESTI = {
  accedi: { titolo: 'Accedi', invio: 'Accedi', password: 'current-password' },
  registrati: { titolo: 'Crea il tuo account', invio: 'Crea l’account', password: 'new-password' },
  recupera: { titolo: 'Password dimenticata', invio: 'Mandami il link', password: null },
};

// Accesso nella sala operatoria: pagina sempre scura con sfondo sfumato, un ospedale d'esempio che
// gira sul telo (il 3D si carica a parte), il modulo in una scheda d'acciaio scuro.
const Ospedale3D = lazy(() => import('../ospedale3d/Ospedale3D.jsx'));
const ESEMPIO = { indiceStadio: 3, reparti: ['laboratorio', 'giardino', 'radiologia', 'odontoiatria', 'sala-operatoria', 'pronto-soccorso'], facciata: 'acciaio' };

function Scena() {
  return (
    <figure className="m-0 grid gap-2">
      <div className="relative h-[30dvh] min-h-[200px] tablet:h-[44dvh] tablet:min-h-[320px]">
        <Suspense fallback={null}><Ospedale3D stato={ESEMPIO} etichetta="Esempio: un ospedale di zona con sei reparti" /></Suspense>
      </div>
      <figcaption className="flex justify-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-black/35 px-3 py-1.5 text-dettaglio font-semibold text-testo-2">
          <Moneta size={20} />Ogni sessione di studio fa crescere il tuo ospedale
        </span>
      </figcaption>
    </figure>
  );
}

function Guscio({ children }) {
  return (
    <div className="sempre-scuro relative isolate min-h-dvh overflow-hidden bg-fondo text-testo">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_70%_at_50%_0%,var(--scena-alto)_0%,var(--fondo)_62%)]" />
      <main className="gutter mx-auto grid min-h-dvh w-full max-w-[1120px] content-center gap-6 py-8 tablet:grid-cols-[minmax(0,1.15fr)_minmax(340px,1fr)] tablet:items-center tablet:gap-12">
        <header className="order-1 grid gap-4 tablet:order-none tablet:col-start-1 tablet:row-start-1 tablet:self-end">
          <span className="inline-flex items-center gap-2">
            <Monogramma size={32} className="text-grafica" />
            <span className="text-[1.05rem] font-semibold tracking-[0.06em]">MEDLY<span className="text-marchio">MATE</span></span>
            <span className="ml-1 border-l border-linea pl-3 text-dettaglio font-semibold text-testo-3">Dal piano al camice</span>
          </span>
          <h1 className="text-[clamp(2rem,6vw,3.2rem)] font-[700] leading-[1.04] tracking-[-0.025em]">Studia, guadagna, costruisci il tuo ospedale</h1>
          <p className="max-w-[46ch] text-testo-2">Il piano di studio per Medicina e Odontoiatria a Trieste. Sessioni Focus, MedlyPoints e un ospedale che cresce da ambulatorio a policlinico.</p>
        </header>
        {/* su telefono il modulo viene subito dopo il titolo e la scena sotto; da tablet la scena resta a sinistra */}
        <div className="order-3 tablet:order-none tablet:col-start-1 tablet:row-start-2">
          <Scena />
        </div>
        <div className="order-2 tablet:order-none tablet:col-start-2 tablet:row-span-2 tablet:row-start-1 tablet:self-center">
          {children}
        </div>
        <p className="order-4 text-center text-dettaglio text-testo-3 tablet:order-none tablet:col-span-2">MedlyMate · ideato e sviluppato da Alfonso De Rosa</p>
      </main>
    </div>
  );
}

export function Accesso({ esitoIniziale, onEntrato }) {
  const [modo, setModo] = useState('accedi');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [esito, setEsito] = useState(esitoIniziale ?? null);
  const [daConfermare, setDaConfermare] = useState(null); // email appena registrata, in attesa di conferma (C-10)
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
        if (await passwordRubata(password)) { setEsito({ errore: MESSAGGIO_RUBATA }); return; }
        if (await account.registrati(email, password)) { onEntrato(); return; }
        setModo('accedi'); setPassword('');
        setEsito({ ok: `Ti abbiamo mandato un’email a ${email.trim()}: apri il link per confermare l’indirizzo, poi accedi` });
        setDaConfermare(email.trim());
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
    <Guscio>
      <section aria-labelledby="titolo-accesso" className="grid gap-4 rounded-scheda bg-superficie p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8),inset_0_0_0_1px_var(--linea)] tablet:p-7">
        <h2 id="titolo-accesso" className="text-sezione font-[650]">{t.titolo}</h2>
        {modo === 'recupera' && <p className="text-[0.95rem] text-testo-2">Ti mandiamo un’email con il link per sceglierne una nuova.</p>}
        {modo === 'registrati' && <p className="text-[0.95rem] text-testo-2">Almeno 8 caratteri. Dopo ti arriva un’email per confermare l’indirizzo.</p>}
        <form onSubmit={invia} noValidate className="grid gap-4">
          <Campo etichetta="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false}
            value={email} onChange={(e) => setEmail(e.target.value)} required aria-describedby="accesso-esito" />
          {t.password && (
            <Campo etichetta="Password" type="password" mostrabile autoComplete={t.password} minLength={modo === 'registrati' ? 8 : undefined}
              value={password} onChange={(e) => setPassword(e.target.value)} required aria-describedby="accesso-esito" />
          )}
          <Esito id="accesso-esito" esito={esito} />
          {daConfermare && (
            <div className="grid gap-1 text-[0.9rem] text-testo-2">
              <span>Non ti è arrivata? Controlla anche la posta indesiderata.</span>
              <button type="button" className="justify-self-start rounded-full px-1 font-semibold text-azione underline-offset-4 hover:underline" onClick={async () => {
                try { await account.rimandaConferma(daConfermare); setEsito({ ok: 'Ti ho rimandato l’email di conferma' }); } catch (err) { setEsito({ errore: err.message }); }
              }}>Rimandala</button>
            </div>
          )}
          <Pulsante type="submit" disabled={inCorso} className="w-full">{inCorso ? 'Un momento…' : t.invio}</Pulsante>
        </form>
        <div className="grid justify-items-start gap-0 border-t border-linea pt-1">
          {modo !== 'accedi' && <Pulsante variante="testo" className="!h-11 !px-0" onClick={() => vai('accedi')}>Hai già un account? Accedi</Pulsante>}
          {modo !== 'registrati' && <Pulsante variante="testo" className="!h-11 !px-0" onClick={() => vai('registrati')}>Non hai un account? Crealo</Pulsante>}
          {modo === 'accedi' && <Pulsante variante="testo" className="!h-11 !px-0" onClick={() => vai('recupera')}>Password dimenticata</Pulsante>}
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
    if (await passwordRubata(password)) { setEsito({ errore: MESSAGGIO_RUBATA }); setInCorso(false); return; }
    try { await account.nuovaPassword(password); onFatto(); } catch (err) { setEsito({ errore: err.message }); } finally { setInCorso(false); }
  };
  return (
    <Guscio>
      <section aria-labelledby="titolo-nuova" className="grid gap-4 rounded-scheda bg-superficie p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8),inset_0_0_0_1px_var(--linea)] tablet:p-7">
        <h2 id="titolo-nuova" className="text-sezione font-[650]">Scegli una nuova password</h2>
        <form onSubmit={invia} noValidate className="grid gap-4">
          <Campo etichetta="Nuova password" type="password" mostrabile autoComplete="new-password" minLength={8} value={password}
            onChange={(e) => setPassword(e.target.value)} required aria-describedby="nuova-esito" />
          <Esito id="nuova-esito" esito={esito} />
          <Pulsante type="submit" disabled={inCorso} className="w-full">{inCorso ? 'Un momento…' : 'Salva la password'}</Pulsante>
        </form>
      </section>
    </Guscio>
  );
}
