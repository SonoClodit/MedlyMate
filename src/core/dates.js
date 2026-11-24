// Date come stringhe AAAA-MM-GG, calcoli in UTC (nessun problema di ora legale).
const parse = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fmt = (ms) => new Date(ms).toISOString().slice(0, 10);
const DAY = 86400000;

export const addDays = (iso, n) => fmt(parse(iso) + n * DAY);
export const weekdayOf = (iso) => new Date(parse(iso)).getUTCDay();
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
export const eachDay = (dal, al) => {
  const out = [];
  for (let d = dal; d <= al; d = addDays(d, 1)) out.push(d);
  return out;
};
