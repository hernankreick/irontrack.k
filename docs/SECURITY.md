# Principios de seguridad de IronTrack

Este repositorio es público: no anotar acá secretos, datos de personas ni detalles explotables.

## Qué se protege
- Datos de alumnos (perfil, progreso, sesiones, fotos, mensajes, pagos).
- Cuentas de Auth y contraseñas.
- Claves de servidor y tokens.

## Reglas
- El cliente no es confiable: la autorización se decide en la base (RLS) o en una Edge Function, nunca solo en la interfaz.
- El vínculo cuenta-alumno sale de `app_metadata`, que solo escribe el servidor. No usar email, `user_metadata` ni columnas que el cliente pueda modificar.
- La clave `service_role` vive solo en el servidor. Las variables `VITE_*` terminan en el bundle y son públicas.
- Ante la duda, denegar.
- No versionar `.env`, perfiles de navegador ni credenciales.
- Las pruebas usan datos ficticios y no se conectan a Supabase real.
- Cambios de Supabase, Auth, RLS o secretos, y merge o Production: solo con autorización explícita del dueño.

## Referencias
- `CLAUDE.md`, sección de flujo autónomo (qué está bloqueado para agentes).
- `docs/seguridad-archivos-sensibles.md`
- `docs/rls-v1/README.md`
