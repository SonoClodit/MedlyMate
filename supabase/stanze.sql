-- Stanze di studio insieme (migrazione 'stanze_studio', 30/11/2026). Chi invita apre una stanza e ne è l'host:
-- sala d'attesa con gli ospedali di chi entra, accesso libero (gli amici dell'host entrano) o solo su invito (gli amici
-- chiedono di entrare e l'host accetta), Focus guidato dall'host per tutti (inizia, pausa, riprendi, termina).
-- Tutto si scrive solo con le funzioni qui sotto; le tabelle hanno RLS senza regole di scrittura.
-- Tempo reale: ogni cambio manda un avviso privato (realtime.send, private = true) sul canale 'stanza:<id>' e, a chi
-- interessa, su 'utente:<id>'. Gli avvisi non portano dati: l'app rilegge lo stato con stato_stanza.
-- Chi può ascoltare un canale lo decide la regola su realtime.messages (in fondo).

create table if not exists public.stanze (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users(id) on delete cascade,
  accesso text not null default 'inviti' check (accesso in ('libero', 'inviti')),
  fase text not null default 'attesa' check (fase in ('attesa', 'studio', 'pausa')),
  segmenti jsonb not null default '[]'::jsonb, -- turno in corso: [{ tipo: 'studio'|'pausa', da: ms, a: ms|null }]
  turno int not null default 0,
  versione int not null default 0,
  creata timestamptz not null default now(),
  aggiornata timestamptz not null default now(),
  chiusa timestamptz
);
create index if not exists stanze_host on public.stanze (host) where chiusa is null;

create table if not exists public.stanza_membri (
  stanza uuid not null references public.stanze(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  entrato timestamptz not null default now(),
  segno timestamptz not null default now(),
  primary key (stanza, user_id)
);
create index if not exists stanza_membri_utente on public.stanza_membri (user_id);

create table if not exists public.stanza_inviti (
  stanza uuid not null references public.stanze(id) on delete cascade,
  a uuid not null references auth.users(id) on delete cascade,
  creato timestamptz not null default now(),
  primary key (stanza, a)
);
create index if not exists stanza_inviti_a on public.stanza_inviti (a);

create table if not exists public.stanza_richieste (
  stanza uuid not null references public.stanze(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stato text not null default 'attesa' check (stato in ('attesa', 'rifiutata')),
  creata timestamptz not null default now(),
  primary key (stanza, user_id)
);
-- avvisato: quando è partita la notifica push (funzione avvisa-amici), per non mandarla due volte
alter table public.stanza_inviti add column if not exists avvisato timestamptz;
alter table public.stanza_richieste add column if not exists avvisato timestamptz;
create index if not exists stanza_richieste_utente on public.stanza_richieste (user_id);

alter table public.stanze enable row level security;
alter table public.stanza_membri enable row level security;
alter table public.stanza_inviti enable row level security;
alter table public.stanza_richieste enable row level security;
-- nessuna regola: dal client non si legge e non si scrive nulla direttamente, solo con le funzioni

-- ---------- aiutanti (schema privato, non esposto) ----------
create or replace function privato.ms(t timestamptz) returns bigint language sql immutable set search_path = ''
as $$ select (extract(epoch from t) * 1000)::bigint $$;

create or replace function privato.amici_di(u uuid) returns setof uuid language sql stable security definer set search_path = ''
as $$ select case when da = u then a else da end from public.amicizie where stato = 'accettata' and u in (da, a) $$;

create or replace function privato.stanza_avvisa(p uuid) returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(jsonb_build_object('v', (select versione from public.stanze where id = p)), 'cambio', 'stanza:' || p::text, true);
end $$;

create or replace function privato.utente_avvisa(u uuid, evento text, dati jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = ''
as $$ begin perform realtime.send(dati, evento, 'utente:' || u::text, true); end $$;

-- gli amici dell'host rileggono l'elenco delle stanze (nata, chiusa, accesso o fase cambiati)
create or replace function privato.stanza_avvisa_amici(p uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare h uuid; f uuid;
begin
  select host into h from public.stanze where id = p;
  if h is null then return; end if;
  for f in select privato.amici_di(h) loop perform privato.utente_avvisa(f, 'stanze'); end loop;
end $$;

-- stanze dimenticate: in attesa da 30 minuti senza nessuno con l'app aperta, o aperte da più di 12 ore
create or replace function privato.pulisci_stanze() returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.stanze s set chiusa = now()
  where chiusa is null and (creata < now() - interval '12 hours'
    or (fase = 'attesa' and aggiornata < now() - interval '30 minutes'
        and not exists (select 1 from public.stanza_membri m where m.stanza = s.id and m.segno > now() - interval '30 minutes')));
  delete from public.stanze where chiusa < now() - interval '1 day';
end $$;

-- io rispetto a una stanza: 'host' | 'membro' | 'invitato' | 'richiesta' | 'rifiutata' | 'ospite' (amico dell'host) | null
create or replace function privato.io_in_stanza(p uuid, u uuid) returns text language sql stable security definer set search_path = ''
as $$
  select case
    when s.host = u then 'host'
    when exists (select 1 from public.stanza_membri m where m.stanza = p and m.user_id = u) then 'membro'
    when exists (select 1 from public.stanza_inviti i where i.stanza = p and i.a = u) then 'invitato'
    when exists (select 1 from public.stanza_richieste r where r.stanza = p and r.user_id = u and r.stato = 'attesa') then 'richiesta'
    when exists (select 1 from public.stanza_richieste r where r.stanza = p and r.user_id = u and r.stato = 'rifiutata') then 'rifiutata'
    when u in (select privato.amici_di(s.host)) then 'ospite'
  end
  from public.stanze s where s.id = p and s.chiusa is null
$$;

-- chi può ascoltare il canale di una stanza: chiunque abbia un ruolo (anche solo amico dell'host)
create or replace function privato.vedo_stanza(topic text) returns boolean language plpgsql stable security definer set search_path = ''
as $$
begin
  if topic !~ '^stanza:[0-9a-f-]{36}$' then return false; end if;
  return privato.io_in_stanza(substr(topic, 8)::uuid, auth.uid()) is not null;
end $$;

-- esco da una stanza: se ero l'host passa a chi è entrato prima, altrimenti la stanza si chiude
create or replace function privato.esci(p uuid, u uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare h uuid; nuovo uuid;
begin
  select host into h from public.stanze where id = p and chiusa is null;
  if h is null then return; end if;
  delete from public.stanza_membri where stanza = p and user_id = u;
  delete from public.stanza_richieste where stanza = p and user_id = u;
  if h = u then
    select user_id into nuovo from public.stanza_membri where stanza = p order by entrato limit 1;
    if nuovo is null then
      update public.stanze set chiusa = now(), aggiornata = now(), versione = versione + 1 where id = p;
    else
      update public.stanze set host = nuovo, aggiornata = now(), versione = versione + 1 where id = p;
      delete from public.stanza_inviti where stanza = p and a = nuovo;
    end if;
    perform privato.stanza_avvisa_amici(p);
  else
    update public.stanze set aggiornata = now(), versione = versione + 1 where id = p;
  end if;
  perform privato.stanza_avvisa(p);
end $$;

create or replace function privato.entra(p uuid, u uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare altra uuid;
begin
  for altra in select stanza from public.stanza_membri where user_id = u and stanza <> p loop perform privato.esci(altra, u); end loop;
  insert into public.stanza_membri (stanza, user_id) values (p, u) on conflict do nothing;
  delete from public.stanza_inviti where stanza = p and a = u;
  delete from public.stanza_richieste where stanza = p and user_id = u;
  update public.stanze set aggiornata = now(), versione = versione + 1 where id = p;
end $$;

-- ---------- funzioni per l'app ----------

-- Apro (o riprendo) la mia stanza e invito gli amici scelti. Ritorna l'id della stanza.
create or replace function public.crea_stanza(p_accesso text default 'inviti', p_invitati uuid[] default '{}') returns uuid
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); p uuid; f uuid;
begin
  if io is null then raise exception 'non autenticato'; end if;
  if not exists (select 1 from public.giocatori where user_id = io) then raise exception 'senza profilo di gioco'; end if;
  perform privato.pulisci_stanze();
  select id into p from public.stanze where host = io and chiusa is null order by creata desc limit 1;
  if p is null then
    if (select count(*) from public.stanze where host = io and creata > now() - interval '1 hour') >= 20 then raise exception 'troppe stanze, riprova più tardi'; end if;
    insert into public.stanze (host, accesso) values (io, case when p_accesso = 'libero' then 'libero' else 'inviti' end) returning id into p;
    perform privato.entra(p, io);
    perform privato.stanza_avvisa_amici(p);
  end if;
  foreach f in array coalesce(p_invitati, '{}') loop perform public.invita_stanza(p, f); end loop;
  return p;
end $$;

-- 'invitato' | 'gia_dentro' | 'non_amico' | 'non_host' | 'chiusa' | 'troppi'
create or replace function public.invita_stanza(p_stanza uuid, p_amico uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); h uuid;
begin
  select host into h from public.stanze where id = p_stanza and chiusa is null;
  if h is null then return 'chiusa'; end if;
  if h <> io then return 'non_host'; end if;
  if p_amico not in (select privato.amici_di(io)) then return 'non_amico'; end if;
  if exists (select 1 from public.stanza_membri where stanza = p_stanza and user_id = p_amico) then return 'gia_dentro'; end if;
  if (select count(*) from public.stanza_inviti where stanza = p_stanza) >= 30 then return 'troppi'; end if;
  insert into public.stanza_inviti (stanza, a) values (p_stanza, p_amico) on conflict (stanza, a) do update set creato = now();
  delete from public.stanza_richieste where stanza = p_stanza and user_id = p_amico;
  perform privato.utente_avvisa(p_amico, 'invito', jsonb_build_object('stanza', p_stanza));
  perform privato.utente_avvisa(p_amico, 'stanze');
  perform privato.stanza_avvisa(p_stanza);
  return 'invitato';
end $$;

-- Entro: 'entrato' | 'richiesta' (stanza solo su invito: l'host decide) | 'rifiutata' | 'piena' | 'non_trovata'
create or replace function public.entra_stanza(p_stanza uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); ruolo text; acc text; h uuid;
begin
  if io is null then raise exception 'non autenticato'; end if;
  ruolo := privato.io_in_stanza(p_stanza, io);
  if ruolo is null then return 'non_trovata'; end if;
  if ruolo in ('host', 'membro') then return 'entrato'; end if;
  if ruolo = 'rifiutata' then return 'rifiutata'; end if;
  if (select count(*) from public.stanza_membri where stanza = p_stanza) >= 8 then return 'piena'; end if;
  select accesso, host into acc, h from public.stanze where id = p_stanza;
  if ruolo = 'invitato' or acc = 'libero' then
    perform privato.entra(p_stanza, io);
    perform privato.stanza_avvisa(p_stanza);
    return 'entrato';
  end if;
  if ruolo = 'richiesta' then return 'richiesta'; end if;
  insert into public.stanza_richieste (stanza, user_id) values (p_stanza, io) on conflict do nothing;
  update public.stanze set aggiornata = now(), versione = versione + 1 where id = p_stanza;
  perform privato.stanza_avvisa(p_stanza);
  return 'richiesta';
end $$;

create or replace function public.esci_stanza(p_stanza uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'non autenticato'; end if;
  perform privato.esci(p_stanza, auth.uid());
  delete from public.stanza_inviti where stanza = p_stanza and a = auth.uid(); -- "No, grazie" a un invito
end $$;

-- L'host accoglie o no chi ha chiesto di entrare: 'entrato' | 'rifiutata' | 'piena' | 'non_host' | 'nessuna'
create or replace function public.rispondi_richiesta(p_stanza uuid, p_utente uuid, p_accetta boolean) returns text
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid();
begin
  if not exists (select 1 from public.stanze where id = p_stanza and host = io and chiusa is null) then return 'non_host'; end if;
  if not exists (select 1 from public.stanza_richieste where stanza = p_stanza and user_id = p_utente and stato = 'attesa') then return 'nessuna'; end if;
  if not p_accetta then
    update public.stanza_richieste set stato = 'rifiutata' where stanza = p_stanza and user_id = p_utente;
    update public.stanze set aggiornata = now(), versione = versione + 1 where id = p_stanza;
    perform privato.stanza_avvisa(p_stanza);
    perform privato.utente_avvisa(p_utente, 'stanze');
    return 'rifiutata';
  end if;
  if (select count(*) from public.stanza_membri where stanza = p_stanza) >= 8 then return 'piena'; end if;
  perform privato.entra(p_stanza, p_utente);
  perform privato.stanza_avvisa(p_stanza);
  perform privato.utente_avvisa(p_utente, 'accolto', jsonb_build_object('stanza', p_stanza));
  return 'entrato';
end $$;

-- Libero / solo su invito. Passando a libero chi aveva chiesto entra subito (fino al limite).
create or replace function public.imposta_accesso(p_stanza uuid, p_accesso text) returns void
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); r record;
begin
  if p_accesso not in ('libero', 'inviti') then raise exception 'accesso non valido'; end if;
  update public.stanze set accesso = p_accesso, aggiornata = now(), versione = versione + 1 where id = p_stanza and host = io and chiusa is null;
  if not found then return; end if;
  if p_accesso = 'libero' then
    for r in select user_id from public.stanza_richieste where stanza = p_stanza and stato = 'attesa' order by creata loop
      exit when (select count(*) from public.stanza_membri where stanza = p_stanza) >= 8;
      perform privato.entra(p_stanza, r.user_id);
      perform privato.utente_avvisa(r.user_id, 'accolto', jsonb_build_object('stanza', p_stanza));
    end loop;
  end if;
  perform privato.stanza_avvisa(p_stanza);
  perform privato.stanza_avvisa_amici(p_stanza);
end $$;

-- Focus della stanza, solo l'host: 'avvia' | 'pausa' | 'riprendi' | 'termina'. Ritorna la versione (null se non ha senso).
create or replace function public.comanda_stanza(p_stanza uuid, p_azione text) returns int
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); s public.stanze; t bigint := privato.ms(now()); seg jsonb; v int;
begin
  select * into s from public.stanze where id = p_stanza and host = io and chiusa is null for update;
  if s.id is null then return null; end if;
  seg := s.segmenti;
  if p_azione = 'avvia' and s.fase = 'attesa' then
    update public.stanze set fase = 'studio', turno = turno + 1, segmenti = jsonb_build_array(jsonb_build_object('tipo', 'studio', 'da', t, 'a', null))
      where id = p_stanza;
  elsif p_azione = 'pausa' and s.fase = 'studio' then
    seg := jsonb_set(seg, array[(jsonb_array_length(seg) - 1)::text, 'a'], to_jsonb(t));
    update public.stanze set fase = 'pausa', segmenti = seg || jsonb_build_array(jsonb_build_object('tipo', 'pausa', 'da', t, 'a', null)) where id = p_stanza;
  elsif p_azione = 'riprendi' and s.fase = 'pausa' then
    seg := jsonb_set(seg, array[(jsonb_array_length(seg) - 1)::text, 'a'], to_jsonb(t));
    update public.stanze set fase = 'studio', segmenti = seg || jsonb_build_array(jsonb_build_object('tipo', 'studio', 'da', t, 'a', null)) where id = p_stanza;
  elsif p_azione = 'termina' and s.fase in ('studio', 'pausa') then
    seg := jsonb_set(seg, array[(jsonb_array_length(seg) - 1)::text, 'a'], to_jsonb(t));
    update public.stanze set fase = 'attesa', segmenti = seg where id = p_stanza;
  else
    return null;
  end if;
  update public.stanze set aggiornata = now(), versione = versione + 1 where id = p_stanza returning versione into v;
  update public.stanza_membri set segno = now() where stanza = p_stanza and user_id = io;
  perform privato.stanza_avvisa(p_stanza);
  if p_azione in ('avvia', 'termina') then perform privato.stanza_avvisa_amici(p_stanza); end if;
  return v;
end $$;

-- Segno di vita di chi è nella stanza con l'app aperta (ogni 30 s): niente avviso, gli altri lo vedono rileggendo.
create or replace function public.segno_stanza(p_stanza uuid) returns void
language sql security definer set search_path = ''
as $$ update public.stanza_membri set segno = now() where stanza = p_stanza and user_id = auth.uid() $$;

-- Lo stato completo di una stanza per chi ha un ruolo. Chi è dentro vede gli ospedali di tutti; un amico dell'host
-- che guarda da fuori vede solo i nomi. Richieste e inviti in sospeso li vede solo l'host.
create or replace function public.stato_stanza(p_stanza uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); ruolo text; s public.stanze; dentro boolean;
begin
  ruolo := privato.io_in_stanza(p_stanza, io);
  if ruolo is null then return null; end if;
  select * into s from public.stanze where id = p_stanza;
  dentro := ruolo in ('host', 'membro');
  return jsonb_build_object(
    'id', s.id, 'host', s.host, 'accesso', s.accesso, 'fase', s.fase, 'segmenti', s.segmenti, 'turno', s.turno,
    'versione', s.versione, 'io', ruolo, 'adesso', privato.ms(clock_timestamp()),
    'membri', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'nome_utente', g.nome_utente, 'host', m.user_id = s.host,
        'entrato', privato.ms(m.entrato), 'segno', privato.ms(m.segno),
        'nome_ospedale', case when dentro then g.nome_ospedale end, 'facciata', case when dentro then g.facciata end,
        'stadio', case when dentro then g.stadio end, 'reparti', case when dentro then to_jsonb(g.reparti) end,
        'livello', case when dentro then g.livello end) order by m.entrato)
      from public.stanza_membri m join public.giocatori g on g.user_id = m.user_id where m.stanza = p_stanza), '[]'::jsonb),
    'richieste', case when ruolo = 'host' then coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'nome_utente', g.nome_utente) order by r.creata)
      from public.stanza_richieste r join public.giocatori g on g.user_id = r.user_id where r.stanza = p_stanza and r.stato = 'attesa'), '[]'::jsonb) else '[]'::jsonb end,
    'invitati', case when ruolo = 'host' then coalesce((select jsonb_agg(i.a) from public.stanza_inviti i where i.stanza = p_stanza), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- Le stanze che mi riguardano: la mia, quelle in cui sono invitato o ho chiesto di entrare, quelle degli amici.
create or replace function public.stanze_per_me() returns table (id uuid, host uuid, nome_host text, accesso text, fase text, membri int, mio text, creata timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  perform privato.pulisci_stanze();
  return query
    select s.id, s.host, g.nome_utente, s.accesso, s.fase,
      (select count(*)::int from public.stanza_membri m where m.stanza = s.id),
      case r.ruolo when 'host' then 'membro' when 'ospite' then case when s.accesso = 'libero' then 'aperta' else 'su_richiesta' end else r.ruolo end,
      s.creata
    from public.stanze s
    join public.giocatori g on g.user_id = s.host
    cross join lateral (select privato.io_in_stanza(s.id, auth.uid()) as ruolo) r
    where s.chiusa is null and r.ruolo is not null and not privato.mm_in_revisione(s.host)
    order by (r.ruolo in ('host', 'membro')) desc, (r.ruolo = 'invitato') desc, s.creata desc
    limit 20;
end $$;

-- Funzioni: solo per chi ha fatto l'accesso
revoke all on function public.crea_stanza(text, uuid[]), public.invita_stanza(uuid, uuid), public.entra_stanza(uuid),
  public.esci_stanza(uuid), public.rispondi_richiesta(uuid, uuid, boolean), public.imposta_accesso(uuid, text),
  public.comanda_stanza(uuid, text), public.segno_stanza(uuid), public.stato_stanza(uuid), public.stanze_per_me() from public, anon;
grant execute on function public.crea_stanza(text, uuid[]), public.invita_stanza(uuid, uuid), public.entra_stanza(uuid),
  public.esci_stanza(uuid), public.rispondi_richiesta(uuid, uuid, boolean), public.imposta_accesso(uuid, text),
  public.comanda_stanza(uuid, text), public.segno_stanza(uuid), public.stato_stanza(uuid), public.stanze_per_me() to authenticated;
-- aiutanti privati: nessuno li chiama da fuori (privato.mm_amici resta com'è: la usano le regole RLS)
revoke all on function privato.ms(timestamptz), privato.amici_di(uuid), privato.stanza_avvisa(uuid),
  privato.utente_avvisa(uuid, text, jsonb), privato.stanza_avvisa_amici(uuid), privato.pulisci_stanze(),
  privato.io_in_stanza(uuid, uuid), privato.vedo_stanza(text), privato.esci(uuid, uuid), privato.entra(uuid, uuid)
  from public, anon, authenticated;
-- vedo_stanza la usa la regola su realtime.messages, che gira con i permessi di chi ascolta
grant execute on function privato.vedo_stanza(text) to authenticated;

-- Tempo reale: ognuno ascolta il suo canale e quelli delle stanze in cui ha un ruolo. Dal client non si manda nulla
-- (nessuna regola di inserimento: gli avvisi li manda solo il database).
drop policy if exists "stanze: avvisi per me" on realtime.messages;
create policy "stanze: avvisi per me" on realtime.messages for select to authenticated using (
  realtime.topic() = 'utente:' || (select auth.uid())::text
  or (realtime.topic() like 'stanza:%' and privato.vedo_stanza(realtime.topic()))
);

-- ---------- Migrazione 'stanze_proposte_pausa' (30/11/2026) ----------
-- Chi segue la stanza propone una pausa all'host; l'host la mette per tutti ("Metti in pausa") o la lascia cadere
-- ("Non ora"). Ogni comando dell'host azzera le proposte; l'app le mostra per 5 minuti (src/core/stanza.js).
-- Testo applicato: tabella stanza_proposte (stanza, user_id, creata, avvisato; RLS senza regole), proponi_pausa(p_stanza)
-- ('proposta' | 'gia_proposta' entro 2 minuti | 'sei_host' | 'non_membro' | 'non_si_studia'), lascia_proposta(p_stanza,
-- p_utente) solo l'host; comanda_stanza con "delete from public.stanza_proposte where stanza = p_stanza" prima di
-- aumentare la versione; esci_stanza toglie anche le mie proposte; stato_stanza restituisce 'proposte'
-- [{ user_id, nome_utente, creata (ms) }] a chi è dentro. Provato con tre utenti in una transazione annullata.

-- ---------- Migrazione "stanze_inviti_e_chiusura" (28/12/2026): supabase/stanze-inviti.sql ----------
