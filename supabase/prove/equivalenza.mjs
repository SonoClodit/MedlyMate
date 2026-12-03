// Confronta puntiFocus (JS) con privato.punti_focus (SQL) su sessioni casuali con sovrapposizioni e arrotondamenti.
// Uso: node supabase/prove/equivalenza.mjs  (serve il database locale creato da ricrea-e-prova.sh)
import { execFileSync } from 'node:child_process';
import { puntiFocus } from '../../src/core/puntifocus.js';
const psql = (sql) => execFileSync('psql', ['-h', '/tmp/pgtest', '-p', '54329', '-U', 'postgres', '-d', 'mm', '-At', '-q', '-c', sql]).toString().trim();
let seme = 12345; const rnd = () => (seme = (seme * 1664525 + 1013904223) % 4294967296) / 4294967296;
const U = '99999999-0000-0000-0000-000000000009', MIN = 60000, T0 = Date.UTC(2026, 11, 10, 8, 0);
psql(`insert into auth.users values ('${U}') on conflict do nothing`);
let diversi = 0; const N = 300;
for (let k = 0; k < N; k++) {
  const sessioni = []; const n = 1 + Math.floor(rnd() * 12);
  for (let i = 0; i < n; i++) {
    const g = Math.floor(rnd() * 2), durata = 5 + Math.floor(rnd() * 200), inizio = T0 + g * 86400000 + Math.floor(rnd() * 600) * MIN;
    const studioMin = Math.floor(rnd() * (durata + 20)), data = new Date(inizio).toISOString().slice(0, 10);
    sessioni.push({ id: 's' + i + (rnd() < 0.1 ? 'dup' : ''), data, inizio, fine: inizio + durata * MIN, studioMin });
    if (rnd() < 0.1) sessioni.push({ ...sessioni[sessioni.length - 1] });
  }
  const dati = JSON.stringify({ sessioni }).replace(/'/g, "''");
  const sql = psql(`insert into public.stato_utente(user_id,dati) values ('${U}','${dati}') on conflict (user_id) do update set dati=excluded.dati; select privato.punti_focus('${U}'::uuid, ${T0}::numeric);`).split('\n').pop();
  const js = puntiFocus(sessioni, { da: T0 }).totale;
  if (Number(sql) !== js) { diversi++; if (diversi < 5) console.log('DIVERSO', { sql, js, sessioni }); }
}
console.log(`casi: ${N}, diversi: ${diversi}`);
process.exit(diversi ? 1 : 0);
