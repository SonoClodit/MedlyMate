-- Schema di MedlyMate (schema public), esportato in sola lettura dal progetto Supabase rrvpprlqzjbsazarjtpz.
-- ATTENZIONE: non è un pg_dump. Contiene solo tabelle e colonne (tipi, NOT NULL, default).
-- Mancano: chiavi primarie e esterne, controlli (CHECK), indici, regole RLS e policy, funzioni, trigger,
-- e lo schema privato (privato.*). Per un database di prova completo servono anche quelli: vedi supabase/README.sql.
-- Non contiene dati né segreti.

CREATE TABLE public.admin_novita (user_id uuid NOT NULL);
CREATE TABLE public.amicizie (da uuid NOT NULL, a uuid NOT NULL, stato text NOT NULL DEFAULT 'attesa'::text, creata timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.appelli_condivisi (user_id uuid NOT NULL, corso text NOT NULL, anno smallint NOT NULL, esame text NOT NULL, data date NOT NULL);
CREATE TABLE public.avvisi_inviati (da uuid NOT NULL, a uuid NOT NULL, quando timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.blocchi_fatti (user_id uuid NOT NULL DEFAULT auth.uid(), esame_id uuid NOT NULL, data date NOT NULL, tipo text NOT NULL, minuti_fatti integer NOT NULL);
CREATE TABLE public.chiavi_push (id integer NOT NULL, pubblica text NOT NULL, privata text NOT NULL, creata timestamp with time zone NOT NULL DEFAULT now(), segreto_cron text);
CREATE TABLE public.esami (id uuid NOT NULL DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), nome text NOT NULL, cfu integer NOT NULL, tipo text NOT NULL, data date, fattore numeric NOT NULL DEFAULT 1, superato boolean NOT NULL DEFAULT false, richiede text[] NOT NULL DEFAULT '{}'::text[]);
CREATE TABLE public.esclusioni (user_id uuid NOT NULL DEFAULT auth.uid(), chiave text NOT NULL);
CREATE TABLE public.giocatori (user_id uuid NOT NULL DEFAULT auth.uid(), nome_utente text NOT NULL, nome_ospedale text NOT NULL, facciata text NOT NULL DEFAULT 'acciaio'::text, reparti text[] NOT NULL DEFAULT '{}'::text[], punti integer NOT NULL DEFAULT 0, livello integer NOT NULL DEFAULT 1, in_classifica boolean NOT NULL DEFAULT false, aggiornato timestamp with time zone NOT NULL DEFAULT now(), stadio text NOT NULL DEFAULT 'ambulatorio'::text, premi integer NOT NULL DEFAULT 0, punti_storici integer NOT NULL DEFAULT 0, punti_focus integer NOT NULL DEFAULT 0);
CREATE TABLE public.inviti (user_id uuid NOT NULL, codice text NOT NULL, usi integer NOT NULL DEFAULT 0, creato timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.lezioni_utente (user_id uuid NOT NULL DEFAULT auth.uid(), chiave text NOT NULL, dati jsonb NOT NULL);
CREATE TABLE public.lezioni_viste (user_id uuid NOT NULL DEFAULT auth.uid(), chiave text NOT NULL, dati jsonb NOT NULL);
CREATE TABLE public.notifiche_programmate (user_id uuid NOT NULL, chiave text NOT NULL, tipo text NOT NULL, quando timestamp with time zone NOT NULL, titolo text NOT NULL, testo text NOT NULL, url text NOT NULL, inviata timestamp with time zone);
CREATE TABLE public.novita (id uuid NOT NULL DEFAULT gen_random_uuid(), categoria text NOT NULL, etichetta text, titolo text NOT NULL, estratto text, testo text, push boolean NOT NULL DEFAULT true, push_inviato timestamp with time zone, creata timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.novita_lette (user_id uuid NOT NULL DEFAULT auth.uid(), novita_id uuid NOT NULL, quando timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.preferenze_notifiche (user_id uuid NOT NULL, spente text[] NOT NULL DEFAULT '{}'::text[], aggiornata timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.presenze (user_id uuid NOT NULL DEFAULT auth.uid(), stato text NOT NULL, inizio timestamp with time zone NOT NULL, aggiornato timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.profili (user_id uuid NOT NULL DEFAULT auth.uid(), corso text NOT NULL, anno integer NOT NULL, link_orari text, seguiti text[], ore_studio jsonb NOT NULL DEFAULT '{"0": 2, "1": 4, "2": 4, "3": 4, "4": 4, "5": 4, "6": 3}'::jsonb, creato timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.push_iscrizioni (endpoint text NOT NULL, user_id uuid NOT NULL DEFAULT auth.uid(), p256dh text NOT NULL, auth text NOT NULL, creata timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.registri_studio (id uuid NOT NULL DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), esame_id uuid, previste_min integer NOT NULL, effettive_min integer NOT NULL);
CREATE TABLE public.segnalazioni (da uuid NOT NULL DEFAULT auth.uid(), segnalato uuid NOT NULL, motivo text NOT NULL DEFAULT 'nome'::text, creata timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.stanza_inviti (stanza uuid NOT NULL, a uuid NOT NULL, creato timestamp with time zone NOT NULL DEFAULT now(), avvisato timestamp with time zone);
CREATE TABLE public.stanza_membri (stanza uuid NOT NULL, user_id uuid NOT NULL, entrato timestamp with time zone NOT NULL DEFAULT now(), segno timestamp with time zone NOT NULL DEFAULT now(), finito_turno integer NOT NULL DEFAULT 0);
CREATE TABLE public.stanza_proposte (stanza uuid NOT NULL, user_id uuid NOT NULL, creata timestamp with time zone NOT NULL DEFAULT now(), avvisato timestamp with time zone);
CREATE TABLE public.stanza_richieste (stanza uuid NOT NULL, user_id uuid NOT NULL, stato text NOT NULL DEFAULT 'attesa'::text, creata timestamp with time zone NOT NULL DEFAULT now(), avvisato timestamp with time zone);
CREATE TABLE public.stanze (id uuid NOT NULL DEFAULT gen_random_uuid(), host uuid NOT NULL, accesso text NOT NULL DEFAULT 'inviti'::text, fase text NOT NULL DEFAULT 'attesa'::text, segmenti jsonb NOT NULL DEFAULT '[]'::jsonb, turno integer NOT NULL DEFAULT 0, versione integer NOT NULL DEFAULT 0, creata timestamp with time zone NOT NULL DEFAULT now(), aggiornata timestamp with time zone NOT NULL DEFAULT now(), chiusa timestamp with time zone);
CREATE TABLE public.stato_utente (user_id uuid NOT NULL DEFAULT auth.uid(), dati jsonb NOT NULL DEFAULT '{}'::jsonb, aggiornato timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE public.tirocini (id uuid NOT NULL DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), reparto text NOT NULL, dal date NOT NULL, al date NOT NULL, giorni integer[] NOT NULL, esclusi date[] NOT NULL DEFAULT '{}'::date[], da_min integer NOT NULL, a_min integer NOT NULL);
