-- Notifica di fine blocco di Focus (migrazione 'notifiche_focus_fine_blocco', applicata il 21/12/2026).
-- L'app programma una sola notifica per studente (tipo 'focus') con focus_avvisa, all'ora in cui finisce
-- l'obiettivo di studio, e la annulla con p_quando null in pausa, a fine sessione o in stanza.
-- programma_notifiche non cancella più le notifiche di Focus quando la sincronia del piano le rimanda.
alter table public.notifiche_programmate drop constraint notifiche_programmate_tipo_check;
alter table public.notifiche_programmate add constraint notifiche_programmate_tipo_check
  check (tipo = any (array['mattino'::text, 'ripasso'::text, 'esame'::text, 'esito'::text, 'novita'::text, 'focus'::text]));

create or replace function public.focus_avvisa(p_quando timestamptz, p_titolo text, p_testo text, p_url text)
 returns boolean language plpgsql security definer set search_path to '' as $function$
declare io uuid := auth.uid();
begin
  if io is null then raise exception 'non autenticato'; end if;
  delete from public.notifiche_programmate where user_id = io and tipo = 'focus' and inviata is null;
  if p_quando is null or p_quando <= now() or p_quando > now() + interval '12 hours' then return false; end if;
  insert into public.notifiche_programmate (user_id, chiave, tipo, quando, titolo, testo, url)
  values (io, 'focus|' || to_char(p_quando at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), 'focus', p_quando, left(p_titolo, 120), left(p_testo, 300), p_url);
  return true;
end $function$;

create or replace function public.focus_annulla()
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if auth.uid() is null then raise exception 'non autenticato'; end if;
  delete from public.notifiche_programmate where user_id = auth.uid() and tipo = 'focus' and inviata is null;
end $function$;

revoke all on function public.focus_avvisa(timestamptz, text, text, text) from public, anon;
revoke all on function public.focus_annulla() from public, anon;
grant execute on function public.focus_avvisa(timestamptz, text, text, text) to authenticated;
grant execute on function public.focus_annulla() to authenticated;
