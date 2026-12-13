# Video de TikTok "LA AGENDA" (1080x1920, 30 fps, ~20-30 s), siempre la misma plantilla, cuadro por cuadro.
# Uso: python3 scripts/tiktok.py datos.json salida.mp4
# datos.json:
# {"fecha": "martes 8",                      # va en la etiqueta fija de arriba: "LA AGENDA · martes 8"
#  "serie": "LA AGENDA",                     # opcional (otras series: "ARGENTINOS HOY", "EL PARTIDO DEL DÍA")
#  "gancho": "Hoy hay Champions a las 17.\nTe digo dónde se ve.",
#  "eventos": [{"hora": "17:00", "comp": "Champions League", "match": "Barcelona – Manchester City",
#               "tv": "Disney+ Premium", "nota": "Juega Enzo Fernández"}],   # 1 a 8 eventos; "nota" opcional
#  1 a 3 eventos: 5,4 s cada uno. 4 a 8 eventos: formato rápido, 2,4 s cada uno (agenda completa o argentinos hoy).
#  Serie "ARGENTINOS HOY": en "match" va el argentino o la selección y en "comp" "Competencia · Partido".
#  "pregunta": "¿Por dónde lo ves vos?"}
#  "corto": true  -> formato 7-10 s (reels y TikTok diario): sin gancho ni pregunta, el nombre grande y legible desde el primer cuadro,
#  1 evento = 5,2 s; 2 a 4 eventos = 2,4 s cada uno; cierre de 2,4 s.
# Zonas seguras de TikTok: nada importante en los 220 px de arriba, los 480 px de abajo ni los 150 px de la derecha.
import asyncio, json, sys, os, html, tempfile, subprocess, shutil
from playwright.async_api import async_playwright

FPS = 30
G, EV, Q, C = 2.6, 5.4, 2.6, 3.2      # duración: gancho, cada evento, pregunta, cierre
FADE = 0.3
ICON = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icon.svg')).read() \
    .replace('<rect width="32" height="32" fill="#0f1115"/>', '')
DEP = {'futbol': '⚽ ', 'padel': '🎾 ', 'tenis': '🎾 ', 'rugby': '🏉 ', 'basquet': '🏀 ', 'hockey': '🏑 ', 'f1': '🏎️ ', 'nfl': '🏈 '}   # "dep" opcional en cada evento
e = lambda s: html.escape(s or '').replace('\n', '<br>')

def scene(start, dur, total, inner, cls=''):
    out = '' if start + dur >= total - 0.01 else f', out {FADE}s ease-in {start+dur-FADE:.2f}s forwards'
    return f'<section class="sc {cls}" style="animation: in {FADE}s ease-out {start:.2f}s both{out}">{inner}</section>'

