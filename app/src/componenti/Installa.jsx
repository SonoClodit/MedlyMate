// Aggiungere MedlyMate alla schermata Home: istruzioni per dispositivo, pulsante "Installa" dove il browser lo
// permette, scheda di promemoria in Oggi. Regole su quando proporlo in src/core/installa.js.
import { useState } from 'react';
import { daProporre, dopoRisposta } from '@core/installa.js';
import { Pulsante, TastoChiudi } from './base.jsx';
import { Icona, Monogramma } from './Icona.jsx';
import { Foglio } from './Foglio.jsx';
import { leggi, scrivi } from '../dati/archivio.js';
import { CHIAVE_INSTALLA, useInstallazione } from '../dati/installazione.js';

export function rispondi(risposta, oggi) {
  scrivi(CHIAVE_INSTALLA, dopoRisposta(leggi(CHIAVE_INSTALLA, {}), risposta, oggi));
}

export function usaProposta({ configurato, oggi }) {
  const inst = useInstallazione();
  const proposta = daProporre({ installata: inst.installata, configurato, oggi, stato: leggi(CHIAVE_INSTALLA, {}) });
  return { ...inst, proposta };
}

function Passo({ n, icona, children }) {
  return (
    <li className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-3">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-tenue font-display font-semibold text-azione numeri" aria-hidden="true">{n}</span>
      <p className="pt-1.5 text-[0.95rem] text-testo">
        {children}
        {icona && <span className="ml-1.5 inline-grid h-7 w-7 translate-y-1.5 place-items-center rounded-campo bordo-sottile text-azione" aria-hidden="true"><Icona nome={icona} size={18} /></span>}
      </p>
    </li>
  );
}

function Istruzioni({ piattaforma, puoInstallare }) {
  if (piattaforma === 'interno') {
    return (
      <p className="text-[0.95rem] text-testo-2">
        Stai guardando MedlyMate dentro un’altra app (Instagram, Facebook…), che non permette di aggiungerla alla Home.
        Tocca <b role="img" aria-label="menu con i tre puntini" className="text-testo">⋯</b> o <b className="text-testo">Apri nel browser</b>, poi segui le istruzioni da Safari (iPhone e iPad) o Chrome (Android).
      </p>
    );
  }
  if (piattaforma === 'ios') {
    return (
      <ol className="m-0 grid list-none gap-3 p-0">
        <Passo n="1" icona="condividi">Tocca il pulsante Condividi del browser. Su iPhone è in basso, su iPad in alto; se non lo vedi, tocca prima i tre puntini</Passo>
        <Passo n="2" icona="aggiungiHome">Scorri e tocca “Aggiungi alla schermata Home”</Passo>
        <Passo n="3">Tocca “Aggiungi” in alto a destra</Passo>
        <Passo n="4" icona="telefono">Apri MedlyMate dall’icona e accedi di nuovo: su iPhone e iPad la Home non condivide i dati con Safari</Passo>
      </ol>
    );
  }
  if (piattaforma === 'android') {
    return puoInstallare
      ? <p className="text-[0.95rem] text-testo-2">Tocca “Installa” qui sotto: MedlyMate comparirà tra le app, con la sua icona.</p>
      : (
        <ol className="m-0 grid list-none gap-3 p-0">
          <Passo n="1" icona="puntini">Tocca il menu del browser (i tre puntini in alto a destra)</Passo>
          <Passo n="2" icona="aggiungiHome">Tocca “Installa app” o “Aggiungi a schermata Home”</Passo>
          <Passo n="3">Conferma con “Installa”</Passo>
        </ol>
      );
  }
  return puoInstallare
    ? <p className="text-[0.95rem] text-testo-2">Clicca “Installa” qui sotto: MedlyMate si aprirà nella sua finestra, come le altre app.</p>
    : (
      <p className="text-[0.95rem] text-testo-2">
        In Chrome o Edge clicca l’icona di installazione a destra nella barra dell’indirizzo. In Safari su Mac: menu File › Aggiungi al Dock.
        MedlyMate funziona comunque benissimo anche così, nel browser.
      </p>
    );
}

