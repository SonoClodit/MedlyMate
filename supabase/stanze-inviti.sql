-- Migrazione 'stanze_inviti_e_chiusura' (28/12/2026), dopo supabase/stanze.sql.
-- 1) Invita chiunque sia nella stanza (i propri amici), non solo l'host, anche a sessione in corso; l'invito dice chi l'ha mandato.
-- 2) L'host può chiudere la stanza per tutti (chiudi_stanza): ognuno continua la sua sessione da solo.
-- 3) Se l'host esce la guida passa a chi ha l'app aperta, poi a chi studia ancora, poi a chi è entrato prima
--    (stessa regola di prossimaGuida in src/core/stanza.js).
-- 4) Una stanza con l'app chiusa per tutti da 3 ore si chiude da sola anche a sessione avviata.
-- Compatibile con la versione dell'app già pubblicata: solo aggiunte.

alter table public.stanza_inviti add column if not exists da uuid references auth.users(id) on delete set null;
create index if not exists stanza_inviti_da on public.stanza_inviti (da);

-- 'invitato' | 'gia_dentro' | 'non_amico' | 'non_dentro' | 'chiusa' | 'troppi' | 'piena'
create or replace function public.invita_stanza(p_stanza uuid, p_amico uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare io uuid := auth.uid(); ruolo text;
begin
  if io is null then raise exception 'non autenticato'; end if;
  if not exists (select 1 from public.stanze where id = p_stanza and chiusa is null) then return 'chiusa'; end if;
  ruolo := privato.io_in_stanza(p_stanza, io);
  if ruolo is null or ruolo not in ('host', 'membro') then return 'non_dentro'; end if;
  if p_amico not in (select privato.amici_di(io)) then return 'non_amico'; end if;
  if exists (select 1 from public.stanza_membri where stanza = p_stanza and user_id = p_amico) then return 'gia_dentro'; end if;
  if (select count(*) from public.stanza_membri where stanza = p_stanza) >= 8 then return 'piena'; end if;
  if (select count(*) from public.stanza_inviti where stanza = p_stanza and a <> p_amico) >= 30 then return 'troppi'; end if;
  insert into public.stanza_inviti (stanza, a, da) values (p_stanza, p_amico, io)
    on conflict (stanza, a) do update set creato = now(), da = excluded.da;
  delete from public.stanza_richieste where stanza = p_stanza and user_id = p_amico;
  perform privato.utente_avvisa(p_amico, 'invito', jsonb_build_object('stanza', p_stanza));
  perform privato.utente_avvisa(p_amico, 'stanze');
  perform privato.stanza_avvisa(p_stanza);
  return 'invitato';
end $$;

create or replace function public.chiudi_stanza(p_stanza uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'non autenticato'; end if;
  update public.stanze set chiusa = now(), aggiornata = now(), versione = versione + 1
    where id = p_stanza and host = auth.uid() and chiusa is null;
  if not found then return false; end if;
  perform privato.stanza_avvisa(p_stanza);
  perform privato.stanza_avvisa_amici(p_stanza);
  return true;
end $$;
revoke all on function public.chiudi_stanza(uuid) from public, anon;
grant execute on function public.chiudi_stanza(uuid) to authenticated;

create or replace function privato.esci(p uuid, u uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare h uuid; nuovo uuid;
begin
  select host into h from public.stanze where id = p and chiusa is null;
  if h is null then return; end if;
  delete from public.stanza_membri where stanza = p and user_id = u;
  delete from public.stanza_richieste where stanza = p and user_id = u;
  if h = u then
    select m.user_id into nuovo from public.stanza_membri m join public.stanze s on s.id = m.stanza where m.stanza = p
      order by (m.segno > now() - interval '90 seconds') desc, (s.fase <> 'attesa' and coalesce(m.finito_turno, 0) = s.turno), m.entrato limit 1;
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

create or replace function privato.pulisci_stanze() returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.stanze s set chiusa = now()
  where chiusa is null and (creata < now() - interval '12 hours'
    or (fase = 'attesa' and aggiornata < now() - interval '30 minutes'
        and not exists (select 1 from public.stanza_membri m where m.stanza = s.id and m.segno > now() - interval '30 minutes'))
    or (aggiornata < now() - interval '3 hours'
        and not exists (select 1 from public.stanza_membri m where m.stanza = s.id and m.segno > now() - interval '3 hours')));
  delete from public.stanze where chiusa < now() - interval '1 day';
end $$;

-- Come prima, ma gli inviti in sospeso li vede chiunque sia dentro (serve a non invitare due volte la stessa persona)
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
        'finito', s.fase <> 'attesa' and s.turno > 0 and m.finito_turno = s.turno,
        'nome_ospedale', case when dentro then g.nome_ospedale end, 'facciata', case when dentro then g.facciata end,
        'stadio', case when dentro then g.stadio end, 'reparti', case when dentro then to_jsonb(g.reparti) end,
        'livello', case when dentro then g.livello end) order by m.entrato)
      from public.stanza_membri m join public.giocatori g on g.user_id = m.user_id where m.stanza = p_stanza), '[]'::jsonb),
    'proposte', case when dentro then coalesce((select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'nome_utente', g.nome_utente, 'creata', privato.ms(p.creata)) order by p.creata)
      from public.stanza_proposte p join public.giocatori g on g.user_id = p.user_id
      join public.stanza_membri m on m.stanza = p.stanza and m.user_id = p.user_id where p.stanza = p_stanza), '[]'::jsonb) else '[]'::jsonb end,
    'richieste', case when ruolo = 'host' then coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'nome_utente', g.nome_utente) order by r.creata)
      from public.stanza_richieste r join public.giocatori g on g.user_id = r.user_id where r.stanza = p_stanza and r.stato = 'attesa'), '[]'::jsonb) else '[]'::jsonb end,
    'invitati', case when dentro then coalesce((select jsonb_agg(i.a) from public.stanza_inviti i where i.stanza = p_stanza), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- Due colonne in più: chi mi ha invitato e quando (per l'avviso senza tempo reale). Cambia il tipo di ritorno: si ricrea.
drop function if exists public.stanze_per_me();
create function public.stanze_per_me() returns table (id uuid, host uuid, nome_host text, accesso text, fase text, membri int, mio text,
  creata timestamptz, invitato_da text, invitato_il timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  perform privato.pulisci_stanze();
  return query
    select s.id, s.host, g.nome_utente, s.accesso, s.fase,
      (select count(*)::int from public.stanza_membri m where m.stanza = s.id),
      case r.ruolo when 'host' then 'membro' when 'ospite' then case when s.accesso = 'libero' then 'aperta' else 'su_richiesta' end else r.ruolo end,
      s.creata, (select c.nome_utente from public.giocatori c where c.user_id = coalesce(i.da, case when i.a is not null then s.host end)), i.creato
    from public.stanze s
    join public.giocatori g on g.user_id = s.host
    left join public.stanza_inviti i on i.stanza = s.id and i.a = auth.uid()
    cross join lateral (select privato.io_in_stanza(s.id, auth.uid()) as ruolo) r
    where s.chiusa is null and r.ruolo is not null and not privato.mm_in_revisione(s.host)
    order by (r.ruolo in ('host', 'membro')) desc, (r.ruolo = 'invitato') desc, s.creata desc
    limit 20;
end $$;
revoke all on function public.stanze_per_me() from public, anon;
grant execute on function public.stanze_per_me() to authenticated;
