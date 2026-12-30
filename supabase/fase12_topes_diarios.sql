-- =====================================================================
-- FASE 12: Topes diarios (anti-spam), aplicados en la base de datos
--   - Picks (tickets):  máximo 20 por usuario en 24 horas
--   - Comentarios:      máximo 100 por usuario en 24 horas
-- Cuenta ventana móvil de 24 h (incluye picks rechazados, para frenar abuso).
-- No aplica a admins ni a inserciones sin sesión (SQL Editor / service role).
-- Es seguro correrlo más de una vez.
-- Para cambiar los topes: edita los números v_max_* y vuelve a correr.
-- =====================================================================

-- Índices para que el conteo sea rápido
create index if not exists tickets_user_created_idx  on public.tickets  (user_id, created_at desc);
create index if not exists comments_user_created_idx on public.comments (user_id, created_at desc);

create or replace function public.enforce_daily_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_tickets  constant int := 20;
  v_max_comments constant int := 100;
  v_count int;
begin
  -- Sin sesión (SQL Editor, service role) o admin: sin tope.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_table_name = 'tickets' then
    select count(*) into v_count
    from public.tickets
    where user_id = new.user_id
      and created_at > now() - interval '24 hours';

    if v_count >= v_max_tickets then
      raise exception 'Llegaste al límite de % picks cada 24 horas. Inténtalo más tarde.', v_max_tickets
        using errcode = 'P0001';
    end if;

  elsif tg_table_name = 'comments' then
    select count(*) into v_count
    from public.comments
    where user_id = new.user_id
      and created_at > now() - interval '24 hours';

    if v_count >= v_max_comments then
      raise exception 'Llegaste al límite de % comentarios cada 24 horas. Inténtalo más tarde.', v_max_comments
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

-- Nadie debe poder llamarla directamente
revoke all on function public.enforce_daily_limits() from public, anon, authenticated;

drop trigger if exists trg_daily_limit_tickets on public.tickets;
create trigger trg_daily_limit_tickets
  before insert on public.tickets
  for each row execute function public.enforce_daily_limits();

drop trigger if exists trg_daily_limit_comments on public.comments;
create trigger trg_daily_limit_comments
  before insert on public.comments
  for each row execute function public.enforce_daily_limits();

-- ---------------------------------------------------------------------
-- COMPROBAR que quedaron (deben salir 2 filas):
--   select tgname, tgrelid::regclass from pg_trigger
--   where tgname in ('trg_daily_limit_tickets','trg_daily_limit_comments');
--
-- DESHACER (si algo sale mal):
--   drop trigger if exists trg_daily_limit_tickets  on public.tickets;
--   drop trigger if exists trg_daily_limit_comments on public.comments;
-- ---------------------------------------------------------------------
