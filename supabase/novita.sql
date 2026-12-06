-- Canale "Novità & Avvisi" (6/12/2026): messaggi ufficiali dell'amministratore, letti da tutti gli utenti registrati.
-- Solo aggiunte: nessuna tabella esistente viene toccata. RLS su tutte.
--  novita        lettura per ogni utente autenticato; nessuna regola di scrittura: si pubblica solo con pubblica_novita()
--  novita_lette  ogni utente vede e scrive soltanto le proprie righe (letto / da leggere)
--  admin_novita  chi può pubblicare; ognuno vede solo la propria riga
-- Per nominare l'amministratore (una volta, da SQL editor o MCP):
--   insert into public.admin_novita (user_id) select id from auth.users where email = '<email>';

create table if not exists public.admin_novita (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admin_novita enable row level security;
drop policy if exists admin_novita_mia on public.admin_novita;
create policy admin_novita_mia on public.admin_novita for select to authenticated using (user_id = (select auth.uid()));

create table if not exists public.novita (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (categoria in ('novita', 'avviso')),
  etichetta text check (char_length(etichetta) <= 24),
  titolo text not null check (char_length(titolo) between 1 and 120),
  estratto text check (char_length(estratto) <= 280),
  testo text check (char_length(testo) <= 4000),
  push boolean not null default true,
  push_inviato timestamptz,
  creata timestamptz not null default now()
);
create index if not exists novita_creata on public.novita (creata desc);
alter table public.novita enable row level security;
drop policy if exists novita_lettura on public.novita;
create policy novita_lettura on public.novita for select to authenticated using (true);

create table if not exists public.novita_lette (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  novita_id uuid not null references public.novita (id) on delete cascade,
  quando timestamptz not null default now(),
  primary key (user_id, novita_id)
);
alter table public.novita_lette enable row level security;
drop policy if exists novita_lette_mie_select on public.novita_lette;
drop policy if exists novita_lette_mie_insert on public.novita_lette;
create policy novita_lette_mie_select on public.novita_lette for select to authenticated using (user_id = (select auth.uid()));
create policy novita_lette_mie_insert on public.novita_lette for insert to authenticated with check (user_id = (select auth.uid()));

create or replace function public.sono_admin_novita() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_novita where user_id = (select auth.uid()));
$$;

create or replace function public.pubblica_novita(p_categoria text, p_etichetta text, p_titolo text, p_estratto text, p_testo text, p_push boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare nuovo uuid;
begin
  if not public.sono_admin_novita() then raise exception 'non autorizzato' using errcode = '42501'; end if;
  insert into public.novita (categoria, etichetta, titolo, estratto, testo, push)
  values (p_categoria, nullif(btrim(p_etichetta), ''), btrim(p_titolo), nullif(btrim(p_estratto), ''), nullif(btrim(p_testo), ''), coalesce(p_push, true))
  returning id into nuovo;
  return nuovo;
end $$;

create or replace function public.segna_tutte_novita_lette() returns void
language sql security invoker set search_path = '' as $$
  insert into public.novita_lette (user_id, novita_id) select (select auth.uid()), n.id from public.novita n on conflict do nothing;
$$;

revoke all on function public.sono_admin_novita(), public.pubblica_novita(text, text, text, text, text, boolean), public.segna_tutte_novita_lette() from public, anon;
grant execute on function public.sono_admin_novita(), public.pubblica_novita(text, text, text, text, text, boolean), public.segna_tutte_novita_lette() to authenticated;
