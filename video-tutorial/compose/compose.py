#!/usr/bin/env python3
"""Composición del videotutorial (solo Pillow + FFmpeg; CPU, sin servicios pagos).

Modos:
  hoja   --captura <dir fotos> --out <dir> [--duraciones <json>]
         Un cuadro 1080×1920 por escena (como se verá en el video) + hojas de contactos numeradas.
  video  --captura <dir video> --out <archivo.mp4> --narracion <dir wav> [--escenas 6,7,8,9]
         Video vertical H.264/AAC compatible con iPhone y WhatsApp.
  srt    --captura <dir video> --out <archivo.srt> [--escenas ...]
         Subtítulos SRT con los mismos tiempos y páginas que los grabados en el video.
  voz    --wav <archivo.wav> --out <archivo.mp4> --titulo "..." --detalle "..." --texto <txt>
         Muestra de voz reproducible en el celular (placa fija + audio).

Diseño (1080×1920): fondo de marca #0B1220, banda superior con logotipo y rótulo del paso, ventana de la app de 1000×1440 con
zooms suaves (cámara con aceleración y frenado) y zona de subtítulos inferior. Fuentes: Inter (sistema) y Barlow Condensed
(convertida desde @fontsource a TTF en VT_TOOLS/ttf).
"""
import argparse, bisect, json, math, os, subprocess, sys, textwrap, wave
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
REPO = os.path.dirname(ROOT)
TOOLS = os.environ.get("VT_TOOLS", os.path.join(os.path.expanduser("~"), ".cache", "irontrack-video-tools"))
W, H, FPS = 1080, 1920, 30
WIN = (40, 196, 1040, 1636)  # ventana de la app (1000×1440)
WW, WH = WIN[2] - WIN[0], WIN[3] - WIN[1]
VW, VH, DSF = 390, 844, 3
BG = (11, 18, 32)
APP_BG = (11, 18, 32)
BLUE, BLUE_L, WHITE, MUTED = (37, 99, 235), (96, 165, 250), (255, 255, 255), (148, 163, 184)

INTER = "/usr/share/fonts/opentype/inter/Inter-{}.otf"


def font(kind, size):
    if kind == "brand":
        return ImageFont.truetype(os.path.join(TOOLS, "ttf", "barlow-condensed-latin-800-normal.ttf"), size)
    return ImageFont.truetype(INTER.format(kind), size)


def escenas_guion():
    js = "import('" + os.path.join(ROOT, "guion", "guion.mjs") + "').then(m=>console.log(JSON.stringify(m.ESCENAS.concat(m.CIERRE?[{...m.CIERRE,n:m.ESCENAS.length,chip:null}]:[]))))"
    return {e["id"]: e for e in json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)}


