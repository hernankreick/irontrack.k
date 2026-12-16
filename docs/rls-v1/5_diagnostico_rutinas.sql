-- IronTrack · Diagnóstico de permisos de RUTINAS (borradores sin asignar). SOLO LECTURA: es UNA sola consulta SELECT.
-- No crea, cambia ni borra nada. Devuelve solo estados y conteos: ningún correo, nombre, identificador ni clave.
-- ANTES DE EJECUTAR: reemplazá TU_CORREO_AQUI (entre las comillas de la línea «params») por el correo de tu cuenta de entrenador.
-- Lo que dice «INDICIO» sale de leer el texto de políticas o funciones: orienta, pero NO prueba el acceso efectivo.
-- El acceso efectivo solo se prueba con cuentas reales contra la API (paso V9 de 2_verificacion.sql).
with params as (select 'TU_CORREO_AQUI'::text as correo, 'entrenador_principal'::text as legado),
coach as (select u.id::text as uid from auth.users u, params p where lower(u.email) = lower(trim(p.correo))),
tabla as (select c.relrowsecurity, c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relname = 'rutinas'),
pol as (select policyname, permissive, roles, cmd, qual, with_check from pg_policies where schemaname = 'public' and tablename = 'rutinas'),
fn as (select n.nspname as esquema, p.oid, p.proname, p.prosecdef, p.proowner::regrole::text as dueno, p.proconfig, p.proacl
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname like 'it\_rutina\_%' and p.prokind in ('f','p')),
padron as (
  select case when to_regclass('it_authz.entrenadores_autorizados') is null then null
              else (xpath('/row/c/text()', query_to_xml(
                     'select count(*) as c from it_authz.entrenadores_autorizados e where e.uid::text in (select u.id::text from auth.users u where lower(u.email) = lower(trim('
                     || quote_literal((select correo from params)) || ')))', false, true, '')))[1]::text::int end as tuyo,
         case when to_regclass('it_authz.entrenadores_autorizados') is null then null
              else (xpath('/row/c/text()', query_to_xml('select count(*) as c from it_authz.entrenadores_autorizados', false, true, '')))[1]::text::int end as total),
