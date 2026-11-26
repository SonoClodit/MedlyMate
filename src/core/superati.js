// Esami superati, segnati dallo studente nella pagina Esami: escono dal piano (niente più ore per loro),
// da Focus e dal libretto in corso. Salvati in impostazioni.superati[corso|anno] = [nome dell'insegnamento],
// con la data in impostazioni.superatiQuando, così restano per ogni corso e anno e passano tra i dispositivi.
export const superatiDi = (imp, chiave) => imp?.superati?.[chiave] ?? [];

export function segnaSuperato(imp, chiave, nome, giorno) {
  const elenco = superatiDi(imp, chiave);
  return {
    ...imp,
    superati: { ...(imp?.superati ?? {}), [chiave]: elenco.includes(nome) ? elenco : [...elenco, nome] },
    superatiQuando: { ...(imp?.superatiQuando ?? {}), [`${chiave}|${nome}`]: imp?.superatiQuando?.[`${chiave}|${nome}`] ?? giorno },
  };
}

export function togliSuperato(imp, chiave, nome) {
  const { [`${chiave}|${nome}`]: _via, ...quando } = imp?.superatiQuando ?? {};
  return { ...imp, superati: { ...(imp?.superati ?? {}), [chiave]: superatiDi(imp, chiave).filter((x) => x !== nome) }, superatiQuando: quando };
}
