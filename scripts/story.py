# Historias de Instagram 1080x1920 (zonas seguras: nada en los 260 px de arriba ni en los 380 de abajo).
# Uso: python3 scripts/story.py datos.json salida.png
# tipo "agenda": {"tipo":"agenda","titulo":"Hoy domingo","sub":"hora argentina","eventos":[{"hora","comp","match","tv","nota","dep"}]} (comp y dep opcionales: con comp se muestra el símbolo del deporte y la competencia)
# tipo "destacado": {"tipo":"destacado","comp":"FINAL · ...","titulo":"...","sub":"...","hora":"14:00","hora_nota":"hora argentina","tv":"...","dato":"..."}
# tipo "doble": {"tipo":"doble","comp":"...","titulo":"...","sub":"...","tv":"...","filas":[{"hora","quien"}]}
import asyncio, json, sys, os, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from deportes import icono
from playwright.async_api import async_playwright
e = lambda s: html.escape(s or '')
ICON = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icon.svg')).read().replace('<rect width="32" height="32" fill="#0f1115"/>', '')
CSS = '''*{margin:0;box-sizing:border-box}
body{width:1080px;height:1920px;background:#0f1115;color:#fff;font-family:Montserrat;position:relative;overflow:hidden}
.w{position:absolute;left:88px;right:88px;top:330px}
.foot{position:absolute;left:0;right:0;top:1440px;display:flex;justify-content:center;align-items:center;gap:22px;font-weight:800;font-size:40px}
.foot svg{width:52px;height:52px}
.k{color:#ffb000;font-weight:800;font-size:40px;letter-spacing:2px;text-transform:uppercase}
.g{color:#9aa0aa;font-weight:600;font-size:40px}
h1{font-weight:800;font-size:132px;letter-spacing:-4px;line-height:1}
h2{font-weight:800;font-size:96px;letter-spacing:-2.5px;line-height:1.02;margin-top:14px}
.r{display:grid;grid-template-columns:232px 1fr;align-items:center;margin-top:44px}
.h{color:#ffb000;font-weight:800;font-size:68px;letter-spacing:-2px}
.m{font-weight:800;font-size:46px;letter-spacing:-.5px;line-height:1.08}
.c{color:#9aa0aa;font-weight:700;font-size:26px;text-transform:uppercase;letter-spacing:1.5px;margin-bottom:4px}.c span{font-size:1.45em;vertical-align:-.12em;margin-right:6px}
.cc h1{font-size:116px}.cc .r{margin-top:26px}.cc .h{font-size:58px}.cc .m{font-size:42px}.cc .t{font-size:29px;margin-top:2px}.cc .c{font-size:22px;margin-bottom:2px}.cc .foot{top:1480px}
.t{color:#9aa0aa;font-weight:600;font-size:34px;margin-top:4px}
.big{color:#ffb000;font-weight:800;font-size:260px;line-height:1;letter-spacing:-9px;margin-top:34px}
.chip{display:inline-block;background:#181c24;border:2px solid #272c37;border-radius:20px;padding:20px 38px;font-weight:800;font-size:46px;margin-top:36px}
.dato{border-left:8px solid #ffb000;padding-left:34px;margin-top:64px;color:#d6dae2;font-weight:600;font-size:42px;line-height:1.28}'''
def build(d):
    t = d['tipo']
    if t == 'agenda':
        rows = ''.join(f'<div class="r"><div class="h">{e(x["hora"])}</div><div>{(f"<div class=c><span>{icono(x).strip()}</span>{e(x.get('comp'))}</div>") if (x.get('comp') or x.get('dep')) else ''}<div class="m">{e(x["match"])}</div><div class="t">{e(x["tv"])}{" · "+e(x["nota"]) if x.get("nota") else ""}</div></div></div>' for x in d['eventos'])
        body = f'<h1>{e(d["titulo"])}</h1><div class="g" style="margin-top:14px">{e(d["sub"])}</div>{rows}'
    elif t == 'destacado':
        body = (f'<div class="k">{e(d["comp"])}</div><h2>{e(d["titulo"])}</h2><div class="g" style="margin-top:18px">{e(d["sub"])}</div>'
                f'<div class="big">{e(d["hora"])}</div><div class="g" style="margin-top:22px">{e(d["hora_nota"])}</div><div class="chip">{e(d["tv"])}</div>'
                + (f'<div class="dato">{e(d["dato"])}</div>' if d.get('dato') else '')
                + (f'<div style="position:absolute;left:0;right:0;top:1010px;text-align:center;color:#9aa0aa;font-weight:600;font-size:30px">{e(d["pie"])}</div>' if d.get('pie') else ''))
    else:
        rows = ''.join(f'<div class="r" style="margin-top:70px;grid-template-columns:330px 1fr"><div class="h" style="font-size:120px">{e(x["hora"])}</div><div class="m" style="font-size:64px">{e(x["quien"])}</div></div>' for x in d['filas'])
        body = f'<div style="margin-top:130px"><div class="k">{e(d["comp"])}</div><h2>{e(d["titulo"])}</h2><div class="g" style="margin-top:18px">{e(d["sub"])} · hora argentina</div>{rows}<div class="chip" style="margin-top:80px">{e(d["tv"])}</div></div>'
    cc = ' class="cc"' if t == 'agenda' and any(x.get('comp') or x.get('dep') for x in d['eventos']) else ''
    return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body{cc}><div class="w">{body}</div><div class="foot">{ICON}butacadeportes.com</div></body></html>'
async def main(src, out):
    d = json.load(open(src))
    if d.get('tipo') == 'agenda' and len(d['eventos']) > 6: sys.exit('story.py: máximo 6 partidos en la historia de agenda (con 7 se pisa con el pie). Elegí los 6 más fuertes.')
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.set_content(build(d)); await pg.wait_for_timeout(800)
        await pg.screenshot(path=out); await b.close()
    print(out)
if __name__ == '__main__': asyncio.run(main(sys.argv[1], sys.argv[2]))