mask as (select t, regexp_replace(regexp_replace(coalesce(t, ''), '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '<uuid>', 'gi'),
                                  '[^[:space:]'',()]+@[^[:space:]'',()]+', '<correo>', 'g') as m
         from (select qual as t from pol union select with_check from pol) x),
vinc as (select a.id::text as alumno_id, a.entrenador_id::text as entrenador_id,
                (select count(*) from auth.users u where u.raw_app_meta_data ->> 'alumno_id' = a.id::text) as cuentas
         from public.alumnos a),
borr as (select r.entrenador_id::text as entrenador_id from public.rutinas r where r.alumno_id is null and r.es_plantilla is not true)
select seccion, item, valor from (
  -- 0) Correo
  select 0 as o, '0 correo'::text as seccion, 'correo cargado en la consulta'::text as item,
         case when (select upper(trim(correo)) from params) in ('TU_CORREO_AQUI', '') then 'NO: reemplazá TU_CORREO_AQUI y volvé a ejecutar'
              when (select count(*) from coach) = 1 then 'sí: corresponde a 1 cuenta'
              else 'revisar: corresponde a ' || (select count(*) from coach) || ' cuentas' end as valor
  -- 1) RLS y políticas de rutinas
  union all select 10, '1 RLS rutinas', 'RLS habilitada', coalesce((select relrowsecurity::text from tabla), 'tabla no encontrada')
  union all select 11, '1 RLS rutinas', 'RLS forzada también al dueño de la tabla', (select relforcerowsecurity::text from tabla)
  union all select 12, '1 RLS rutinas', 'cantidad de políticas', (select count(*)::text from pol)
  union all select 13, '1 RLS rutinas', 'existe la política acceso_total', (select (count(*) > 0)::text from pol where policyname = 'acceso_total')
  union all select 14, '1 RLS rutinas', 'políticas RLS v1 (it_rls_rutinas_*)', (select count(*)::text from pol where policyname like 'it\_rls\_rutinas\_%')
  union all select 15, '1 RLS rutinas', 'ajuste de borradores (4_borradores_dueno.sql) aplicado',
                   ((select count(*) from pol where policyname = 'it_rls_rutinas_insert' and coalesce(with_check, '') ~ 'es_plantilla') > 0
                    and exists (select 1 from pg_trigger where tgname = 'it_guard_rutinas_dueno'))::text
  union all select 15.5, '1 RLS rutinas', 'ajuste de asignación (6_asignacion_gestor.sql) aplicado',
                   ((select count(*) from pol where policyname in ('it_rls_rutinas_asignacion_insert', 'it_rls_rutinas_asignacion_update') and permissive = 'RESTRICTIVE') = 2)::text
  union all select 16, '1 RLS rutinas', 'INDICIO: políticas PERMISSIVE con USING true o WITH CHECK true',
                   (select count(*)::text from pol where permissive = 'PERMISSIVE' and (trim(coalesce(qual, '')) = 'true' or trim(coalesce(with_check, '')) = 'true'))
  union all select 20 + row_number() over (order by policyname), '1b política (texto)', policyname || ' · ' || cmd || ' · roles ' || array_to_string(roles, ',') || ' · ' || permissive,
                   'USING: ' || coalesce((select m from mask where mask.t is not distinct from pol.qual limit 1), '') || ' | CHECK: ' || coalesce((select m from mask where mask.t is not distinct from pol.with_check limit 1), '')
     from pol
  -- 2) Permisos de tabla (GRANT) para anon y authenticated: son permisos efectivos de tabla; RLS filtra después las filas
  union all select 100 + o2, '2 permisos de tabla', r || ' ' || pr, has_table_privilege(r, 'public.rutinas', pr)::text
     from (values (1,'anon','SELECT'),(2,'anon','INSERT'),(3,'anon','UPDATE'),(4,'anon','DELETE'),
                  (5,'authenticated','SELECT'),(6,'authenticated','INSERT'),(7,'authenticated','UPDATE'),(8,'authenticated','DELETE')) v(o2, r, pr)
  union all select 110, '2 permisos de tabla', 'permisos por columna (anon/authenticated)',
                   (select count(*)::text from information_schema.column_privileges where table_schema = 'public' and table_name = 'rutinas' and grantee in ('anon','authenticated'))
  union all select 111, '2 permisos de tabla', 'INDICIO: anon tiene SELECT y hay RLS apagada o una política SELECT/ALL con USING true para anon o public',
                   (has_table_privilege('anon', 'public.rutinas', 'SELECT') and (not coalesce((select relrowsecurity from tabla), false)
                     or exists (select 1 from pol where cmd in ('SELECT','ALL') and permissive = 'PERMISSIVE' and trim(coalesce(qual,'')) = 'true' and roles && array['anon','public']::name[])))::text
  union all select 112, '2 permisos de tabla', 'INDICIO: lo mismo para authenticated',
                   (has_table_privilege('authenticated', 'public.rutinas', 'SELECT') and (not coalesce((select relrowsecurity from tabla), false)
                     or exists (select 1 from pol where cmd in ('SELECT','ALL') and permissive = 'PERMISSIVE' and trim(coalesce(qual,'')) = 'true' and roles && array['authenticated','public']::name[])))::text
  -- 3) Funciones it_rutina_*
  union all select 200, '3 funciones it_rutina_*', 'cantidad encontradas', (select count(*)::text from fn)
  union all select 200 + row_number() over (order by proname), '3 funciones it_rutina_*', esquema || '.' || proname || '(' || pg_get_function_identity_arguments(oid) || ')',
                   'se ejecuta ' || case when prosecdef then 'con los privilegios de su dueño ' || dueno || ' (SECURITY DEFINER). Si RLS la limita depende de ese rol (BYPASSRLS o dueño de la tabla) y de si la tabla fuerza RLS'
                                          else 'con los privilegios de quien la llama (SECURITY INVOKER): RLS aplica como a ese usuario' end
                   || ' · dueño con BYPASSRLS: ' || coalesce((select r.rolbypassrls::text from pg_roles r where r.rolname = dueno), 'desconocido')
                   || ' · dueño es dueño de public.rutinas: ' || coalesce((select (c.relowner::regrole::text = dueno)::text from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'rutinas'), 'desconocido')
                   || ' · search_path fijo: ' || coalesce((select (count(*) > 0)::text from unnest(proconfig) c where c like 'search_path=%'), 'false')
                   || ' · pueden ejecutarla: anon=' || has_function_privilege('anon', oid, 'EXECUTE')::text
                   || ', authenticated=' || has_function_privilege('authenticated', oid, 'EXECUTE')::text
                   || ', PUBLIC=' || (proacl is null or exists (select 1 from aclexplode(proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE'))::text
                   || ' · INDICIO menciona auth.uid() o auth.jwt(): ' || (pg_get_functiondef(oid) ~* 'auth\.(uid|jwt)\s*\(')::text
                   || ' · INDICIO menciona entrenador_id: ' || (pg_get_functiondef(oid) ~* 'entrenador_id')::text
     from fn
  -- 4) Tu cuenta de entrenador
  union all select 300, '4 entrenador', 'tu cuenta tiene fila en public.entrenadores', (select count(*)::text from public.entrenadores e where e.id::text in (select uid from coach))
  union all select 301, '4 entrenador', 'tu cuenta tiene además app_metadata.alumno_id (ambigua)',
                   (select count(*)::text from auth.users u where u.id::text in (select uid from coach) and u.raw_app_meta_data ? 'alumno_id')
  union all select 302, '4 entrenador', 'padrón it_authz.entrenadores_autorizados existe (RLS v1 aplicada)', (to_regclass('it_authz.entrenadores_autorizados') is not null)::text
  union all select 303, '4 entrenador', 'tu cuenta figura en el padrón', coalesce((select tuyo::text from padron), 'no aplica: el padrón no existe')
  union all select 304, '4 entrenador', 'cuentas en el padrón', coalesce((select total::text from padron), 'no aplica: el padrón no existe')
  union all select 305, '4 entrenador', 'filas de entrenador en public.entrenadores (sin contar el legado)', (select count(*)::text from public.entrenadores e, params where e.id::text <> params.legado)
  -- 5) Vinculaciones de alumnos
  union all select 400, '5 alumnos', 'alumnos en total', (select count(*)::text from vinc)
  union all select 401, '5 alumnos', 'sin cuenta vinculada (perderían acceso con RLS v1)', (select count(*)::text from vinc where cuentas = 0)
  union all select 402, '5 alumnos', 'con más de una cuenta vinculada (ambiguo)', (select count(*)::text from vinc where cuentas > 1)
  union all select 403, '5 alumnos', 'cuentas con alumno_id que no existe (huérfanas)',
                   (select count(*)::text from auth.users u where u.raw_app_meta_data ? 'alumno_id' and not exists (select 1 from public.alumnos a where a.id::text = u.raw_app_meta_data ->> 'alumno_id'))
  union all select 404, '5 alumnos', 'de tu cuenta (entrenador_id = tu uid)', (select count(*)::text from vinc where entrenador_id in (select uid from coach))
  union all select 405, '5 alumnos', 'con entrenador_id legado (entrenador_principal)', (select count(*)::text from vinc, params where entrenador_id = params.legado)
  union all select 406, '5 alumnos', 'con entrenador_id vacío', (select count(*)::text from vinc where coalesce(entrenador_id, '') = '')
  union all select 407, '5 alumnos', 'con otro entrenador_id (sin gestor con RLS v1)',
                   (select count(*)::text from vinc, params where coalesce(entrenador_id, '') <> '' and entrenador_id <> params.legado and entrenador_id not in (select uid from coach))
  -- 6) Rutinas y borradores
  union all select 500, '6 rutinas', 'rutinas en total', (select count(*)::text from public.rutinas)
  union all select 501, '6 rutinas', 'borradores (sin alumno, no plantilla)', (select count(*)::text from borr)
  union all select 502, '6 rutinas', 'borradores ANTIGUOS compartidos (entrenador_principal): decisión pendiente', (select count(*)::text from borr, params where borr.entrenador_id = params.legado)
  union all select 503, '6 rutinas', 'borradores con tu uid', (select count(*)::text from borr where borr.entrenador_id in (select uid from coach))
  union all select 504, '6 rutinas', 'borradores con otro entrenador_id o vacío',
                   (select count(*)::text from borr, params where coalesce(borr.entrenador_id, '') = '' or (borr.entrenador_id <> params.legado and borr.entrenador_id not in (select uid from coach)))
  union all select 505, '6 rutinas', 'plantillas', (select count(*)::text from public.rutinas r where r.es_plantilla is true)
  union all select 506, '6 rutinas', 'asignadas a un alumno que no existe (huérfanas)',
                   (select count(*)::text from public.rutinas r where r.alumno_id is not null and not exists (select 1 from public.alumnos a where a.id::text = r.alumno_id::text))
  union all select 507, '6 rutinas', 'asignadas a un alumno sin cuenta vinculada',
                   (select count(*)::text from public.rutinas r join vinc v on v.alumno_id = r.alumno_id::text where v.cuentas = 0)
  union all select 508, '6 rutinas', 'asignadas que tu cuenta no podría gestionar con RLS v1',
                   (select count(*)::text from public.rutinas r join vinc v on v.alumno_id = r.alumno_id::text, params
                     where coalesce(r.entrenador_id::text, '') not in (select uid from coach union all select params.legado)
                       and coalesce(v.entrenador_id, '') not in (select uid from coach union all select params.legado))
) z order by o;
