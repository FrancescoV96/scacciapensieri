-- Scacciapensieri: prenotazione posti
-- Incolla TUTTO in Supabase > SQL Editor e premi Run.
-- Prima cambia l'email qui sotto con quella che userai per entrare in Gestione.

create table if not exists teatro_admin (email text primary key);
insert into teatro_admin values (lower('CAMBIA-QUESTA-EMAIL@esempio.it')) on conflict do nothing;

create table if not exists teatro_richieste (
  id uuid primary key default gen_random_uuid(),
  codice text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  nome text not null,
  posti text[] not null,
  stato text not null default 'attesa' check (stato in ('attesa', 'confermata', 'rifiutata')),
  creata timestamptz not null default now()
);

-- La chiave primaria su "posto" impedisce due prenotazioni sullo stesso posto.
create table if not exists teatro_posti (
  posto text primary key,
  richiesta uuid not null references teatro_richieste(id) on delete cascade
);

-- Data dello spettacolo: si imposta dall'Area compagnia.
create table if not exists teatro_spettacolo (
  unica boolean primary key default true check (unica),
  giorno date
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

-- Pubblica: si prenota solo con una data impostata e non passata.
create or replace function teatro_aperte() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select giorno >= (now() at time zone 'Europe/Rome')::date from teatro_spettacolo), false);
$$;

-- Pubblica: crea la richiesta e blocca i posti, tutti o nessuno.
create or replace function teatro_prenota(p_nome text, p_posti text[]) returns text
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_codice text; v_posti text[];
begin
  if not teatro_aperte() then raise exception 'NON_APERTE'; end if;
  select array_agg(distinct x) into v_posti from unnest(p_posti) x;
  if length(trim(coalesce(p_nome, ''))) not between 2 and 80 then raise exception 'NOME_NON_VALIDO'; end if;
  if coalesce(cardinality(v_posti), 0) not between 1 and 10 then raise exception 'NUMERO_POSTI'; end if;
  if exists (select 1 from unnest(v_posti) x
             where x is null or x !~ '^([A-J]([1-9]|1[0-5])|[K-Q]([1-9]|1[0-2]))$') then
    raise exception 'POSTO_NON_VALIDO';
  end if;
  insert into teatro_richieste (nome, posti) values (trim(p_nome), v_posti) returning id, codice into v_id, v_codice;
  insert into teatro_posti (posto, richiesta) select x, v_id from unnest(v_posti) x order by x;
  return v_codice;
exception when unique_violation then
  raise exception 'POSTI_OCCUPATI';
end $$;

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

create or replace function teatro_leggi_giorno() returns date
language plpgsql stable security definer set search_path = public as $$
begin
  perform teatro_controlla_admin();
  return (select giorno from teatro_spettacolo);
end $$;

create or replace function teatro_imposta_giorno(p_giorno date) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform teatro_controlla_admin();
  if p_giorno is null then raise exception 'DATA_NON_VALIDA'; end if;
  update teatro_spettacolo set giorno = p_giorno where unica;
end $$;

create or replace function teatro_svuota() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform teatro_controlla_admin();
  delete from teatro_richieste where true;
  update teatro_spettacolo set giorno = null where unica;
end $$;

-- Privacy: trascorsi 30 giorni dallo spettacolo cancella richieste, nomi e posti.
create or replace function teatro_pulizia() returns void
language sql security definer set search_path = public as $$
  delete from teatro_richieste
  where (select giorno from teatro_spettacolo) + 30 < (now() at time zone 'Europe/Rome')::date;
$$;

revoke execute on function teatro_controlla_admin(), teatro_mappa(), teatro_prenota(text, text[]),
  teatro_lista(), teatro_decidi(uuid, text), teatro_svuota(),
  teatro_aperte(), teatro_leggi_giorno(), teatro_imposta_giorno(date), teatro_pulizia() from public, anon, authenticated;
grant execute on function teatro_aperte(), teatro_mappa(), teatro_prenota(text, text[]) to anon, authenticated;
grant execute on function teatro_lista(), teatro_decidi(uuid, text), teatro_svuota(),
  teatro_leggi_giorno(), teatro_imposta_giorno(date) to authenticated;

-- Esegue la pulizia ogni notte.
create extension if not exists pg_cron;
select cron.schedule('teatro-pulizia', '15 3 * * *', 'select public.teatro_pulizia()');
