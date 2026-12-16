-- RLS v1 — 6) ROLLBACK de «asignación solo a alumnos propios» (ESCRITURA; solo con autorización del dueño). No toca datos ni el resto de RLS v1.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP POLICY IF EXISTS it_rls_rutinas_asignacion_insert ON public.rutinas;
DROP POLICY IF EXISTS it_rls_rutinas_asignacion_update ON public.rutinas;
COMMIT;
NOTIFY pgrst, 'reload schema';
