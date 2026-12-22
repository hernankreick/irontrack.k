// Compila la app REAL con un servidor ficticio dentro de la pagina, para probarla sin login (p. ej. como artefacto).
// Uso: node scripts/qa/demo-iphone.mjs <carpeta-de-salida>. No entra en dist/ ni en los builds de Vercel.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const salida = path.resolve(process.argv[2] || "dist-demo-iphone");
// Siempre el host ficticio: estas variables mandan sobre cualquier .env local.
process.env.VITE_SUPABASE_URL = "https://mock-sb.invalid";
process.env.VITE_SUPABASE_ANON_KEY = "mock-anon-key";
const { build } = await import("vite");
const backend = fs.readFileSync(path.join(raiz, "scripts/qa/demo-iphone-backend.js"), "utf8");
await build({
  root: raiz,
  base: "./",
  publicDir: false,
  build: { outDir: salida, emptyOutDir: true },
  plugins: [{
    name: "demo-iphone",
    transformIndexHtml: (html) => html
      .replace(/\s*<meta (property="og:|name="twitter:)[^>]*>/g, "")
      .replace(/\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, "")
      .replace("<title>IRON TRACK</title>", () => '<title>IRON TRACK · Demo ficticia</title>\n    <meta name="claude:search" content="Demo de una app de entrenamiento con datos ficticios. Se arma una rutina, se edita, se guarda, se asigna y se descarga en PDF.">\n    <script>\n' + backend + "\n</script>"),
  }],
});
console.log("demo en", salida);
