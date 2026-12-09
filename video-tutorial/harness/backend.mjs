// Backend SIMULADO para el videotutorial: una base en memoria que responde como PostgREST + Supabase Auth.
// No hay red: Playwright entrega cada petición a `handle()` (ver browser.mjs). No toca Supabase ni datos reales.
//
// Por qué no se reutilizan los fixtures de qa:ui: allí todo POST responde [] y la app (lib/workoutSession.js isConfirmedProgressInsert)
// lo trata como NO confirmado => «Guardado localmente, pendiente de sincronizar». Aquí se reproduce el contrato real:
//  - POST con Prefer: return=representation devuelve las filas insertadas (201) y las PERSISTE (un GET posterior las ve);
//  - un POST repetido con el mismo id responde 409 / 23505 sobre progreso_pkey (inserción idempotente, lib/progressInsert.js);
//  - PATCH/DELETE actualizan/borran las filas que cumplen los filtros y devuelven las afectadas;
//  - HEAD devuelve content-range con el total (conteos exactos);
//  - filtros eq., neq., in.(), is.null/true/false, gt/gte/lt/lte, order=col.asc|desc, limit/offset, select (ignorado).
// Todo lo no soportado queda registrado en `log.unhandled` y el validador lo reporta (no se inventan respuestas).
import { seedTablas, ALUMNA, PASSWORD_DEMO } from "./datos.mjs";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PATCH,DELETE,HEAD,OPTIONS",
  "access-control-expose-headers": "content-range",
};
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function uuid() {
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-4" + h.slice(13, 16) + "-8" + h.slice(17, 20) + "-" + h.slice(20, 32);
}

function parseList(v) {
  const m = /^\((.*)\)$/.exec(v);
  return m ? m[1].split(",").map((s) => s.replace(/^"|"$/g, "")) : [];
}

function matchFilter(row, col, expr) {
  const val = row[col];
  const i = expr.indexOf(".");
  const op = expr.slice(0, i), arg = expr.slice(i + 1);
  const s = val == null ? null : String(val);
  switch (op) {
    case "eq": return s === arg;
    case "neq": return s !== arg;
    case "in": return parseList(arg).includes(s);
    case "is": return arg === "null" ? val == null : arg === "true" ? val === true : arg === "false" ? val === false : false;
    case "gt": return s != null && (isNaN(arg) ? s > arg : Number(s) > Number(arg));
    case "gte": return s != null && (isNaN(arg) ? s >= arg : Number(s) >= Number(arg));
    case "lt": return s != null && (isNaN(arg) ? s < arg : Number(s) < Number(arg));
    case "lte": return s != null && (isNaN(arg) ? s <= arg : Number(s) <= Number(arg));
    default: return null; // operador no soportado
  }
}

