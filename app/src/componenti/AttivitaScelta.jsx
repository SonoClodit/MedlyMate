// Attività a scelta del piano (sezione «Altre attività» di UniTS): solo elenco, senza ore di studio.
import scelte from '../../../src/data/scelte-medicina-2025.json';

export function AttivitaScelta({ imp }) {
  const gruppo = scelte[imp.corso]?.anni?.[imp.anno];
  if (!gruppo) return null;
  return (
    <section aria-labelledby="titolo-attivita-scelta" className="grid w-full gap-3 rounded-scheda bg-superficie p-5">
      <div className="grid gap-0.5">
        <h2 id="titolo-attivita-scelta" className="text-sezione font-[650]">Attività a scelta</h2>
        <span className="text-dettaglio text-testo-3">{gruppo.gruppo}</span>
      </div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {gruppo.voci.map((v) => (
          <li key={v.codice} className="flex min-h-12 items-center justify-between gap-3 rounded-riga bg-superficie-2 py-2 pl-3 pr-3">
            <span className="min-w-0 text-[0.92rem] font-semibold">{v.nome}</span>
            <span className="shrink-0 text-dettaglio text-testo-3 numeri">{v.cfu} CFU</span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-dettaglio text-testo-3">Queste attività non hanno ore di studio nel piano. Si scelgono dal piano di studi UniTS.</p>
    </section>
  );
}
