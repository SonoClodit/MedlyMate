// Parti pure dell'accesso: controlli, messaggi in italiano, lettura dei link che arrivano per email.

export function validaCredenziali({ email, password, modo }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim())) return 'Controlla l’email: manca qualcosa';
  if (modo === 'recupera') return null;
  if (!password) return 'Scrivi la password';
  if (modo === 'registrati' && password.length < 8) return 'La password deve avere almeno 8 caratteri';
  return null;
}

const MESSAGGI = {
  invalid_credentials: 'Email o password non corrette',
  invalid_grant: 'Email o password non corrette',
  email_not_confirmed: 'Prima conferma l’email: apri il link che ti abbiamo mandato',
  user_already_exists: 'Esiste già un account con questa email: accedi',
  email_exists: 'Esiste già un account con questa email: accedi',
  weak_password: 'Password troppo debole: usane una più lunga e meno prevedibile',
  same_password: 'La nuova password deve essere diversa da quella vecchia',
  over_email_send_rate_limit: 'Troppe email in poco tempo: riprova tra qualche minuto',
  over_request_rate_limit: 'Troppi tentativi in poco tempo: riprova tra qualche minuto',
  otp_expired: 'Il link è scaduto o è già stato usato: chiedine uno nuovo',
  signup_disabled: 'Le nuove iscrizioni sono chiuse',
};

export function messaggioErrore(status, corpo) {
  if (!status) return 'Nessuna connessione: riprova quando sei online';
  const codice = corpo?.error_code ?? corpo?.code ?? corpo?.error;
  if (MESSAGGI[codice]) return MESSAGGI[codice];
  if (/email not confirmed/i.test(corpo?.msg ?? corpo?.error_description ?? '')) return MESSAGGI.email_not_confirmed;
  if (status === 429) return MESSAGGI.over_request_rate_limit;
  return `Qualcosa non ha funzionato (errore ${status}): riprova`;
}

// I link nelle email di Supabase tornano all'app con i dati nell'hash (#access_token=…&type=recovery).
export function tokenDaHash(hash) {
  const p = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  if (p.get('error') || p.get('error_code')) return { errore: MESSAGGI[p.get('error_code')] ?? 'Il link non è valido: chiedine uno nuovo' };
  if (!p.get('access_token')) return null;
  return { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in') ?? 3600), type: p.get('type') };
}

// La sessione va rinnovata un minuto prima che scada. expires_at in secondi, adesso in millisecondi.
export const scadeTra = (sessione, adessoMs) => !sessione?.expires_at || sessione.expires_at * 1000 - adessoMs < 60e3 * 2;
