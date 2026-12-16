-- RLS v1 — 6) ASIGNACIÓN SOLO A ALUMNOS PROPIOS (ESCRITURA). PREPARADO Y PROBADO EN POSTGRESQL LOCAL; NO APLICADO EN SUPABASE.
-- Aplicar SOLO con autorización del dueño, DESPUÉS de 1_migracion.sql (independiente de 4_borradores_dueno.sql; si se vuelve a ejecutar
-- 1_migracion.sql, volver a ejecutar este archivo).
-- Problema que corrige: en RLS v1 una rutina con alumno se acepta si el entrenador es dueño de la FILA (es_dueno: su uid o
-- 'entrenador_principal') aunque NO gestione al alumno. Otro entrenador autorizado podía asignarle una rutina (que pasa a ser la vigente).
-- Ajuste: dos políticas RESTRICTIVAS (se suman con AND a las permisivas existentes, no las reemplazan) para el JWT authenticated:
--   INSERT: una fila con alumno debe ser de un alumno que el entrenador gestiona (it_authz.gestiona_alumno).
--   UPDATE: el resultado con alumno debe ser de un alumno que quien edita gestiona, o ser el propio alumno (avance de semana_activa).
--   Filas sin alumno (borradores y plantillas): sin cambios.
-- Límite: un alumno con alumnos.entrenador_id = 'entrenador_principal' (legado) lo gestiona todo entrenador autorizado (RLS v1).
-- Rollback: 6_asignacion_gestor_rollback.sql (3_rollback.sql también las quita: llevan el prefijo it_rls_).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('it_authz.gestiona_alumno(text)') IS NULL OR to_regprocedure('it_authz.es_alumno(text)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rutinas' AND policyname = 'it_rls_rutinas_insert') THEN
    RAISE EXCEPTION 'RLS v1 no está aplicada: ejecutar primero docs/rls-v1/1_migracion.sql';
  END IF;
END $$;

DROP POLICY IF EXISTS it_rls_rutinas_asignacion_insert ON public.rutinas;
CREATE POLICY it_rls_rutinas_asignacion_insert ON public.rutinas AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (alumno_id IS NULL OR it_authz.gestiona_alumno(alumno_id::text));

DROP POLICY IF EXISTS it_rls_rutinas_asignacion_update ON public.rutinas;
-- Sin USING: solo restringe el resultado de la edición (WITH CHECK); qué filas se pueden editar lo siguen decidiendo las políticas de RLS v1.
CREATE POLICY it_rls_rutinas_asignacion_update ON public.rutinas AS RESTRICTIVE FOR UPDATE TO authenticated
  WITH CHECK (alumno_id IS NULL OR it_authz.gestiona_alumno(alumno_id::text) OR it_authz.es_alumno(alumno_id::text));

COMMIT;
NOTIFY pgrst, 'reload schema';
