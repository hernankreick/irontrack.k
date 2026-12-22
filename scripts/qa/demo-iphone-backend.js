// Servidor FICTICIO en el navegador para la demo de iPhone: la app real corre contra esto, sin Supabase ni red.
// Se inyecta como script clasico antes de la app (scripts/qa/demo-iphone.mjs). Todo queda en este navegador.
(function () {
  var HOST = "mock-sb.invalid", EID = "11111111-1111-4111-8111-111111111111", LID = "22222222-2222-4222-8222-222222222221";
  // Si el visor no deja usar localStorage, se usa memoria (se pierde al recargar y la barra lo avisa).
  var persiste = true;
  try { window.localStorage.setItem("demo_probe", "1"); window.localStorage.removeItem("demo_probe"); }
  catch (e) {
    persiste = false;
    var mem = function () { var m = {}; return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; }, clear: function () { m = {}; }, key: function (i) { return Object.keys(m)[i] || null; }, get length() { return Object.keys(m).length; } }; };
    Object.defineProperty(window, "localStorage", { value: mem() });
    Object.defineProperty(window, "sessionStorage", { value: mem() });
  }
  var alumnos = [{ id: LID, nombre: "Lucía Ficticia", email: "lucia@example.invalid", entrenador_id: "entrenador_principal", created_at: "2026-01-01T10:00:00" }];
  var filas = [];
  try { filas = JSON.parse(localStorage.getItem("demo_rutinas") || "[]"); } catch (e) {}
  var guardar = function () { try { localStorage.setItem("demo_rutinas", JSON.stringify(filas)); } catch (e) {} };
  var b64 = function (o) { return btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); };
  function sesion(rol) {
    var tokenKey = "sb-mock-sb-auth-token";
    localStorage.setItem("it_onboard_done", "1"); localStorage.setItem("it_lang", "es");
    try { sessionStorage.setItem("it_splash_shown_v1", "1"); } catch (e) {}
    if (rol === "alumno") {
      localStorage.setItem("it_session", JSON.stringify({ role: "alumno", name: "Lucía Ficticia", alumnoId: LID, entrenadorId: EID }));
      localStorage.setItem("it_rt", "[]"); localStorage.removeItem(tokenKey);
    } else {
      var exp = Math.floor(Date.now() / 1000) + 86400 * 30;
      localStorage.setItem("it_session", JSON.stringify({ role: "entrenador", name: "Entrenador Ficticio", email: "coach@example.invalid", entrenadorId: EID }));
      localStorage.setItem(tokenKey, JSON.stringify({ access_token: b64({ alg: "HS256" }) + "." + b64({ sub: EID, exp: exp }) + ".firma", refresh_token: "ficticio", expires_in: 2592000, expires_at: exp, token_type: "bearer", user: { id: EID, email: "coach@example.invalid", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} } }));
    }
    localStorage.setItem("demo_rol", rol);
  }
  if (!localStorage.getItem("demo_rol")) { localStorage.setItem("it_rt", "[]"); sesion("entrenador"); }

  var real = window.fetch.bind(window), n = 0;
  var resp = function (status, body, extra) { return new Response(status === 204 || body === null ? null : JSON.stringify(body), { status: status, headers: Object.assign({ "content-type": "application/json" }, extra || {}) }); };
  function cumple(f, q) {
    var ok = true;
    q.forEach(function (v, k) {
      if (k === "select" || k === "order" || k === "limit" || k === "offset" || k === "or" || k === "on_conflict") return;
      if (v.indexOf("eq.") === 0) ok = ok && String(f[k]) === v.slice(3);
      else if (v === "is.null") ok = ok && f[k] == null;
      else if (v.indexOf("in.(") === 0) ok = ok && v.slice(4, -1).replace(/"/g, "").split(",").indexOf(String(f[k])) >= 0;
    });
    return ok;
  }
  window.fetch = function (input, init) {
    var url; try { url = new URL(typeof input === "string" ? input : input.url || String(input), location.href); } catch (e) { return real(input, init); }
    if (url.hostname !== HOST) return real(input, init);
    var metodo = ((init && init.method) || input.method || "GET").toUpperCase();
    var texto = init && init.body != null ? Promise.resolve(init.body) : input && input.clone ? input.clone().text() : Promise.resolve("");
    var h = new Headers((init && init.headers) || input.headers || {});
    var objeto = /vnd\.pgrst\.object/.test(h.get("accept") || "");
    var uno = function (lista) { return objeto ? (lista[0] ? resp(200, lista[0]) : resp(406, { code: "PGRST116", message: "no rows" })) : resp(200, lista); };
    return texto.then(function (t) {
      var body = null; try { body = t ? JSON.parse(t) : null; } catch (e) {}
      var p = url.pathname, q = url.searchParams;
      if (p.indexOf("/auth/") === 0) return resp(401, { message: "demo sin cuentas" });
      if (p === "/rest/v1/rpc/it_rutina_guardar_contenido") {
        var f = filas.filter(function (x) { return x.id === body.p_rutina_id; })[0];
        if (f) { Object.assign(f, body.p_fila); guardar(); }
        return resp(200, f ? [f] : []);
      }
      if (p.indexOf("/rest/v1/rpc/") === 0) return resp(404, { code: "PGRST202", message: "funcion no disponible en la demo" });
      var tabla = p.replace("/rest/v1/", "");
      if (metodo === "HEAD") return resp(200, null, { "content-range": "*/0" });
      if (tabla === "rutinas") {
        if (metodo === "GET") return uno(filas.filter(function (f) { return cumple(f, q); }).slice().reverse());
        if (metodo === "POST") {
          var nuevas = [].concat(body).map(function (b) { n++; return Object.assign({ es_plantilla: false, created_at: new Date().toISOString() }, b, { id: b.id || "aaaaaaaa-0000-4000-8000-" + String(Date.now() + n).slice(-12) }); });
          nuevas.forEach(function (f) { filas = filas.filter(function (x) { return x.id !== f.id; }); filas.push(f); }); guardar();
          return uno(nuevas);
        }
        if (metodo === "PATCH") { var c = filas.filter(function (f) { return cumple(f, q); }); c.forEach(function (f) { Object.assign(f, body); }); guardar(); return uno(c); }
        if (metodo === "DELETE") { filas = filas.filter(function (f) { return !cumple(f, q); }); guardar(); return uno([]); }
      }
      if (metodo !== "GET") return resp(201, objeto ? body : [].concat(body || []));
      if (tabla === "alumnos") return uno(alumnos.filter(function (f) { return cumple(f, q); }));
      if (tabla === "entrenadores") return uno([{ id: EID, email: "coach@example.invalid", nombre: "Entrenador Ficticio" }]);
      return uno([]);
    });
  };

  // En claude.ai la pagina no puede bajar archivos sola: el .pdf que genera la app se entrega con la funcion «downloads» del visor.
  var descargas = null;
  if (window.claude && window.claude.use) window.claude.use("downloads").then(function (d) { descargas = d; });
  var clickReal = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var a = this;
    if (!descargas || !a.download || a.href.indexOf("blob:") !== 0) return clickReal.call(a);
    var blob = real(a.href).then(function (r) { return r.blob(); });
    blob.then(function (b) { return descargas.save({ filename: a.download, data: b }); }).catch(function (e) { aviso("No se guardó el PDF (" + ((e && e.code) || "error") + ")"); });
  };

  function aviso(txt) { var s = document.getElementById("demo-aviso"); if (s) s.textContent = txt; }
  document.addEventListener("DOMContentLoaded", function () {
    var rol = localStorage.getItem("demo_rol");
    var barra = document.createElement("div");
    barra.id = "demo-barra";
    barra.style.cssText = "position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:2147483647;display:flex;flex-direction:column;gap:4px;align-items:flex-start;font:600 13px system-ui,sans-serif";
    var caja = document.createElement("div");
    caja.style.cssText = "display:none;background:#111a26;color:#fff;border:1px solid #60a5fa;border-radius:12px;padding:10px;gap:8px;flex-direction:column;max-width:270px";
    var nota = document.createElement("div"); nota.id = "demo-aviso";
    nota.textContent = "Demo con datos ficticios." + (persiste ? "" : " Este visor no guarda: al recargar se pierde.");
    var boton = function (txt, qa, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.setAttribute("data-demo", qa); b.style.cssText = "min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #60a5fa;background:#1d4ed8;color:#fff;font:inherit"; b.onclick = fn; return b; };
    var recargar = function () { location.reload(); };
    caja.appendChild(nota);
    caja.appendChild(boton(rol === "alumno" ? "Volver a entrenador" : "Entrar como Lucía", "rol", function () { sesion(rol === "alumno" ? "entrenador" : "alumno"); recargar(); }));
    caja.appendChild(boton("Recargar", "recargar", recargar));
    caja.appendChild(boton("Borrar todo y empezar", "reiniciar", function () { localStorage.clear(); recargar(); }));
    var abrir = boton("DEMO · " + (rol === "alumno" ? "Lucía" : "Entrenador"), "menu", function () { caja.style.display = caja.style.display === "none" ? "flex" : "none"; });
    barra.appendChild(caja); barra.appendChild(abrir); document.body.appendChild(barra);
  });
})();
