-- Migrazione 'gioco_amici' (2026-11-25): profilo di gioco pubblico, amicizie, segnalazioni dei nomi.
-- Gli altri vedono SOLO i dati di gioco (nome utente, ospedale, facciata, reparti, punti, livello), mai lo studio.
-- I nomi passano dallo stesso filtro dell'app (src/core/moderazione.js): gli elenchi qui sotto devono restare
-- uguali a quelli del file JS (lo controlla test/moderazione.test.js).

-- ── Filtro dei nomi ───────────────────────────────────────────────────────────
create or replace function public.mm_normalizza(t text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
    translate(lower(coalesce(t, '')),
      'àáâãäåèéêëìíîïòóôõöùúûüýÿçñ0134578@$!€',
      'aaaaaaeeeeiiiiooooouuuuyycnoieastbasie'),
    '(.)\1{2,}', '\1\1', 'g');
$$;

-- "p*ttana": l'asterisco nel testo vale come una lettera qualsiasi
create or replace function public.mm_schema(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(p, '(.)', '[\1*]', 'g');
$$;

create or replace function public.mm_volgare(t text) returns boolean
language sql immutable set search_path = '' as $$
  with n as (select public.mm_normalizza(t) as n),
  ovunque(p) as (select unnest(array[
    -- VIETATE_OVUNQUE
    'cazz', 'minchi', 'merd', 'puttan', 'stronz', 'vaffancul', 'fancul', 'coglion', 'porcodi', 'porcamadonn',
    'diocan', 'dioporc', 'madonnaputt', 'bastard', 'frocio', 'froci', 'ricchion', 'sborr', 'pompin', 'segaiol',
    'mignott', 'bocchinar', 'inculat', 'fottut', 'fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'whore',
    'motherf', 'asshole', 'hitler', 'porn'
  ])),
  intere(p) as (select unnest(array[
    -- VIETATE_INTERE
    'culo', 'figa', 'fica', 'troia', 'zoccola', 'negro', 'negri', 'negra', 'cock', 'dick', 'sex', 'nazi', 'tette', 'puta'
  ]))
  select exists (select 1 from n, ovunque where regexp_replace(n.n, '[^a-z*]', '', 'g') ~ public.mm_schema(ovunque.p))
      or exists (select 1 from n, intere, regexp_split_to_table(n.n, '[^a-z*]+') as w
                 where w ~ ('^' || public.mm_schema(intere.p) || '$'));
$$;

create or replace function public.mm_nome_utente_valido(t text) returns boolean
language sql immutable set search_path = '' as $$
  select t ~ '^[a-z][a-z0-9._]{2,19}$'
     and not t ~ '(admin|medlymate|moderator|staff|supporto|support|units|amministra)'
     and not public.mm_volgare(t);
$$;

create or replace function public.mm_nome_ospedale_valido(t text) returns boolean
language sql immutable set search_path = '' as $$
  select char_length(t) between 2 and 40
     and t = btrim(regexp_replace(t, '\s+', ' ', 'g'))
     and not t ~* '(https?:|www\.|\.(com|it|net|org|io|eu)\M|@|\d[\d\s.-]{6,}\d)'
     and t ~ '^[[:alpha:][:digit:] ''’.,&()-]+$'
     and not public.mm_volgare(t);
$$;

-- ── Profilo di gioco ──────────────────────────────────────────────────────────
create table public.giocatori (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nome_utente text not null unique check (public.mm_nome_utente_valido(nome_utente)),
  nome_ospedale text not null check (public.mm_nome_ospedale_valido(nome_ospedale)),
  facciata text not null default 'acciaio' check (facciata in ('acciaio', 'mattone', 'pietra', 'vetro')),
  reparti text[] not null default '{}' check (cardinality(reparti) <= 80),
  punti integer not null default 0 check (punti >= 0),
  livello integer not null default 1 check (livello >= 1),
  in_classifica boolean not null default false,  -- classifica di tutti: solo se lo studente lo sceglie
  aggiornato timestamptz not null default now()
);

create table public.amicizie (
  da uuid not null references public.giocatori (user_id) on delete cascade,
  a uuid not null references public.giocatori (user_id) on delete cascade,
  stato text not null default 'attesa' check (stato in ('attesa', 'accettata')),
  creata timestamptz not null default now(),
  primary key (da, a),
  check (da <> a)
);
create unique index amicizie_coppia on public.amicizie (least(da, a), greatest(da, a));
create index amicizie_a on public.amicizie (a);

create table public.segnalazioni (
  da uuid not null default auth.uid() references auth.users (id) on delete cascade,
  segnalato uuid not null references public.giocatori (user_id) on delete cascade,
  motivo text not null default 'nome' check (motivo in ('nome', 'ospedale')),
  creata timestamptz not null default now(),
  primary key (da, segnalato, motivo),
  check (da <> segnalato)
);
create index segnalazioni_segnalato on public.segnalazioni (segnalato);

alter table public.giocatori enable row level security;
alter table public.amicizie enable row level security;
alter table public.segnalazioni enable row level security;

-- Amici accettati dell'utente (usata nelle regole, senza ricorsione RLS)
create or replace function public.mm_amici() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when da = (select auth.uid()) then a else da end
  from public.amicizie
  where stato = 'accettata' and (select auth.uid()) in (da, a);
$$;

-- Il mio profilo: lo leggo, lo creo e lo cambio. Quelli degli amici: li leggo soltanto.
create policy "il mio profilo" on public.giocatori for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "i miei amici" on public.giocatori for select to authenticated
  using (user_id in (select public.mm_amici()));

create policy "le mie amicizie" on public.amicizie for select to authenticated
  using ((select auth.uid()) in (da, a));
create policy "tolgo un'amicizia o una richiesta" on public.amicizie for delete to authenticated
  using ((select auth.uid()) in (da, a));

create policy "segnalo" on public.segnalazioni for insert to authenticated
  with check ((select auth.uid()) = da);
create policy "vedo le mie segnalazioni" on public.segnalazioni for select to authenticated
  using ((select auth.uid()) = da);

revoke all on public.giocatori, public.amicizie, public.segnalazioni from anon;
grant select, insert, update, delete on public.giocatori to authenticated;
grant select, delete on public.amicizie to authenticated;
grant select, insert on public.segnalazioni to authenticated;

-- Nomi segnalati da almeno 3 persone: nascosti agli altri finché non cambiano
create or replace function public.mm_in_revisione(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(distinct da) from public.segnalazioni where segnalato = u) >= 3;
$$;

-- Cambiare nome azzera le segnalazioni su quel nome
create or replace function public.mm_nome_cambiato() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.nome_utente is distinct from old.nome_utente then
    delete from public.segnalazioni where segnalato = new.user_id and motivo = 'nome';
  end if;
  if new.nome_ospedale is distinct from old.nome_ospedale then
    delete from public.segnalazioni where segnalato = new.user_id and motivo = 'ospedale';
  end if;
  new.aggiornato := now();
  return new;
end $$;
create trigger giocatori_nome_cambiato before update on public.giocatori
  for each row execute function public.mm_nome_cambiato();

-- ── Funzioni chiamate dall'app ────────────────────────────────────────────────
-- Richiesta per nome utente esatto (nessuna ricerca: non si possono elencare gli iscritti).
-- Se l'altro mi aveva già chiesto l'amicizia, diventiamo amici.
create or replace function public.chiedi_amicizia(nome text) returns text
language plpgsql security definer set search_path = '' as $$
declare io uuid := auth.uid(); lui uuid; esistente public.amicizie;
begin
  if io is null then raise exception 'non autenticato'; end if;
  if not exists (select 1 from public.giocatori where user_id = io) then return 'senza_profilo'; end if;
  select user_id into lui from public.giocatori where nome_utente = lower(btrim(nome));
  if lui is null then return 'non_trovato'; end if;
  if lui = io then return 'sei_tu'; end if;
  select * into esistente from public.amicizie where least(da, a) = least(io, lui) and greatest(da, a) = greatest(io, lui);
  if found then
    if esistente.stato = 'accettata' then return 'gia_amici'; end if;
    if esistente.da = lui then
      update public.amicizie set stato = 'accettata' where da = lui and a = io;
      return 'accettata';
    end if;
    return 'gia_chiesta';
  end if;
  if (select count(*) from public.amicizie where da = io and stato = 'attesa') >= 30 then return 'troppe'; end if;
  if (select count(*) from public.amicizie where io in (da, a) and stato = 'accettata') >= 200 then return 'troppe'; end if;
  insert into public.amicizie (da, a) values (io, lui);
  return 'inviata';
end $$;

create or replace function public.rispondi_amicizia(da_chi uuid, accetta boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if accetta then
    update public.amicizie set stato = 'accettata' where da = da_chi and a = auth.uid() and stato = 'attesa';
  else
    delete from public.amicizie where da = da_chi and a = auth.uid() and stato = 'attesa';
  end if;
end $$;

-- Richieste e amici con i soli nomi pubblici (per chi non è ancora amico i dati dell'ospedale non si vedono)
create or replace function public.le_mie_amicizie()
returns table (user_id uuid, nome_utente text, stato text, verso text)
language sql stable security definer set search_path = '' as $$
  select g.user_id,
         case when public.mm_in_revisione(g.user_id) then null else g.nome_utente end,
         f.stato,
         case when f.da = auth.uid() then 'inviata' else 'ricevuta' end
  from public.amicizie f
  join public.giocatori g on g.user_id = case when f.da = auth.uid() then f.a else f.da end
  where auth.uid() in (f.da, f.a);
$$;

-- Classifica: 'amici' = io e i miei amici; 'tutti' = chi ha scelto di comparire (i primi 50, più me)
create or replace function public.classifica(chi text)
returns table (user_id uuid, nome_utente text, nome_ospedale text, punti integer, livello integer, reparti integer, sono_io boolean)
language sql stable security definer set search_path = '' as $$
  select g.user_id,
         case when public.mm_in_revisione(g.user_id) and g.user_id <> auth.uid() then null else g.nome_utente end,
         case when public.mm_in_revisione(g.user_id) and g.user_id <> auth.uid() then null else g.nome_ospedale end,
         g.punti, g.livello, cardinality(g.reparti), g.user_id = auth.uid()
  from public.giocatori g
  where auth.uid() is not null and case
    when chi = 'amici' then g.user_id = auth.uid() or g.user_id in (select public.mm_amici())
    else g.in_classifica or g.user_id = auth.uid() end
  order by g.punti desc, g.nome_utente
  limit 51;
$$;

create or replace function public.nome_utente_libero(nome text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and not exists (select 1 from public.giocatori where nome_utente = lower(btrim(nome)) and user_id <> auth.uid());
$$;

revoke execute on function public.mm_amici(), public.mm_in_revisione(uuid), public.mm_nome_cambiato() from public, anon;
revoke execute on function public.chiedi_amicizia(text), public.rispondi_amicizia(uuid, boolean),
  public.le_mie_amicizie(), public.classifica(text), public.nome_utente_libero(text) from public, anon;
grant execute on function public.mm_amici(), public.mm_in_revisione(uuid) to authenticated;
grant execute on function public.chiedi_amicizia(text), public.rispondi_amicizia(uuid, boolean),
  public.le_mie_amicizie(), public.classifica(text), public.nome_utente_libero(text) to authenticated;

-- Migrazione 'gioco_aiutanti_privati' (2026-11-25): gli aiutanti interni escono dall'API pubblica.
-- mm_amici, mm_in_revisione e mm_nome_cambiato passano nello schema 'privato' (non esposto da PostgREST);
-- la regola "i miei amici", le_mie_amicizie() e classifica() li chiamano da lì. Restano chiamabili dall'app
-- solo chiedi_amicizia, rispondi_amicizia, le_mie_amicizie, classifica e nome_utente_libero.
create schema if not exists privato;
revoke all on schema privato from public, anon;
grant usage on schema privato to authenticated;
alter function public.mm_amici() set schema privato;
alter function public.mm_in_revisione(uuid) set schema privato;
alter function public.mm_nome_cambiato() set schema privato;
revoke execute on function privato.mm_in_revisione(uuid), privato.mm_nome_cambiato() from authenticated;
drop policy "i miei amici" on public.giocatori;
create policy "i miei amici" on public.giocatori for select to authenticated
  using (user_id in (select privato.mm_amici()));
-- (le_mie_amicizie e classifica ricreate uguali a sopra, con privato.mm_in_revisione e privato.mm_amici)

-- Migrazione 'gioco_stadio' (2026-11-25): lo stadio dell'ospedale, per mostrarlo agli amici.
alter table public.giocatori add column stadio text not null default 'ambulatorio'
  check (stadio in ('ambulatorio', 'poliambulatorio', 'clinica', 'zona', 'regionale', 'policlinico'));

-- Migrazioni 'gioco_punti_dal_database' e 'gioco_punti_premi' (2026-11-25): i punti in classifica li calcola il
-- database dai dati di studio dell'account (stato_utente), con le regole di src/core/traguardi.js: sessioni del
-- piano 10, Focus 15, Focus di almeno 90 minuti +10, giorni con studio 5 (al massimo 16 sessioni del piano e
-- 12 Focus al giorno). Timbri e sigilli dipendono dal fabbisogno, che sta nell'app: la colonna 'premi' = totale
-- mandato dall'app meno la base, tra 0 e 110 punti per ogni esame studiato. Livello = 1 + punti / 200.
-- Trigger: giocatori_punti_verificati (prima di ogni scrittura del profilo) e stato_utente_ricalcola_punti
-- (quando cambiano i dati di studio; tiene i premi già dichiarati). Funzioni in 'privato': punti_base,
-- punti_verificati, ricalcola_punti. Testo completo nelle migrazioni del progetto Supabase.

-- Migrazione 'gioco_inviti_e_settimana' (2026-11-26):
-- * privato.punti_dal(u, dal): punti di studio dal giorno 'dal' (regole di punti_base, senza timbri e sigilli).
-- * classifica_settimana('amici'|'tutti'): come classifica() ma con i punti da lunedì (ora italiana).
-- * tabella inviti (user_id, codice di 12 caratteri, usi): RLS, ognuno legge solo il suo; si scrive solo dalle funzioni.
-- * mio_invito(): crea o restituisce il mio codice; chi_invita(codice): il nome utente di chi invita;
--   usa_invito(codice): chi apre il link diventa subito amico di chi l'ha condiviso ('accettata', 'sei_tu',
--   'gia_amici', 'non_trovato', 'troppe', 'senza_profilo'); conta gli usi per i traguardi.
-- Testo completo nella migrazione del progetto Supabase.

-- Migrazione 'gioco_studiare_insieme' (2026-11-26):
-- * presenze (user_id, stato 'studio'|'pausa', inizio, aggiornato): la scrive solo il proprietario con aggiorna_presenza
--   (null = sessione finita); gli amici la leggono; amici_in_studio() = amici con un segno di vita negli ultimi 2 minuti.
--   Niente esame, niente durata delle pause: solo se studi o sei in pausa e da quando.
-- * inviti_studio, invita_a_studiare e inviti_studio_per_me: tolti il 30/11/2026 (migrazione 'togli_vecchi_inviti_studio'),
--   sostituiti dalle stanze di studio insieme (supabase/stanze.sql).
-- * privato.bonus_insieme(u, dal): per ogni sessione Focus di almeno 25 minuti sovrapposta per almeno 25 minuti a una
--   sessione Focus di un amico, il 10% dei punti della sessione (15, +10 se ≥ 90 minuti) arrotondato per eccesso.
--   Entra in punti_verificati (punti in classifica) e in classifica_settimana; mio_bonus_insieme() per l'app.
-- * push_iscrizioni (endpoint, chiavi, user_id): solo il proprietario; avvisi_inviati (da, a, quando): solo il server,
--   per non mandare più di un avviso ogni 30 minuti per coppia (funzione avvisa-amici).

-- Migrazione 'gioco_appelli_condivisi' (2026-11-26):
-- * appelli_condivisi (user_id, corso, anno, esame, data): solo esame e data, solo se lo studente accende
--   "Appelli con gli amici" in Esami. RLS: ognuno vede solo le sue righe; si scrive solo con condividi_appelli.
-- * condividi_appelli(p_corso, p_anno, p_voci jsonb) sostituisce le mie date (null o [] = smetto); massimo 200,
--   solo da ieri a 400 giorni avanti.
-- * appelli_amici(p_corso, p_anno): le date future degli amici (privato.mm_amici) dello stesso corso e anno, con i
--   nomi utente di chi le ha inserite. Provato con tre utenti in una transazione annullata: chi non è amico non si vede.

-- Migrazione 'gioco_sessioni_insieme' (2026-11-26): privato.sessioni_insieme(u) conta le mie sessioni Focus
-- (almeno 25 minuti) sovrapposte per almeno 25 minuti a quella di un amico, con le regole del bonus;
-- mie_sessioni_insieme() per l'app. Servono per i reparti speciali (src/core/ospedale.js, SPECIALI), che vanno
-- nella colonna reparti del profilo pubblico come gli altri.

-- Migrazioni 'limite_push_iscrizioni' e 'indici_chiavi_esterne' (2026-11-26): al massimo 10 dispositivi iscritti
-- alle notifiche per utente (privato.limite_push), indici sulle chiavi esterne e sugli appelli condivisi.
-- Controllo completo in docs/sicurezza-database.md.

-- Migrazioni 'materiali_storage' e poi 'materiali_storage_chiuso' (2026-11-26): i file dei materiali sono stati tolti
-- (spazio del piano gratuito). Cartella 'materiali' vuota, senza regole e con limite di 1 byte: eliminarla dal pannello.

-- Migrazione 'elimina_account' (2026-11-26): elimina_account() toglie l'utente che chiama da auth.users; tutte le
-- tabelle con i suoi dati si svuotano a cascata (provato in una transazione annullata: l'amico resta, il resto sparisce).
-- Nell'app: Profilo › App e account › "Elimina l'account", si conferma scrivendo "elimina".

-- Migrazioni 'punti_focus_minimo_10' e 'punti_dal_focus_minimo_10' (2026-11-28): in privato.punti_base e
-- privato.punti_dal una sessione Focus vale i 15 punti solo con almeno 10 minuti di studio (studioMin >= 10),
-- come FOCUS_MINIMO_MIN in src/core/traguardi.js: aprire e chiudere Focus non fa guadagnare punti.

-- Migrazioni 'stanze_studio_tabelle' e 'stanze_studio_funzioni' (30/11/2026): stanze di studio insieme, testo completo
-- in supabase/stanze.sql. Provate con quattro utenti in una transazione annullata.