# ------------------------------------------------------------------ piezas gráficas
def fondo():
    im = Image.new("RGB", (W, H), BG)
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse((-300, -500, W + 300, 700), fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    im.paste(Image.new("RGB", (W, H), (30, 64, 140)), (0, 0), glow)
    return im


def logotipo(d, x, y, size=58):
    f = font("brand", size)
    d.text((x, y), "IRON", font=f, fill=WHITE)
    d.text((x + d.textlength("IRON ", font=f), y), "TRACK", font=f, fill=BLUE_L)


def banda(im, chip):
    d = ImageDraw.Draw(im)
    d.rectangle((40, 74, 46, 136), fill=BLUE)
    logotipo(d, 62, 70)
    if chip:
        f = font("Bold", 32)
        tw = d.textlength(chip, font=f)
        x1 = W - 40; x0 = max(330, x1 - tw - 52)
        d.rounded_rectangle((x0, 78, x1, 132), radius=27, fill=(23, 37, 64), outline=(52, 84, 140), width=2)
        d.text(((x0 + x1) / 2, 105), chip, font=f, fill=(191, 219, 254), anchor="mm")


_MASK = None


def mascara():
    global _MASK
    if _MASK is None:
        _MASK = Image.new("L", (WW, WH), 0)
        ImageDraw.Draw(_MASK).rounded_rectangle((0, 0, WW - 1, WH - 1), radius=44, fill=255)
    return _MASK


def ventana(im, app, cam, org=(0.0, 0.0, DSF)):
    """Pega en la ventana la región de `app` que indica la cámara {cx, cy, s} (css px, px salida por px css).
    `org` = (x, y, escala): posición css de la esquina de `app` y px de imagen por px css. Por defecto, una foto de pantalla
    entera a ×3 (1170×2532); en el video, el recorte que capturó la cámara que sigue (capture.mjs)."""
    ox, oy, k = org
    cx, cy, s = cam["cx"], cam["cy"], cam["s"]
    cw, ch = WW / s, WH / s  # tamaño visible en css px
    cx = VW / 2 if cw >= VW else min(max(cx, cw / 2), VW - cw / 2)
    cy = VH / 2 if ch >= VH else min(max(cy, ch / 2), VH - ch / 2)
    x0, y0 = cx - cw / 2, cy - ch / 2
    win = Image.new("RGB", (WW, WH), APP_BG)
    # intersección con la pantalla
    sx0, sy0, sx1, sy1 = max(0, x0), max(0, y0), min(VW, x0 + cw), min(VH, y0 + ch)
    # además, dentro de lo que cubre la imagen (en video: el recorte capturado); el resto queda con el fondo de la app
    sx0, sy0 = max(sx0, ox), max(sy0, oy)
    sx1, sy1 = min(sx1, ox + app.size[0] / k), min(sy1, oy + app.size[1] / k)
    if sx1 > sx0 and sy1 > sy0:
        reg = app.crop((round((sx0 - ox) * k), round((sy0 - oy) * k), round((sx1 - ox) * k), round((sy1 - oy) * k)))
        tw, th = max(1, round((sx1 - sx0) * s)), max(1, round((sy1 - sy0) * s))
        reg = reg.resize((tw, th), Image.LANCZOS)
        px, py = round((sx0 - x0) * s), round((sy0 - y0) * s)
        win.paste(reg, (px, py))
        if cw > VW * 1.02:  # vista de pantalla entera: marco del teléfono
            ImageDraw.Draw(win).rounded_rectangle((px - 3, py - 3, px + tw + 2, py + th + 2), radius=36, outline=(45, 64, 87), width=3)
    im.paste(win, (WIN[0], WIN[1]), mascara())
    ImageDraw.Draw(im).rounded_rectangle(WIN, radius=44, outline=(30, 45, 64), width=3)


def subtitulo(im, texto):
    """Subtítulo de ≤ 2 líneas sobre una franja propia (debajo de la ventana de la app: nunca tapa la interfaz)."""
    if not texto:
        return
    d = ImageDraw.Draw(im)
    f = font("Bold", 50)
    palabras, lineas, cur = texto.split(), [], ""
    for p in palabras:
        t = (cur + " " + p).strip()
        if d.textlength(t, font=f) > 960 and cur:
            lineas.append(cur); cur = p
        else:
            cur = t
    lineas.append(cur)
    lineas = lineas[:3]
    lh = 64
    alto = len(lineas) * lh
    y0 = WIN[3] + 22 + (H - WIN[3] - 22 - alto) / 2 - 10
    ancho = max(d.textlength(ln, font=f) for ln in lineas)
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(capa).rounded_rectangle(((W - ancho) / 2 - 28, y0 - 14, (W + ancho) / 2 + 28, y0 + alto + 8), radius=22, fill=(5, 10, 22, 190))
    im.paste(capa, (0, 0), capa)
    y = y0
    for ln in lineas:
        d.text((W / 2, y), ln, font=f, fill=WHITE, anchor="ma")
        y += lh


def paginas_sub(texto, dur):
    """Divide un subtítulo largo en páginas de ≤ 3 líneas (por oraciones) con tiempos proporcionales a su largo."""
    import re
    partes = [p.strip() for p in re.split(r"(?<=[.!?])\s+", texto) if p.strip()]
    pags, cur = [], ""
    for p in partes:
        if len(cur) + len(p) + 1 > 62 and cur:  # ≤ 2 líneas a 50 px
            pags.append(cur); cur = p
        else:
            cur = (cur + " " + p).strip()
    pags.append(cur)
    tot = sum(len(p) for p in pags)
    out, t = [], 0.0
    for p in pags:
        out.append((t, p)); t += dur * len(p) / tot
    return out


def rotulo(im, texto, y=WIN[1] + 28):
    """Rótulo de tramo acelerado: píldora grande centrada arriba de la ventana, con el símbolo de avance rápido
    dibujado (dos triángulos, no un emoji) y borde oscuro para que se lea sobre cualquier pantalla."""
    d = ImageDraw.Draw(im)
    f = font("Bold", 42)
    tw = d.textlength(texto, font=f)
    ic, gap, padx, h = 46, 18, 34, 84
    w = padx * 2 + ic + gap + tw
    x0 = (WIN[0] + WIN[2]) / 2 - w / 2
    d.rounded_rectangle((x0 - 4, y - 4, x0 + w + 4, y + h + 4), radius=h / 2 + 4, fill=(17, 24, 39))
    d.rounded_rectangle((x0, y, x0 + w, y + h), radius=h / 2, fill=(245, 158, 11))
    cx, cy = x0 + padx, y + h / 2
    for k in (0, ic / 2):
        d.polygon([(cx + k, cy - 17), (cx + k + ic / 2, cy), (cx + k, cy + 17)], fill=(17, 24, 39))
    d.text((x0 + padx + ic + gap, cy), texto, font=f, fill=(17, 24, 39), anchor="lm")


_ISO = None


def isotipo(sz):
    global _ISO
    if _ISO is None:
        _ISO = Image.open(os.path.join(REPO, "public", "isotipo-onboarding.png")).convert("RGBA")
    return _ISO.resize((sz, sz), Image.LANCZOS)


def _alpha(img, a):
    if a >= 1:
        return img
    r = img.copy(); r.putalpha(r.getchannel("A").point(lambda v: int(v * max(0.0, a))))
    return r


def placa_intro(im, t=10.0):
    """Apertura (~4 s): el isotipo real de IronTrack entra con escala suave, luego la marca y el título."""
    k = ease(t / 0.9)
    sz = int(420 * (0.82 + 0.18 * k))
    im.paste(_alpha(isotipo(sz), k), ((W - sz) // 2, 600 - sz // 2), _alpha(isotipo(sz), k))
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(capa)
    a2 = ease((t - 0.5) / 0.7)
    f = font("brand", 150); tw = d.textlength("IRON TRACK", font=f); x = (W - tw) / 2; y = 860 + 30 * (1 - a2)
    d.text((x, y), "IRON", font=f, fill=WHITE + (int(255 * a2),))
    d.text((x + d.textlength("IRON ", font=f), y), "TRACK", font=f, fill=BLUE_L + (int(255 * a2),))
    a3 = ease((t - 1.0) / 0.7)
    d.text((W / 2, 1060), "Tutorial para alumnos", font=font("SemiBold", 56), fill=(191, 219, 254, int(255 * a3)), anchor="ma")
    d.text((W / 2, 1140), "Cómo registrar tu entrenamiento", font=font("Medium", 40), fill=MUTED + (int(255 * a3),), anchor="ma")
    im.paste(capa, (0, 0), capa)


def placa_cierre(im, t=10.0):
    """Cierre (~3 s): isotipo, «¡A entrenar!» y a quién recurrir."""
    k = ease(t / 0.7)
    sz = int(340 * (0.9 + 0.1 * k))
    im.paste(_alpha(isotipo(sz), k), ((W - sz) // 2, 640 - sz // 2), _alpha(isotipo(sz), k))
    capa = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(capa)
    a2 = ease((t - 0.3) / 0.6)
    d.text((W / 2, 880), "¡A entrenar!", font=font("ExtraBold", 96), fill=WHITE + (int(255 * a2),), anchor="ma")
    f = font("brand", 84); tw = d.textlength("IRON TRACK", font=f); x = (W - tw) / 2
    d.text((x, 1030), "IRON", font=f, fill=WHITE + (int(255 * a2),))
    d.text((x + d.textlength("IRON ", font=f), 1030), "TRACK", font=f, fill=BLUE_L + (int(255 * a2),))
    a3 = ease((t - 0.8) / 0.6)
    d.text((W / 2, 1190), "¿Dudas? Escribile a tu entrenador por el chat.", font=font("Medium", 40), fill=MUTED + (int(255 * a3),), anchor="ma")
    # Atribución que pide la licencia CC BY-SA 4.0 de la grabación de referencia de la voz (corpus SLR61).
    for i, ln in enumerate(CREDITOS):
        d.text((W / 2, 1700 + i * 40), ln, font=font("Medium", 28), fill=MUTED + (int(200 * a3),), anchor="ma")
    im.paste(capa, (0, 0), capa)


CREDITOS = ["Voz sintética: Chatterbox (Resemble AI, MIT).",
            "Timbre de referencia: Google, «Crowdsourced high-quality Argentinian",
            "Spanish speech data set» (SLR61), CC BY-SA 4.0.",
            "Video de sentadilla: FitnessScape, CC BY 3.0, Wikimedia Commons."]


# ------------------------------------------------------------------ cámara
def ease(x):
    x = min(max(x, 0.0), 1.0)
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def camara(cams, t):
    if not cams:
        return {"cx": VW / 2, "cy": VH / 2, "s": WH / VH}
    prev = dict(cams[0])
    for k in cams[1:]:
        if t < k["t"]:
            break
        a = ease((t - k["t"]) / max(0.01, k.get("dur", 0.9)))
        # interpolar en escala logarítmica (zoom de sensación uniforme)
        prev = {"cx": prev["cx"] + (k["cx"] - prev["cx"]) * a, "cy": prev["cy"] + (k["cy"] - prev["cy"]) * a,
                "s": math.exp(math.log(prev["s"]) + (math.log(k["s"]) - math.log(prev["s"])) * a)}
    return prev


# ------------------------------------------------------------------ modos
def ventanas_evento(evs, nombre):
    """Pares (inicio, fin) de los eventos «<nombre>:inicio» / «<nombre>:fin» (puede haber varios por escena)."""
    out, ini = [], None
    for e in evs:
        if e["name"] == nombre + ":inicio":
            ini = e["t"]
        elif e["name"] == nombre + ":fin" and ini is not None:
            out.append((ini, e["t"])); ini = None
    if ini is not None:
        out.append((ini, 1e9))
    return out


def tramo_salida(e, guion, durs=None):
    """Duración de la escena en el video y función tiempo de salida → tiempo de captura.
    La captura en video corre en tiempo real; si una escena dura más que su duración aprobada (máx. entre `seg` del guion y la
    voz + 0,6 s), se comprimen SOLO sus tramos rotulados «Tiempo acelerado» (eventos acelerado/timelapse), con un mínimo de 1 s.
    Así la escena 10 (series restantes en cámara rápida) dura lo aprobado y el total del video no cambia."""
    D = e["t1"] - e["t0"]
    g = guion.get(e["id"], {})
    obj = max(g.get("seg", D), (durs or {}).get(e["id"], 0) + 0.6)
    vent = sorted(w for nom in ("acelerado", "timelapse") for w in ventanas_evento(e.get("events", []), nom))
    vent = [(a, min(b, D)) for a, b in vent if min(b, D) > a]
    exceso, largo = D - obj, sum(b - a for a, b in vent)
    if exceso <= 0.05 or not vent:
        return D, (lambda tl: tl)
    k = max(1.0, largo - exceso) / largo  # factor de los tramos acelerados
    tramos, ts, tc = [], 0.0, 0.0  # (inicio salida, inicio captura, factor captura/salida)
    for a, b in vent:
        if a > tc:
            tramos.append((ts, tc, 1.0)); ts += a - tc; tc = a
        tramos.append((ts, tc, 1.0 / k)); ts += (b - a) * k; tc = b
    tramos.append((ts, tc, 1.0)); ts += D - tc

    def mapa(tl):
        for s0, c0, f in reversed(tramos):
            if tl >= s0:
                return min(D, c0 + (tl - s0) * f)
        return tl
    return ts, mapa


def cuadro(esc_meta, guion, app, t, sub=True, dur=None, org=(0.0, 0.0, DSF), t_sub=None):
    im = fondo()
    gid = guion[esc_meta["id"]]
    if esc_meta["id"] == "intro":
        banda(im, None); placa_intro(im, t)
    elif esc_meta["id"] == "cierre":
        banda(im, None); placa_cierre(im, t)
    else:
        banda(im, gid["chip"])
        ventana(im, app, camara(esc_meta["cams"], t), org)
        evl = esc_meta.get("events", [])
        if any(a <= t <= b + 0.3 for nom in ("acelerado", "timelapse") for a, b in ventanas_evento(evl, nom)):
            rotulo(im, "Tiempo acelerado")
    # La apertura también lleva subtítulo (accesibilidad sin sonido); va en la franja inferior, debajo de la placa.
    if sub and gid.get("sub"):
        pags = paginas_sub(gid["sub"], dur or 8)
        txt = pags[0][1]
        for t0, p in pags:
            if (t if t_sub is None else t_sub) >= t0:
                txt = p
        subtitulo(im, txt)
    return im


def modo_hoja(a):
    meta = json.load(open(os.path.join(a.captura, "escenas.json")))
    guion = escenas_guion()
    dur = json.load(open(a.duraciones)) if a.duraciones else {}
    os.makedirs(a.out, exist_ok=True)
    tiles, t_acum = [], 0.0
    for e in meta["escenas"]:
        g = guion[e["id"]]
        D = max(g["seg"], dur.get(e["id"], 0) + 0.6)
        prin = [x for x in e["stills"] if x["name"] == "principal"]
        st = prin[-1] if prin else (e["stills"][-1] if e["stills"] else None)
        app = Image.open(os.path.join(a.captura, st["file"])).convert("RGB") if st else Image.new("RGB", (VW * DSF, VH * DSF), APP_BG)
        doc = [x for x in e.get("extra", []) if x.get("name") == "documento" and x.get("file", "").endswith(".png")]
        if e["id"] == "pdf" and doc:  # capturas anteriores a #199 (pestaña de impresión)
            app = Image.open(os.path.join(a.captura, doc[0]["file"])).convert("RGB")
            e = dict(e, cams=[{"t": 0, "cx": VW / 2, "cy": VH * 0.32, "s": 1000 / VW}], events=[{"name": "pdf", "t": -5}])
        tt = (st["t"] + 0.95) if st else D
        if e["id"] == "intro":
            tt = 2.0
        im = cuadro(e, guion, app, tt, dur=D)
        f = os.path.join(a.out, "escena-%02d.png" % e["n"])
        im.save(f)
        tiles.append((e["n"], g["chip"], t_acum, t_acum + D, im))
        t_acum += D
    if "cierre" in guion:
        g = guion["cierre"]; D = max(g["seg"], dur.get("cierre", 0) + 0.6)
        im = cuadro({"id": "cierre"}, guion, None, 2.5, dur=D)
        im.save(os.path.join(a.out, "escena-%02d.png" % g["n"]))
        tiles.append((g["n"], "Cierre", t_acum, t_acum + D, im)); t_acum += D
    # hojas de contactos: 7 escenas + 1 ficha por hoja, grilla 4×2
    tw, th, pad, head = 405, 720, 24, 92
    for h, grupo in enumerate([tiles[:7], tiles[7:]]):
        cols, rows = 4, 2
        sheet = Image.new("RGB", (cols * tw + (cols + 1) * pad, rows * (th + head) + (rows + 1) * pad + 110), (15, 23, 42))
        d = ImageDraw.Draw(sheet)
        d.text((pad, 30), "IronTrack · Videotutorial del alumno · Hoja de contactos %d/2 (escenas %d–%d)" % (h + 1, grupo[0][0], grupo[-1][0]),
               font=font("Bold", 34), fill=WHITE)
        for i, (n, chip, t0, t1, im) in enumerate(grupo):
            c, r = i % cols, i // cols
            x, y = pad + c * (tw + pad), 110 + pad + r * (th + head + pad)
            d.rounded_rectangle((x, y, x + 62, y + 62), radius=14, fill=BLUE)
            d.text((x + 31, y + 31), str(n), font=font("ExtraBold", 36), fill=WHITE, anchor="mm")
            fs = 24
            while fs > 16 and d.textlength(chip, font=font("Bold", fs)) > tw - 76:
                fs -= 1
            d.text((x + 76, y + 4 + (24 - fs) // 2), chip, font=font("Bold", fs), fill=WHITE)
            d.text((x + 76, y + 36), "%d:%04.1f – %d:%04.1f" % (t0 // 60, t0 % 60, t1 // 60, t1 % 60), font=font("Medium", 22), fill=MUTED)
            sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y + head - 18))
        # ficha (si queda lugar en la grilla)
        c, r = len(grupo) % cols, len(grupo) // cols
        if len(grupo) >= cols * rows:
            sheet.save(os.path.join(a.out, "hoja-contactos-%d.png" % (h + 1)))
            sheet.convert("RGB").save(os.path.join(a.out, "hoja-contactos-%d.jpg" % (h + 1)), quality=90)
            continue
        x, y = pad + c * (tw + pad), 110 + pad + r * (th + head + pad)
        d.rounded_rectangle((x, y + head - 18, x + tw, y + head - 18 + th), radius=24, fill=(23, 37, 64))
        info = ["Interfaz REAL de IronTrack", "(%s) con datos" % a.app, "ficticios y backend", "simulado. Sin login real", "ni producción.", "",
                "Duración estimada:", "%.1f s (voz %s)" % (t_acum, a.voz_rotulo), "", "Anillos azules = botón", "o dato resaltado.",
                "Círculo blanco = toque."]
        for i, t in enumerate(info):
            d.text((x + 26, y + head + 10 + i * 40), t, font=font("SemiBold", 27), fill=(226, 232, 240))
        sheet.save(os.path.join(a.out, "hoja-contactos-%d.png" % (h + 1)))
        sheet.convert("RGB").save(os.path.join(a.out, "hoja-contactos-%d.jpg" % (h + 1)), quality=90)
    json.dump({"duracion_total_s": round(t_acum, 1)}, open(os.path.join(a.out, "hoja.json"), "w"))
    print("hojas en", a.out, "duración estimada", round(t_acum, 1), "s")


FFMPEG_V = ["-c:v", "libx264", "-profile:v", "high", "-level:v", "4.0", "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", "20",
            "-maxrate", "6M", "-bufsize", "12M", "-g", "60", "-r", str(FPS)]
FFMPEG_A = ["-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2"]


def modo_video(a):
    meta = json.load(open(os.path.join(a.captura, "escenas.json")))
    guion = escenas_guion()
    frames = meta["frames"]
    ts = [f["t"] for f in frames]
    cache = {}

    def frame_en(t):
        """Cuadro capturado más reciente en t, con su origen (x, y, escala) en px css."""
        i = max(0, bisect.bisect_right(ts, t) - 1)
        fr = frames[i]
        fn = fr["file"]
        if fn not in cache:
            cache.clear(); cache[fn] = Image.open(os.path.join(a.captura, fn)).convert("RGB")
        c = fr.get("clip")
        org = (c["x"], c["y"], c["scale"]) if c else (0.0, 0.0, cache[fn].size[0] / VW)
        return cache[fn], org

    escs = [e for e in meta["escenas"] if not a.escenas or e["n"] in [int(x) for x in a.escenas.split(",")]]
    if a.cierre and "cierre" in guion:
        g = guion["cierre"]
        wc = os.path.join(a.narracion, "cierre.wav")
        dc = 0.0
        if os.path.exists(wc):
            with wave.open(wc) as w:
                dc = w.getnframes() / w.getframerate()
        escs.append({"id": "cierre", "n": g["n"], "t0": 0.0, "t1": max(g["seg"], dc + 0.6), "cams": [], "events": []})
    # audio: cada narración empieza 0,3 s después del inicio de su escena
    durs = json.load(open(a.duraciones)) if a.duraciones else {}
    salida = {e["id"]: ((e["t1"] - e["t0"]), (lambda tl: tl)) if e["id"] == "cierre" else tramo_salida(e, guion, durs) for e in escs}
    inicio, t = {}, 0.0
    for e in escs:
        inicio[e["id"]] = t; t += salida[e["id"]][0]
    total = t
    tmp = a.out + ".tmp"
    os.makedirs(tmp, exist_ok=True)
    ins, filt = [], []
    for i, e in enumerate(escs):
        # voz sintética (<id>.wav) o grabada en persona (NN-<id>.m4a/.wav/.mp3, ver guion/NARRACION.md); FFmpeg lee cualquiera
        cand = [os.path.join(a.narracion, e["id"] + ".wav")] + sorted(
            os.path.join(a.narracion, f) for f in os.listdir(a.narracion) if f.startswith("%02d-%s." % (e["n"], e["id"])))
        wav = next((c for c in cand if os.path.exists(c)), None)
        if wav:
            ins += ["-i", wav]
            filt.append("[%d:a]adelay=%d|%d[a%d]" % (len(filt), int((inicio[e["id"]] + 0.3) * 1000), int((inicio[e["id"]] + 0.3) * 1000), len(filt)))
    audio = os.path.join(tmp, "audio.wav")
    if filt:
        mix = "".join("[a%d]" % i for i in range(len(filt))) + "amix=inputs=%d:normalize=0,apad,atrim=0:%.3f,loudnorm=I=-16:TP=-1.5:LRA=11" % (len(filt), total)
        subprocess.run(["ffmpeg", "-y", "-v", "error"] + ins + ["-filter_complex", ";".join(filt) + ";" + mix, "-ar", "48000", audio], check=True)
    else:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "%.3f" % total, audio], check=True)
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-",
                          "-i", audio] + FFMPEG_V + FFMPEG_A + ["-shortest", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    n = 0
    for e in escs:
        D, mapa = salida[e["id"]]
        for k in range(int(round(D * FPS))):
            tl = k / FPS
            tc = mapa(tl)
            app, org = (None, None) if e["id"] in ("intro", "cierre") else frame_en(e["t0"] + tc)
            im = cuadro(e, guion, app, tc, dur=D, org=org, t_sub=tl)
            p.stdin.write(im.tobytes()); n += 1
    p.stdin.close(); p.wait()
    print("video", a.out, n, "cuadros", round(n / FPS, 2), "s")


def modo_srt(a):
    """Subtítulos SRT con los mismos tiempos y páginas que los subtítulos grabados en el video (modo video)."""
    meta = json.load(open(os.path.join(a.captura, "escenas.json")))
    guion = escenas_guion()
    escs = [e for e in meta["escenas"] if not a.escenas or e["n"] in [int(x) for x in a.escenas.split(",")]]

    def ts(x):
        ms = int(round(x * 1000))
        return "%02d:%02d:%02d,%03d" % (ms // 3600000, ms // 60000 % 60, ms // 1000 % 60, ms % 1000)

    durs = json.load(open(a.duraciones)) if a.duraciones else {}
    out, t, n = [], 0.0, 0
    for e in escs:
        D = tramo_salida(e, guion, durs)[0]
        sub = guion[e["id"]].get("sub")
        if sub:
            pags = paginas_sub(sub, D)
            for i, (p0, txt) in enumerate(pags):
                p1 = pags[i + 1][0] if i + 1 < len(pags) else D
                n += 1
                out.append("%d\n%s --> %s\n%s\n" % (n, ts(t + p0), ts(t + p1), txt))
        t += D
    open(a.out, "w", encoding="utf-8").write("\n".join(out))
    print("srt", a.out, n, "subtítulos,", round(t, 2), "s")


def modo_voz(a):
    im = fondo()
    banda(im, "Muestra de voz")
    d = ImageDraw.Draw(im)
    d.text((80, 300), a.titulo, font=font("ExtraBold", 60), fill=WHITE)
    y = 400
    for ln in a.detalle.split("|"):
        d.text((80, y), ln.strip(), font=font("Medium", 36), fill=(191, 219, 254)); y += 52
    texto = open(a.texto, encoding="utf-8").read().strip()
    y += 60
    d.rounded_rectangle((60, y - 30, W - 60, y + 760), radius=36, fill=(15, 25, 42), outline=(52, 84, 140), width=3)
    for ln in textwrap.wrap(texto, 34):
        d.text((100, y + 20), ln, font=font("SemiBold", 46), fill=WHITE); y += 66
    tmp = a.out + ".png"
    im.save(tmp)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-framerate", str(FPS), "-i", tmp, "-i", a.wav,
                    "-filter_complex", "[1:a]adelay=500|500,apad=pad_dur=0.6,loudnorm=I=-16:TP=-1.5:LRA=11[a]", "-map", "0:v", "-map", "[a]"]
                   + FFMPEG_V + FFMPEG_A + ["-shortest", "-movflags", "+faststart", a.out], check=True)
    os.remove(tmp)
    print("muestra", a.out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("modo", choices=["hoja", "video", "voz", "srt"])
    ap.add_argument("--captura"); ap.add_argument("--out", required=True); ap.add_argument("--duraciones")
    ap.add_argument("--narracion"); ap.add_argument("--escenas"); ap.add_argument("--cierre", action="store_true")
    ap.add_argument("--voz-rotulo", dest="voz_rotulo", default="ald, es_MX"); ap.add_argument("--app", default="main"); ap.add_argument("--wav"); ap.add_argument("--titulo"); ap.add_argument("--detalle", default=""); ap.add_argument("--texto")
    a = ap.parse_args()
    {"hoja": modo_hoja, "video": modo_video, "voz": modo_voz, "srt": modo_srt}[a.modo](a)


if __name__ == "__main__":
    main()
