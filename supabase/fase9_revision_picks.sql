-- Fase 9: los picks pasan por revisión del admin antes de publicarse.
-- Corre TODO este archivo una vez en el SQL Editor de Supabase.

-- 0) Función segura para saber si quien consulta es admin
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and rol = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

-- 1) Columnas nuevas. Los picks que ya existen quedan como aprobados;
--    los nuevos nacen "en revisión".
alter table public.tickets
  add column if not exists review_status text not null default 'approved',
  add column if not exists review_note text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id);

alter table public.tickets drop constraint if exists tickets_review_status_check;
alter table public.tickets add constraint tickets_review_status_check
  check (review_status in ('pending_review','approved','rejected'));

alter table public.tickets alter column review_status set default 'pending_review';

-- 2) Al insertar: siempre en revisión y con captura obligatoria de nuestro bucket
create or replace function public.enforce_review_on_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.review_status := 'pending_review';
  new.review_note := null;
  new.reviewed_at := null;
  new.reviewed_by := null;
  if new.image_url is null
     or new.image_url not like '%/storage/v1/object/public/ticket-screenshots/%' then
    raise exception 'La captura del boleto es obligatoria.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_review_on_insert on public.tickets;
create trigger trg_enforce_review_on_insert
  before insert on public.tickets
  for each row execute function public.enforce_review_on_insert();

-- 3) Al actualizar: solo un admin (o el servidor) cambia la revisión,
--    no se aprueba un pick cuyo partido ya empezó, y no se resuelve uno sin aprobar.
create or replace function public.guard_review_on_update()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.review_status is distinct from old.review_status
     or new.review_note is distinct from old.review_note
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at then
    if not (public.is_admin() or auth.role() = 'service_role') then
      raise exception 'Solo un administrador puede revisar picks.';
    end if;
    if new.review_status = 'approved' and old.review_status <> 'approved'
       and new.match_kickoff is not null and now() >= new.match_kickoff then
      raise exception 'Este pick expiró: el partido ya empezó.';
    end if;
  end if;
  if new.status in ('WIN','LOSS') and new.review_status <> 'approved' then
    raise exception 'Solo se resuelven picks aprobados.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_review_on_update on public.tickets;
create trigger trg_guard_review_on_update
  before update on public.tickets
  for each row execute function public.guard_review_on_update();

-- 4) Lectura: todos ven solo lo aprobado; el autor ve lo suyo; el admin ve todo.
--    (Se reemplazan las políticas de SELECT de tickets; las de insertar/actualizar no se tocan.)
do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname='public' and tablename='tickets' and cmd='SELECT' loop
    execute format('drop policy %I on public.tickets', p.policyname);
  end loop;
end $$;

create policy "tickets: ver aprobados, propios o admin"
  on public.tickets for select
  using (
    review_status = 'approved'
    or user_id = auth.uid()
    or public.is_admin()
  );
