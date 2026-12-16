-- RLS v1 — 4) DUEÑO DE LOS BORRADORES (ESCRITURA). PREPARADO Y PROBADO EN POSTGRESQL LOCAL; NO APLICADO EN SUPABASE.
-- Aplicar SOLO con autorización del dueño, DESPUÉS de 1_migracion.sql (si se vuelve a ejecutar 1_migracion.sql, volver a ejecutar este archivo).
-- Borrador = rutina con alumno_id NULL y es_plantilla distinto de true. Ajuste mínimo sobre RLS v1:
--   1) INSERT: un borrador NUEVO solo puede llevar el uid del entrenador autorizado que lo crea (ya no 'entrenador_principal' ni el uid de otro).
--      Rutinas asignadas y plantillas: igual que RLS v1.
--   2) UPDATE desde la API (JWT authenticated): el dueño (entrenador_id) de cualquier rutina NO cambia; se conserva el que tiene la fila
--      (los clientes ya publicados envían 'entrenador_principal' al guardar: no falla, simplemente no lo cambia). Tampoco se puede convertir
--      una rutina asignada o una plantilla en un borrador que no sea de quien edita (no se pueden crear borradores compartidos por UPDATE).
--   Sin cambios: lectura, borrado y acceso a filas existentes (los borradores antiguos con 'entrenador_principal' siguen visibles para todo
--   entrenador autorizado, como en RLS v1). postgres / service_role (mantenimiento, editor SQL) no quedan limitados por el punto 2.
-- Rollback: 4_borradores_dueno_rollback.sql.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regprocedure('it_authz.es_entrenador()') IS NULL OR to_regprocedure('it_authz.es_dueno(text)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rutinas' AND policyname = 'it_rls_rutinas_insert') THEN
    RAISE EXCEPTION 'RLS v1 no está aplicada: ejecutar primero docs/rls-v1/1_migracion.sql';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'rutinas' AND column_name = 'es_plantilla') THEN
    RAISE EXCEPTION 'falta la columna public.rutinas.es_plantilla';
  END IF;
END $$;

-- 1) INSERT de borradores: solo con el uid propio.
DROP POLICY IF EXISTS it_rls_rutinas_insert ON public.rutinas;
CREATE POLICY it_rls_rutinas_insert ON public.rutinas FOR INSERT TO authenticated WITH CHECK (
  CASE WHEN alumno_id IS NULL AND es_plantilla IS NOT TRUE
       THEN it_authz.es_entrenador() AND entrenador_id IS NOT NULL AND entrenador_id::text = auth.uid()::text
       ELSE it_authz.es_dueno(entrenador_id::text) OR it_authz.gestiona_alumno(alumno_id::text) END);

-- 2) UPDATE desde la API: el dueño no cambia y no se crean borradores ajenos o compartidos.
CREATE OR REPLACE FUNCTION it_authz.guard_rutinas_dueno() RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF COALESCE(auth.jwt() ->> 'role', '') <> 'authenticated' THEN RETURN NEW; END IF;
  NEW.entrenador_id := OLD.entrenador_id;
  IF NEW.alumno_id IS NULL AND NEW.es_plantilla IS NOT TRUE
     AND NOT (OLD.alumno_id IS NULL AND OLD.es_plantilla IS NOT TRUE)
     AND COALESCE(NEW.entrenador_id::text, '') <> COALESCE(auth.uid()::text, '-') THEN
    RAISE EXCEPTION 'un borrador solo puede quedar a nombre del entrenador que lo edita' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION it_authz.guard_rutinas_dueno() FROM PUBLIC;

DROP TRIGGER IF EXISTS it_guard_rutinas_dueno ON public.rutinas;
CREATE TRIGGER it_guard_rutinas_dueno BEFORE UPDATE ON public.rutinas FOR EACH ROW EXECUTE FUNCTION it_authz.guard_rutinas_dueno();

COMMIT;
NOTIFY pgrst, 'reload schema';