// Foglio con le istruzioni. conScelte: dalla proposta automatica (più tardi / non chiedermelo più);
// dal Profilo basta chiudere.
// perNotifiche: primo passo del primo accesso dal web; chiede di aggiungerla e spiega come solo se richiesto.
export function FoglioInstalla({ oggi, onChiudi, conScelte = true, perNotifiche = false }) {
  const { piattaforma, puoInstallare, installa } = useInstallazione();
  const [spiega, setSpiega] = useState(!perNotifiche);
  const chiudiCon = (risposta) => { if (risposta) rispondi(risposta, oggi); onChiudi(); };
  return (
    <Foglio titolo="Aggiungi MedlyMate alla Home" onChiudi={() => chiudiCon(conScelte ? 'piu-tardi' : null)}>
      <div className="flex items-center gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-riga bg-[#0B1F18] text-[#34E29C]" aria-hidden="true"><Monogramma size={34} /></span>
        <p className="text-[0.92rem] text-testo-2">{perNotifiche
          ? 'Aggiungila alla schermata Home per attivare le notifiche: il buongiorno, il ripasso e il promemoria dell’appello.'
          : 'Si apre a tutto schermo come un’app, funziona anche senza rete e tiene Focus a portata di un tocco.'}</p>
      </div>
      {spiega ? <Istruzioni piattaforma={piattaforma} puoInstallare={puoInstallare} />
        : <Pulsante onClick={() => setSpiega(true)}><Icona nome="aggiungiHome" size={18} />Come aggiungerla alla Home</Pulsante>}
      <div className="grid gap-1.5 pt-1">
        {spiega && puoInstallare && piattaforma !== 'ios' && piattaforma !== 'interno' && (
          <Pulsante onClick={async () => { if (await installa()) chiudiCon('fatto'); }}><Icona nome="aggiungiHome" size={18} />Installa</Pulsante>
        )}
        {spiega && piattaforma === 'ios' && <Pulsante onClick={() => chiudiCon('fatto')}>Fatto, l’ho aggiunta</Pulsante>}
        {conScelte ? (
          <div className="flex flex-wrap justify-between gap-1">
            <Pulsante variante="testo" onClick={() => chiudiCon('piu-tardi')}>Più tardi</Pulsante>
            <Pulsante variante="testo" className="!text-testo-3" onClick={() => chiudiCon('mai')}>Non chiedermelo più</Pulsante>
          </div>
        ) : <Pulsante variante="testo" onClick={onChiudi}>Chiudi</Pulsante>}
      </div>
    </Foglio>
  );
}

// Promemoria discreto in Oggi: si chiude con la ×, che conta come "più tardi".
export function PromemoriaInstalla({ oggi, onApri }) {
  return (
    <section aria-labelledby="titolo-promemoria-home" className="flex items-start gap-3 rounded-scheda bg-superficie p-3 pl-4 pb-1 shadow-scheda">
      <span className="mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-riga bg-[#0B1F18] text-[#34E29C]" aria-hidden="true"><Monogramma size={26} /></span>
      <div className="grid min-w-0 flex-1 justify-items-start">
        <h2 id="titolo-promemoria-home" className="font-sans text-[0.95rem] font-bold tracking-normal">MedlyMate sta meglio sulla Home</h2>
        <p className="text-dettaglio text-testo-3">A tutto schermo e anche senza rete.</p>
        <Pulsante variante="testo" className="-ml-0 !h-11 !px-0" onClick={onApri}>Come si fa</Pulsante>
      </div>
      <TastoChiudi onClick={() => rispondi('piu-tardi', oggi)} etichetta="Ricordamelo più avanti" size={18} />
    </section>
  );
}
