-- Fase 11: avatares del catálogo. Corre TODO este archivo una vez en el SQL Editor.

-- 1) Avatar por defecto, estable para cada usuario (mismo id -> mismo avatar)
create or replace function public.default_avatar(seed uuid)
returns text language sql immutable
as $$
  select '/api/avatar/'
    || (array['leo','ana','max','sofi','beto','lupe','tito','yaz'])
         [1 + (('x'||substr(md5(seed::text),1,6))::bit(24)::int % 8)]
    || '-'
    || (array['hincha','jugador','portero','arbitro','narrador','luchador','superheroe','var','astronauta','detective','vaquero','campeon','analista','retro','entrenador'])
         [1 + (('x'||substr(md5(seed::text),7,6))::bit(24)::int % 15)]
    || '-'
    || (array['noche','neon','atardecer','cesped','hielo','oro'])
         [1 + (('x'||substr(md5(seed::text),13,6))::bit(24)::int % 6)];
$$;

-- 2) Perfiles nuevos: si el avatar no es del catálogo (por ejemplo, una URL puesta
--    a mano al registrarse), se reemplaza por uno por defecto.
create or replace function public.normalize_profile_avatar()
returns trigger language plpgsql set search_path = public
as $$
begin
  if new.avatar_url is null
     or new.avatar_url !~ '^/api/avatar/[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$' then
    new.avatar_url := public.default_avatar(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_normalize_profile_avatar on public.profiles;
create trigger trg_normalize_profile_avatar
  before insert on public.profiles
  for each row execute function public.normalize_profile_avatar();

-- 3) Al editar el perfil: además de proteger rol y estadísticas, el avatar
--    solo puede ser del catálogo (o quedarse como estaba).
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = public
as $$
declare
  editable text[] := array['full_name','username','avatar_url','bio','terms_accepted_at','updated_at'];
begin
  if current_user in ('authenticated','anon') then
    if not public.is_admin() then
      if (to_jsonb(new) - editable) is distinct from (to_jsonb(old) - editable) then
        raise exception 'No puedes modificar esos campos del perfil.';
      end if;
    end if;
    if new.avatar_url is distinct from old.avatar_url
       and coalesce(new.avatar_url,'') <> ''
       and new.avatar_url !~ '^/api/avatar/[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$' then
      raise exception 'Elige un avatar del catálogo.';
    end if;
  end if;
  return new;
end;
$$;

-- OPCIONAL (cambia datos, corre solo si quieres): dar un avatar del catálogo a quienes
-- hoy tienen una URL externa o ninguno.
-- update public.profiles set avatar_url = public.default_avatar(id)
--  where avatar_url is null or avatar_url !~ '^/api/avatar/[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$';
