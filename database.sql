-- Scacciapensieri: prenotazione posti
-- Incolla TUTTO in Supabase > SQL Editor e premi Run.
-- Prima cambia l'email qui sotto con quella che userai per entrare nella pagina di chi approva.

create table if not exists teatro_admin (email text primary key);
insert into teatro_admin values (lower('CAMBIA-QUESTA-EMAIL@esempio.it')) on conflict do nothing;

create table if not exists teatro_richieste (
  id uuid primary key default gen_random_uuid(),
  codice text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  nome text not null,
  telefono text not null,
  posti text[] not null,
  stato text not null default 'attesa' check (stato in ('attesa', 'confermata', 'rifiutata')),
  creata timestamptz not null default now()
);

-- La chiave primaria su "posto" impedisce due prenotazioni sullo stesso posto.
create table if not exists teatro_posti (
  posto text primary key,
  richiesta uuid not null references teatro_richieste(id) on delete cascade
);

-- Dati dello spettacolo: si salvano dalla pagina di chi approva.
create table if not exists teatro_spettacolo (
  unica boolean primary key default true check (unica),
  titolo text, giorno date, ora text, teatro text, indirizzo text, prezzo numeric(6,2),
  whatsapp text, titolare text, email_privacy text
);
insert into teatro_spettacolo default values on conflict do nothing;

-- Nessuno legge o scrive le tabelle direttamente: si passa solo dalle funzioni.
alter table teatro_admin enable row level security;
alter table teatro_richieste enable row level security;
alter table teatro_posti enable row level security;
alter table teatro_spettacolo enable row level security;
revoke all on teatro_spettacolo, teatro_admin, teatro_richieste, teatro_posti from anon, authenticated;

create or replace function teatro_controlla_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from teatro_admin where email = lower(coalesce(auth.jwt() ->> 'email', ''))) then
    raise exception 'NON_AUTORIZZATO';
  end if;
end $$;

-- Pubblica: solo posti e stato, mai i nomi.
create or replace function teatro_mappa() returns table (posto text, stato text)
language sql stable security definer set search_path = public as $$
  select p.posto, r.stato from teatro_posti p join teatro_richieste r on r.id = p.richiesta;
$$;

-- Si prenota solo con i dati salvati e fino al giorno dello spettacolo.
create or replace function teatro_aperte() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select giorno >= (now() at time zone 'Europe/Rome')::date from teatro_spettacolo), false);
$$;

-- Pubblica: dati mostrati sul sito.
create or replace function teatro_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('titolo', titolo, 'giorno', giorno, 'ora', ora, 'teatro', teatro, 'indirizzo', indirizzo,
    'prezzo', prezzo, 'whatsapp', whatsapp, 'titolare', titolare, 'emailPrivacy', email_privacy, 'aperte', teatro_aperte())
  from teatro_spettacolo;
$$;

-- Pubblica: crea la richiesta e blocca i posti, tutti o nessuno.
create or replace function teatro_prenota(p_nome text, p_telefono text, p_posti text[]) returns text
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_codice text; v_posti text[];
begin
  if not teatro_aperte() then raise exception 'NON_APERTE'; end if;
  select array_agg(distinct x) into v_posti from unnest(p_posti) x;
  if length(trim(coalesce(p_nome, ''))) not between 2 and 80 then raise exception 'NOME_NON_VALIDO'; end if;
  if coalesce(p_telefono, '') !~ '^[0-9]{10,15}$' then raise exception 'TELEFONO_NON_VALIDO'; end if;
  if coalesce(cardinality(v_posti), 0) not between 1 and 10 then raise exception 'NUMERO_POSTI'; end if;
  if exists (select 1 from unnest(v_posti) x
             where x is null or x !~ '^([A-J]([1-9]|1[0-5])|[K-Q]([1-9]|1[0-2]))$') then
    raise exception 'POSTO_NON_VALIDO';
  end if;
  insert into teatro_richieste (nome, telefono, posti) values (trim(p_nome), p_telefono, v_posti) returning id, codice into v_id, v_codice;
  insert into teatro_posti (posto, richiesta) select x, v_id from unnest(v_posti) x order by x;
  return v_codice;
exception when unique_violation then
  raise exception 'POSTI_OCCUPATI';
end $$;

-- Pubblica: stato della propria richiesta, solo con codice e telefono giusti.
create or replace function teatro_stato(p_codice text, p_telefono text) returns text
language sql stable security definer set search_path = public as $$
  select stato from teatro_richieste where codice = p_codice and telefono = p_telefono;
$$;

-- Riservate alla compagnia.
create or replace function teatro_lista() returns setof teatro_richieste
language plpgsql stable security definer set search_path = public as $$
begin
  perform teatro_controlla_admin();
  return query select * from teatro_richieste order by creata desc;
end $$;

create or replace function teatro_decidi(p_id uuid, p_stato text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform teatro_controlla_admin();
  if p_stato not in ('confermata', 'rifiutata') then raise exception 'STATO_NON_VALIDO'; end if;
  update teatro_richieste set stato = p_stato where id = p_id and stato <> 'rifiutata';
  if p_stato = 'rifiutata' then delete from teatro_posti where richiesta = p_id; end if;
end $$;

create or replace function teatro_salva(p_dati jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  perform teatro_controlla_admin();
  foreach k in array array['titolo', 'giorno', 'ora', 'teatro', 'whatsapp', 'titolare', 'emailPrivacy'] loop
    if trim(coalesce(p_dati ->> k, '')) = '' then raise exception 'DATI_NON_VALIDI'; end if;
  end loop;
  if p_dati ->> 'whatsapp' !~ '^[0-9]{10,15}$' then raise exception 'DATI_NON_VALIDI'; end if;
  update teatro_spettacolo set titolo = p_dati ->> 'titolo', giorno = (p_dati ->> 'giorno')::date, ora = p_dati ->> 'ora',
    teatro = p_dati ->> 'teatro', indirizzo = p_dati ->> 'indirizzo', prezzo = nullif(p_dati ->> 'prezzo', '')::numeric,
    whatsapp = p_dati ->> 'whatsapp', titolare = p_dati ->> 'titolare', email_privacy = p_dati ->> 'emailPrivacy' where unica;
end $$;

create or replace function teatro_svuota() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform teatro_controlla_admin();
  delete from teatro_richieste where true;
  update teatro_spettacolo set titolo = null, giorno = null, ora = null where unica;
end $$;

-- Privacy: trascorsi 30 giorni dallo spettacolo cancella richieste, nomi e posti.
create or replace function teatro_pulizia() returns void
language sql security definer set search_path = public as $$
  delete from teatro_richieste
  where (select giorno from teatro_spettacolo) + 30 < (now() at time zone 'Europe/Rome')::date;
$$;

revoke execute on function teatro_controlla_admin(), teatro_aperte(), teatro_info(), teatro_mappa(), teatro_stato(text, text),
  teatro_prenota(text, text, text[]), teatro_lista(), teatro_decidi(uuid, text), teatro_salva(jsonb),
  teatro_svuota(), teatro_pulizia() from public, anon, authenticated;
grant execute on function teatro_info(), teatro_mappa(), teatro_stato(text, text), teatro_prenota(text, text, text[]) to anon, authenticated;
grant execute on function teatro_lista(), teatro_decidi(uuid, text), teatro_salva(jsonb), teatro_svuota() to authenticated;

-- Esegue la pulizia ogni notte.
create extension if not exists pg_cron;
select cron.schedule('teatro-pulizia', '15 3 * * *', 'select public.teatro_pulizia()');
