-- RLS v1 — 4) ROLLBACK del ajuste de dueño de borradores (ESCRITURA; solo con autorización del dueño).
-- Vuelve a la política de INSERT de RLS v1 (acepta borradores nuevos con 'entrenador_principal') y quita el control del dueño en UPDATE.
-- No toca datos ni el resto de RLS v1.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TRIGGER IF EXISTS it_guard_rutinas_dueno ON public.rutinas;
DROP FUNCTION IF EXISTS it_authz.guard_rutinas_dueno();
DROP POLICY IF EXISTS it_rls_rutinas_insert ON public.rutinas;
CREATE POLICY it_rls_rutinas_insert ON public.rutinas FOR INSERT TO authenticated WITH CHECK (
  it_authz.es_dueno(entrenador_id::text) OR it_authz.gestiona_alumno(alumno_id::text));
COMMIT;
NOTIFY pgrst, 'reload schema';
