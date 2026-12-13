# Posteo de Instagram 1080x1350: "Hoy <día>" (agenda) o "Argentinos hoy" (mismo estilo que los posteos anteriores).
# Uso: python3 scripts/post.py datos.json salida.png
# datos.json: {"tipo": "agenda"|"arg", "titulo": "Hoy viernes", "sub": "11 de diciembre · hora argentina",
#  "eventos": [{"hora": "17:00", "comp": "LaLiga", "match": "Elche – Sevilla", "tv": "Disney+ Premium", "nota": "hora aprox."}]}
# En "arg": "comp" es "Competencia · Partido" y "match" son los argentinos.
import asyncio, json, sys, os, html
from playwright.async_api import async_playwright
DEP = {'futbol': '⚽ ', 'padel': '🎾 ', 'tenis': '🎾 ', 'rugby': '🏉 ', 'basquet': '🏀 ', 'hockey': '🏑 ', 'f1': '🏎️ ', 'nfl': '🏈 '}   # "dep" opcional en cada evento
e = lambda s: html.escape(s or '')
ICON = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icon.svg')).read() \
    .replace('<rect width="32" height="32" fill="#0f1115"/>', '')
FLAG = '<svg viewBox="0 0 9 6" class="fl"><rect width="9" height="6" fill="#74acdf"/><rect y="2" width="9" height="2" fill="#fff"/><circle cx="4.5" cy="3" r=".55" fill="#f6b40e"/></svg>'

def build(d):
    arg = d.get('tipo') == 'arg'; evs = d['eventos']
    n = len(evs); big = 1 if n <= 5 else (0.88 if n == 6 else 0.78)
    rows = ''
    for ev in evs:
        nota = f' · <span class="no">{e(ev["nota"])}</span>' if ev.get('nota') else ''
        if arg:
            rows += f'<div class="ra"><div class="c">{('<span style="font-size:1.45em;vertical-align:-.12em">'+DEP[ev['dep']]+'</span>') if ev.get('dep') in DEP else ''}{e(ev["comp"])}</div><div class="m">{e(ev["match"])}</div><div class="t"><span class="y">{e(ev["hora"])}</span>{" · "+e(ev["tv"]) if ev.get("tv") else ""}{nota}</div></div>'
        else:
            rows += f'<div class="r"><div class="h">{e(ev["hora"])}</div><div><div class="c">{('<span style="font-size:1.45em;vertical-align:-.12em">'+DEP[ev['dep']]+'</span>') if ev.get('dep') in DEP else ''}{e(ev["comp"])}</div><div class="m">{e(ev["match"])}</div><div class="t">{e(ev.get("tv") or "")}{nota if ev.get("tv") else nota[3:]}</div></div></div>'
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>
*{{margin:0;box-sizing:border-box}}
body{{width:1080px;height:1350px;background:#0f1115;color:#fff;font-family:Montserrat;padding:80px 80px 0;position:relative;--k:{big}}}
h1{{font-weight:800;font-size:{94 if arg else 108}px;white-space:nowrap;letter-spacing:-3px;line-height:1;display:flex;align-items:center;gap:26px}}
.fl{{width:96px;height:64px;border-radius:8px;flex:none}}
.sub{{color:#9aa0aa;font-weight:600;font-size:34px;margin-top:24px}}
.list{{margin-top:calc(46px*var(--k))}}
.r{{display:grid;grid-template-columns:210px 1fr;align-items:center;margin-bottom:calc(30px*var(--k))}}
.ra{{margin-bottom:calc(34px*var(--k))}}
.h{{color:#ffb000;font-weight:800;font-size:calc(50px*var(--k));letter-spacing:-1px}}
.c{{color:#9aa0aa;font-weight:700;font-size:calc(25px*var(--k));text-transform:uppercase;letter-spacing:1.5px}}
.m{{font-weight:800;font-size:calc(42px*var(--k));letter-spacing:-.5px;margin-top:4px;line-height:1.1}}
.t{{color:#d6dae2;font-weight:600;font-size:calc(30px*var(--k));margin-top:6px}} .y{{color:#ffb000;font-weight:800}} .no{{color:#9aa0aa}}
.foot{{position:absolute;left:80px;right:80px;bottom:70px;display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:34px}}
.foot .b{{display:flex;align-items:center;gap:22px}} .foot svg{{width:44px;height:44px}} .foot .tg{{color:#ffb000;font-weight:700;font-size:32px}}
</style></head><body><h1>{e(d["titulo"])}{FLAG if arg else ""}</h1><div class="sub">{e(d["sub"])}</div><div class="list">{rows}</div>
<div class="foot"><div class="b">{ICON}butacadeportes.com</div><div class="tg">Qué ver, cuándo y dónde</div></div></body></html>'''

async def main(src, out):
    d = json.load(open(src))
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1080, 'height': 1350})
        await pg.set_content(build(d)); await pg.wait_for_timeout(800)
        await pg.screenshot(path=out); await b.close()
    print(out)

if __name__ == '__main__':
    asyncio.run(main(sys.argv[1], sys.argv[2]))