def build(d):
    evs = d['eventos'][:8]
    corto = bool(d.get('corto'))
    if corto: evs = evs[:4]
    rapido = len(evs) > 3                  # formato rápido: de 4 a 8 eventos, ~2,4 s cada uno
    g, ev_d, k = (1.8, 2.4, 0.45) if rapido else (G, EV, 1.0)   # k acelera las animaciones de entrada
    if corto: g, ev_d, k = 0, (5.2 if len(evs) == 1 else 2.4), 0.35
    total = g + ev_d * len(evs) + (0 if corto else Q) + (2.4 if corto else C)
    t = 0; parts = []
    if not corto: parts.append(scene(t, g, total, f'<div class="hook">{e(d["gancho"])}</div>', 'mid')); t += g
    for i, ev in enumerate(evs):
        inner = (f'<div class="n">{i+1}/{len(evs)}</div>' if len(evs) > 1 else '') + f'''
          <div class="c" style="animation: up .5s cubic-bezier(.2,.8,.2,1) {t+.15*k:.2f}s both">{('<span style="font-size:1.45em;vertical-align:-.12em">'+DEP[ev['dep']]+'</span>') if ev.get('dep') in DEP else ''}{e(ev["comp"])}</div>
          <div class="m" style="animation: up .5s cubic-bezier(.2,.8,.2,1) {t+.3*k:.2f}s both">{e(ev["match"])}</div>
          <div class="h" style="animation: pop .5s cubic-bezier(.2,.8,.2,1) {t+.55*k:.2f}s both">{e(ev["hora"])}</div>
          <div class="sub" style="margin-top:0;animation: up .5s cubic-bezier(.2,.8,.2,1) {t+.7*k:.2f}s both">hora argentina</div>
          {f'<div class="tv" style="animation: up .5s cubic-bezier(.2,.8,.2,1) {t+.85*k:.2f}s both">📺 {e(ev["tv"])}</div>' if ev.get("tv") else ''}
          {f'<div class="nota" style="animation: up .5s cubic-bezier(.2,.8,.2,1) {t+1.15*k:.2f}s both">{e(ev["nota"])}</div>' if ev.get("nota") else ''}'''
        if corto and i == 0:
            inner = inner.replace('animation: up .5s cubic-bezier(.2,.8,.2,1) 0.', 'x:0;animation: none;--d:0.').replace('animation: up .5s cubic-bezier(.2,.8,.2,1) 1.', 'x:0;animation: up .5s cubic-bezier(.2,.8,.2,1) 0.')
        sc = scene(t, ev_d, total, inner, 'ev')
        if corto and i == 0: sc = sc.replace(f'animation: in {FADE}s ease-out 0.00s both, ', 'animation: ').replace(f'animation: in {FADE}s ease-out 0.00s both', 'animation: none')
        parts.append(sc); t += ev_d
    if not corto: parts.append(scene(t, Q, total, f'<div class="q">{e(d.get("pregunta") or "¿Por dónde lo ves vos?")}</div><div class="sub">Contame en los comentarios 👇</div>', 'mid')); t += Q
    parts.append(scene(t, 2.4 if corto else C, total, f'<div class="ic">{ICON}</div><div class="end">Toda la agenda deportiva del día la encontrás en<br><span class="y">butacadeportes.com</span></div>', 'mid cen'))
    serie = e(d.get('serie') or 'LA AGENDA')
    return total, f'''<!doctype html><html><head><meta charset="utf-8"><style>
*{{margin:0;box-sizing:border-box}}
body{{width:1080px;height:1920px;background:#0f1115;color:#fff;font-family:Montserrat;overflow:hidden;position:relative}}
.tag{{position:absolute;top:230px;left:80px;background:#ffb000;color:#0f1115;font-weight:800;font-size:38px;letter-spacing:1px;padding:12px 26px;border-radius:14px;z-index:5}}
.tag b{{font-weight:600;opacity:.75}}
.sc{{position:absolute;inset:0;padding:360px 160px 500px 80px;display:flex;flex-direction:column}}
.mid{{justify-content:center}} .cen{{align-items:center;text-align:center;padding-right:80px}}
.hook{{font-weight:800;font-size:104px;line-height:1.04;letter-spacing:-2px}}
.sub{{color:#9aa0aa;font-size:40px;margin-top:28px;font-weight:600}}
.ev{{justify-content:center}}
.n{{color:#ffb000;font-weight:800;font-size:40px;margin-bottom:22px}}
.c{{color:#9aa0aa;font-weight:700;font-size:40px;text-transform:uppercase;letter-spacing:1px}}
.m{{font-weight:800;font-size:84px;line-height:1.05;letter-spacing:-1.5px;margin-top:10px}}
.h{{color:#ffb000;font-weight:800;font-size:250px;line-height:1;letter-spacing:-8px;margin-top:28px}}
.tv{{display:inline-block;align-self:flex-start;background:#1b1f27;border:2px solid #2c313c;color:#fff;font-weight:700;font-size:50px;padding:16px 28px;border-radius:18px;margin-top:26px}}
.nota{{color:#d6dae2;font-weight:600;font-size:44px;margin-top:26px}}
.q{{font-weight:800;font-size:112px;line-height:1.04;letter-spacing:-2px}}
.ic svg{{width:170px;height:170px}} .end{{font-weight:800;font-size:64px;line-height:1.18;margin-top:36px}} .end .y{{font-size:72px}} .y{{color:#ffb000}}
@keyframes in{{from{{opacity:0;transform:translateY(24px)}}to{{opacity:1;transform:none}}}}
@keyframes out{{to{{opacity:0}}}}
@keyframes up{{from{{opacity:0;transform:translateY(40px)}}to{{opacity:1;transform:none}}}}
@keyframes pop{{0%{{opacity:0;transform:scale(.7)}}70%{{transform:scale(1.04)}}100%{{opacity:1;transform:none}}}}
</style></head><body><div class="tag">{serie} <b>· {e(d.get("fecha"))}</b></div>{''.join(parts)}</body></html>'''

async def main(src, out):
    d = json.load(open(src))
    total, doc = build(d)
    tmp = tempfile.mkdtemp(); fr = os.path.join(tmp, 'f'); os.makedirs(fr)
    hp = os.path.join(tmp, 'p.html'); open(hp, 'w').write(doc)
    n = int(total * FPS)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.goto('file://' + hp); await pg.wait_for_timeout(600)
        await pg.evaluate("document.getAnimations().forEach(a=>a.pause())")
        for i in range(n):
            await pg.evaluate(f"document.getAnimations().forEach(a=>a.currentTime={i*1000/FPS})")
            await pg.screenshot(path=os.path.join(fr, f'{i:04d}.png'))
        await b.close()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(fr, '%04d.png'),
                    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', out], check=True)
    shutil.rmtree(tmp)
    print(out, f'{total:.1f}s', n, 'cuadros')

if __name__ == '__main__':
    asyncio.run(main(sys.argv[1], sys.argv[2]))
