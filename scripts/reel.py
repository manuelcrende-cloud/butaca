# Reel "El finde en Butaca" (1080x1920, 30 fps, ~13 s), cuadro por cuadro: sin trabas.
# Uso: python3 scripts/reel.py datos.json salida.mp4
# datos.json: {"sat":{"title":"Sábado","date":"5 de diciembre","events":[{"hora":"09:30","comp":"Premier League","match":"Chelsea – Liverpool","tv":"ESPN · Disney+"}, ...]},
#              "sun":{...mismo formato...}}   (hasta 4 eventos por día)
# Opcional: "intro" (título de la portada, ej. "La semana" o "Noche de Champions") y "sub" (bajada). Las dos escenas de
# eventos son "sat" y "sun" aunque no sean sábado y domingo (ej. martes y miércoles: title "Martes" / "Miércoles").
# En vez de grabar la pantalla (que en headless da 5-8 cuadros por segundo), pausa las animaciones CSS
# y saca una captura por cuadro moviendo el reloj de las animaciones; después ffmpeg arma el MP4.
import asyncio, json, sys, os, html, tempfile, subprocess, shutil
from playwright.async_api import async_playwright

FPS = 30
S1, S2, S3, S4 = 2.4, 4.2, 4.2, 2.6           # duración de cada escena (segundos)
T2, T3, T4 = S1, S1 + S2, S1 + S2 + S3         # inicio de cada escena
TOTAL = S1 + S2 + S3 + S4
FADE = 0.35
ICON = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icon.svg')).read() \
    .replace('<rect width="32" height="32" fill="#0f1115"/>', '')
e = html.escape

def scene(start, dur, inner, cls=''):
    # entra con fade + leve subida, sale con fade (la última no sale)
    out = '' if start + dur >= TOTAL - 0.01 else f', out {FADE}s ease-in {start+dur-FADE:.2f}s forwards'
    return f'<section class="sc {cls}" style="animation: in {FADE}s ease-out {start:.2f}s both{out}">{inner}</section>'

def day(d, start):
    rows = ''
    for i, ev in enumerate(d['events'][:4]):
        delay = start + 0.35 + i * 0.28
        rows += f'''<div class="row" style="animation: up .55s cubic-bezier(.2,.8,.2,1) {delay:.2f}s both">
          <div class="h{' hl' if len(ev['hora'])>5 else ''}">{e(ev["hora"]).replace(' ','<br>',1) if len(ev['hora'])>5 else e(ev["hora"])}</div><div><div class="c">{e(ev["comp"])}</div><div class="m">{e(ev["match"])}</div><div class="tv">{e(ev.get("tv") or "")}</div></div></div>'''
    return f'<h2>{e(d["title"])}</h2><div class="dt">{e(d["date"])} · hora argentina</div><div class="rows">{rows}</div>'

def page(data):
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>
*{{margin:0;box-sizing:border-box}}
body{{width:1080px;height:1920px;background:#0f1115;color:#fff;font-family:Montserrat;overflow:hidden;position:relative}}
.sc{{position:absolute;inset:0;padding:300px 88px 400px;display:flex;flex-direction:column}}
.s1{{justify-content:center}} .s4{{justify-content:center;align-items:center;text-align:center}}
h1{{font-weight:800;font-size:150px;line-height:1.0;letter-spacing:-3px}} .y{{color:#ffb000}}
.sub{{margin-top:36px;font-size:44px;color:#9aa0aa;font-weight:600;line-height:1.3}}
h2{{font-weight:800;font-size:120px;letter-spacing:-2px;line-height:1;text-transform:uppercase}} .dt{{margin-top:18px;font-size:40px;color:#9aa0aa;font-weight:600}}
.rows{{margin-top:44px}}
.row{{display:flex;align-items:center;gap:40px;padding:32px 0;border-top:2px solid #262a33}}
.row:last-child{{border-bottom:2px solid #262a33}}
.h{{color:#ffb000;font-weight:800;font-size:76px;width:250px;flex:none;letter-spacing:-1px}} .h.hl{{font-size:64px;line-height:1.02}}
.c{{color:#9aa0aa;font-weight:700;font-size:26px;letter-spacing:3px;text-transform:uppercase}}
.m{{font-weight:800;font-size:50px;line-height:1.1;margin-top:4px}} .tv{{color:#c9ccd3;font-size:32px;margin-top:6px;font-weight:500}}
.ic svg{{width:240px;height:240px}} .url{{margin-top:44px;font-weight:800;font-size:64px}} .tag{{margin-top:18px;color:#ffb000;font-weight:800;font-size:48px}}
@keyframes in{{from{{opacity:0;transform:translateY(40px)}}to{{opacity:1;transform:none}}}}
@keyframes out{{from{{opacity:1}}to{{opacity:0}}}}
@keyframes up{{from{{opacity:0;transform:translateY(120px)}}to{{opacity:1;transform:none}}}}
@keyframes pop{{0%{{transform:scale(.6);opacity:0}}70%{{transform:scale(1.06);opacity:1}}100%{{transform:scale(1)}}}}
</style></head><body>
{scene(0, S1, f'<h1>{e(data.get("intro", "El finde"))}<br>en <span class="y">Butaca</span></h1><div class="sub">{e(data.get("sub", "Lo que no te podés perder"))}<br>· hora argentina</div>', 's1')}
{scene(T2, S2, day(data['sat'], T2))}
{scene(T3, S3, day(data['sun'], T3))}
{scene(T4, S4, f'<div class="ic" style="animation: pop .6s ease-out {T4+0.1:.2f}s both">{ICON}</div><div class="url">butacadeportes.com</div><div class="tag">Qué ver, cuándo y dónde</div>', 's4')}
</body></html>'''

async def main(src, out):
    data = json.load(open(src))
    tmp = tempfile.mkdtemp(); fr = os.path.join(tmp, 'f'); os.makedirs(fr)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.set_content(page(data)); await pg.wait_for_timeout(500)
        await pg.evaluate("document.getAnimations().forEach(a=>a.pause())")
        n = int(round(TOTAL * FPS))
        for i in range(n):
            await pg.evaluate(f"document.getAnimations().forEach(a=>a.currentTime={i*1000/FPS})")
            await pg.screenshot(path=os.path.join(fr, f'{i:04d}.png'))
        await b.close()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(fr, '%04d.png'),
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
    shutil.rmtree(tmp)
    print(out, f'{TOTAL:.1f}s', n, 'cuadros')

if __name__ == '__main__':
    asyncio.run(main(sys.argv[1], sys.argv[2]))