export function createBackend({ seed = seedTablas(), now = () => new Date() } = {}) {
  const db = seed;
  const log = { requests: [], unhandled: [], writes: [] };
  const tokens = new Set();

  function filterRows(table, params) {
    let rows = db[table] || [];
    for (const [k, v] of params) {
      if (RESERVED.has(k)) continue;
      if (k === "or" && /^\(([a-z_]+\.[a-z]+\.[^,()]+)(,[a-z_]+\.[a-z]+\.[^,()]+)*\)$/.test(v)) {
        // or=(col.op.val,col.op.val): la fila pasa si cumple alguna condición.
        const conds = v.slice(1, -1).split(",").map((c) => { const i = c.indexOf("."); return [c.slice(0, i), c.slice(i + 1)]; });
        rows = rows.filter((r) => conds.some(([c, e]) => matchFilter(r, c, e) === true));
        continue;
      }
      if (k === "or" || k === "and" || k === "not") { log.unhandled.push("filtro " + k + "=" + v + " en " + table); continue; }
      rows = rows.filter((r) => {
        const ok = matchFilter(r, k, v);
        if (ok === null) { log.unhandled.push("operador " + v + " en " + table + "." + k); return true; }
        return ok;
      });
    }
    const order = params.get("order");
    if (order) {
      const keys = order.split(",").map((o) => { const [c, dir = "asc"] = o.split("."); return { c, desc: dir === "desc" }; });
      rows = [...rows].sort((a, b) => {
        for (const { c, desc } of keys) {
          const x = a[c] == null ? "" : String(a[c]), y = b[c] == null ? "" : String(b[c]);
          if (x !== y) return (x < y ? -1 : 1) * (desc ? -1 : 1);
        }
        return 0;
      });
    }
    const off = Number(params.get("offset") || 0);
    const lim = params.get("limit") != null ? Number(params.get("limit")) : Infinity;
    return rows.slice(off, off + lim);
  }

  function json(status, body, headers = {}) {
    return { status, headers: { ...CORS, "content-type": "application/json", ...headers }, body: body === undefined ? "" : JSON.stringify(body) };
  }

  function session() {
    const tok = "demo-token-" + uuid();
    tokens.add(tok);
    const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
    return {
      access_token: tok, token_type: "bearer", expires_in: 86400, expires_at: exp, refresh_token: "demo-refresh-" + uuid(),
      user: { id: ALUMNA.id, aud: "authenticated", role: "authenticated", email: ALUMNA.email, app_metadata: { provider: "email" }, user_metadata: {} },
    };
  }

  function auth(method, path, url, body) {
    if (path === "/auth/v1/token") {
      const grant = url.searchParams.get("grant_type");
      if (grant === "password") {
        if (body && String(body.email).toLowerCase() === ALUMNA.email && body.password === PASSWORD_DEMO) return json(200, session());
        return json(400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      if (grant === "refresh_token") return json(200, session());
    }
    if (path === "/auth/v1/user") return json(200, session().user);
    if (path === "/auth/v1/logout") return { status: 204, headers: CORS, body: "" };
    log.unhandled.push("auth " + method + " " + path);
    return json(404, { message: "no soportado en la demo" });
  }

  /** Atiende una petición { method, url, body (string|null), headers }. Devuelve { status, headers, body }. */
  function handle({ method, url: rawUrl, body: rawBody, headers = {} }) {
    const url = new URL(rawUrl);
    const path = url.pathname;
    let body = null;
    try { body = rawBody ? JSON.parse(rawBody) : null; } catch { body = rawBody; }
    log.requests.push(method + " " + path + (url.search ? url.search.slice(0, 140) : ""));
    if (method === "OPTIONS") return { status: 204, headers: CORS, body: "" };
    if (path.startsWith("/auth/")) return auth(method, path, url, body);
    if (path.startsWith("/rest/v1/rpc/")) {
      log.unhandled.push("rpc " + path.slice(13));
      return json(404, { code: "PGRST202", message: "Could not find the function (demo)" });
    }
    if (!path.startsWith("/rest/v1/")) { log.unhandled.push(method + " " + path); return json(404, {}); }
    const table = path.slice(9);
    const params = url.searchParams;
    if (!db[table]) db[table] = [];

    if (method === "GET" || method === "HEAD") {
      const all = filterRows(table, new URLSearchParams([...params].filter(([k]) => k !== "limit" && k !== "offset")));
      const rows = filterRows(table, params);
      const range = (rows.length ? "0-" + (rows.length - 1) : "*") + "/" + all.length;
      if (method === "HEAD") return { status: 200, headers: { ...CORS, "content-range": range }, body: "" };
      return json(200, rows, { "content-range": range });
    }
    if (method === "POST") {
      const items = Array.isArray(body) ? body : [body];
      const nowIso = now().toISOString().replace("Z", "");
      const inserted = [];
      for (const it of items) {
        const row = { ...it };
        if (row.id == null) row.id = uuid();
        if (row.created_at == null) row.created_at = nowIso;
        const prefer = String(headers.prefer || headers.Prefer || "");
        const upsertKey = params.get("on_conflict") || (/resolution=merge-duplicates/.test(prefer) ? "id" : null);
        const existing = upsertKey ? db[table].find((r) => String(r[upsertKey]) === String(row[upsertKey])) : null;
        if (existing) { Object.assign(existing, it); inserted.push(existing); continue; }
        if (db[table].some((r) => String(r.id) === String(row.id))) {
          return json(409, { code: "23505", details: "Key (id)=(" + row.id + ") already exists.", hint: null, message: 'duplicate key value violates unique constraint "' + table + '_pkey"' });
        }
        inserted.push(row);
      }
      db[table].push(...inserted.filter((r) => !db[table].includes(r)));
      log.writes.push({ method, table, rows: inserted.map((r) => ({ ...r })) });
      const minimal = /return=minimal/.test(headers.prefer || headers.Prefer || "");
      return minimal ? { status: 201, headers: CORS, body: "" } : json(201, inserted);
    }
    if (method === "PATCH") {
      const hit = filterRows(table, params);
      hit.forEach((r) => Object.assign(r, body || {}));
      log.writes.push({ method, table, rows: hit.map((r) => ({ ...r })) });
      const minimal = /return=minimal/.test(headers.prefer || headers.Prefer || "");
      return minimal ? { status: 204, headers: CORS, body: "" } : json(200, hit);
    }
    if (method === "DELETE") {
      const hit = new Set(filterRows(table, params));
      db[table] = db[table].filter((r) => !hit.has(r));
      log.writes.push({ method, table, rows: [...hit] });
      return json(200, [...hit]);
    }
    log.unhandled.push(method + " " + path);
    return json(405, {});
  }

  return { handle, db, log };
}
