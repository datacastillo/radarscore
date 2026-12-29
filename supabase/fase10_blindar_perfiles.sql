-- Fase 10: blindar perfiles y picks contra manipulación desde el navegador.
-- Corre TODO este archivo una vez en el SQL Editor de Supabase.

-- 1) Un usuario solo puede cambiar estos campos de SU perfil.
--    Todo lo demás (rol, verificado, estadísticas...) solo lo cambia un admin
--    o el servidor. Las funciones internas (recalculate_user_stats) siguen funcionando.
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = public
as $$
declare
  editable text[] := array['full_name','username','avatar_url','bio','terms_accepted_at','updated_at'];
begin
  if current_user in ('authenticated','anon') and not public.is_admin() then
    if (to_jsonb(new) - editable) is distinct from (to_jsonb(old) - editable) then
      raise exception 'No puedes modificar esos campos del perfil.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_update on public.profiles;
create trigger trg_guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 2) Al insertar un pick: siempre pendiente y sin resolver, pase lo que mande el navegador.
create or replace function public.enforce_review_on_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.status := 'PENDING';
  new.resolved_at := null;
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

-- 3) Longitud máxima de comentarios (no valida los antiguos, solo los nuevos)
alter table public.comments drop constraint if exists comments_length_check;
do $$
declare col text;
begin
  select column_name into col from information_schema.columns
  where table_schema='public' and table_name='comments'
    and column_name in ('content','text','comment','body') limit 1;
  if col is not null then
    execute format('alter table public.comments add constraint comments_length_check check (char_length(%I) <= 1000) not valid', col);
  end if;
end $$;

-- 4) Diagnóstico (solo lee): columnas de perfiles y unicidad de votos/seguidores
select column_name from information_schema.columns
 where table_schema='public' and table_name='profiles' order by ordinal_position;

select tablename, indexdef from pg_indexes
 where schemaname='public' and tablename in ('reactions','follows') and indexdef ilike '%unique%';

-- PRUEBA DE ATAQUE (no cambia nada: termina en rollback).
-- Reemplaza TU-UUID por el id de una cuenta de prueba NO admin (tabla profiles) y córrela:
--
-- begin;
-- set local role authenticated;
-- select set_config('request.jwt.claims', json_build_object('sub','TU-UUID','role','authenticated')::text, true);
-- update public.profiles set rol = 'admin' where id = 'TU-UUID';   -- debe dar error
-- rollback;
