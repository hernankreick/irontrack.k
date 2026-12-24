---
name: verify
description: Verificar un cambio de IronTrack antes de darlo por terminado o abrir un PR (tests, builds, QA móvil e informe).
---

# Verificar un cambio

Las reglas están en `CLAUDE.md` (flujo de agentes y política de QA). Acá va solo qué correr y cómo informar.

## Preparación
`node_modules` está versionado con binarios de otra plataforma: trabajar en una copia Linux del repo, sin `.env`, y correr `npm ci` ahí. Exportar variables ficticias:

    VITE_SUPABASE_URL=https://example.invalid
    VITE_SUPABASE_ANON_KEY=ci-dummy-anon-key

## Siempre
1. `npm run test:all`
2. `npm run qa:builds`

## Si cambió la interfaz
- `npm run check:scope` (si falla, parar e informar).
- `npm run qa:ui` (necesita Playwright del entorno: `PLAYWRIGHT_MODULE`).
- Flujos críticos: `node scripts/qa/qa-pr194.mjs --out <carpeta> --browser chromium`, y repetir con `webkit`.
- Mirar las capturas a 375 y 430 px, en tema claro y oscuro.

## El cambio puntual
Probar el flujo que se tocó, con datos ficticios, incluyendo error de red, respuesta vacía y doble toque. Si se arregla un bug, la prueba nueva tiene que fallar sin el arreglo.

## Nunca
Datos o cuentas reales, Supabase, leer `.env`, ni cambiar una prueba o el baseline para que pase.

## Informe
Separar: aprobadas, fallidas, no ejecutadas (con motivo), limitaciones del entorno y lo que requiere iPhone real.
