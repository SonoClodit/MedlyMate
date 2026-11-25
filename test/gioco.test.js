import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profiloPubblico, esitoAmicizia, statoDaProfilo, serveProfiloGioco } from '../src/core/gioco.js';
import { personalizza, OSPEDALE_INIZIALE } from '../src/core/ospedale.js';

// Il profilo che gli altri vedono contiene solo dati di gioco: mai esami, ore, appelli o email.
test('profiloPubblico: solo nome utente, ospedale, facciata, stadio, reparti, punti e livello', () => {
  const ospedale = {
    nome: 'San Giusto', facciata: 'mattone',
    acquisti: [
      { id: 'stadio:poliambulatorio', tipo: 'stadio', voce: 'poliambulatorio', costo: 400 },
      { id: 'reparto:cardiologia', tipo: 'reparto', voce: 'cardiologia', costo: 100 },
    ],
  };
  const p = profiloPubblico({ nomeUtente: 'giulia.r', ospedale, punti: 812, livello: 5, inClassifica: true });
  assert.deepEqual(p, {
    nome_utente: 'giulia.r', nome_ospedale: 'San Giusto', facciata: 'mattone', stadio: 'poliambulatorio',
    reparti: ['cardiologia'], punti: 812, livello: 5, in_classifica: true,
  });
});

test('profiloPubblico: un nome dell’ospedale che non passa la moderazione diventa quello iniziale', () => {
  const p = profiloPubblico({ nomeUtente: 'giulia.r', ospedale: { nome: 'Ospedale del Cazzo', acquisti: [] }, punti: 0, livello: 1 });
  assert.equal(p.nome_ospedale, OSPEDALE_INIZIALE.nome);
  assert.equal(p.in_classifica, false, 'la classifica di tutti si sceglie, non è automatica');
});

test('personalizza rifiuta i nomi dell’ospedale che non passano la moderazione', () => {
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: 'Ospedale del Cazzo' }).errore, 'Questo nome non va bene: scegline un altro');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: 'www.sito.com' }).errore, 'Niente link, email o numeri di telefono');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: '  San   Giusto ' }).ospedale.nome, 'San Giusto');
});

test('statoDaProfilo: l’ospedale di un amico si disegna con gli stessi dati del mio', () => {
  const s = statoDaProfilo({ nome_ospedale: 'Cattinara', facciata: 'vetro', stadio: 'clinica', reparti: ['pediatria'] });
  assert.equal(s.indiceStadio, 2);
  assert.equal(s.stadio, 'clinica');
  assert.deepEqual(s.reparti, ['pediatria']);
  assert.equal(s.nome, 'Cattinara');
  assert.equal(s.facciata, 'vetro');
  assert.equal(statoDaProfilo({ stadio: 'sconosciuto', reparti: ['inesistente'] }).indiceStadio, 0, 'dati strani: si parte dall’ambulatorio e si tolgono i reparti che non esistono');
  assert.deepEqual(statoDaProfilo({ stadio: 'sconosciuto', reparti: ['inesistente'] }).reparti, []);
});

test('esitoAmicizia: ogni risposta del database ha una frase chiara', () => {
  assert.equal(esitoAmicizia('inviata', 'luca'), 'Richiesta inviata a luca');
  assert.equal(esitoAmicizia('accettata', 'luca'), 'Ora tu e luca siete amici');
  assert.equal(esitoAmicizia('non_trovato', 'luca'), 'Nessuno si chiama luca: controlla il nome utente');
  assert.equal(esitoAmicizia('sei_tu', 'luca'), 'Questo è il tuo nome utente');
  assert.equal(esitoAmicizia('gia_amici', 'luca'), 'Tu e luca siete già amici');
  assert.equal(esitoAmicizia('gia_chiesta', 'luca'), 'Hai già chiesto l’amicizia a luca');
  assert.equal(esitoAmicizia('troppe', 'luca'), 'Hai troppe richieste in attesa: aspetta qualche risposta');
  assert.equal(esitoAmicizia('senza_profilo', 'luca'), 'Prima scegli il tuo nome utente');
  assert.equal(esitoAmicizia('???', 'luca'), 'Non è andata: riprova tra poco');
});

test('serveProfiloGioco: si chiede una volta, solo con il gioco acceso e senza profilo', () => {
  assert.equal(serveProfiloGioco({ gioco: true, profilo: null, rimandato: false }), true);
  assert.equal(serveProfiloGioco({ gioco: false, profilo: null, rimandato: false }), false);
  assert.equal(serveProfiloGioco({ gioco: true, profilo: { nome_utente: 'a' }, rimandato: false }), false);
  assert.equal(serveProfiloGioco({ gioco: true, profilo: null, rimandato: true }), false);
});
