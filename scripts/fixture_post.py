# Carrusel (1080x1350) e historia (1080x1920) del fixture del Apertura: los cinco grandes. Datos: data/argentina-2027.json
# Uso: python3 scripts/fixture_post.py carpeta_salida prefijo pagina_torneo-apertura.html
import asyncio, json, sys, os, html, base64
from playwright.async_api import async_playwright
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
J = json.load(open(R + '/data/argentina-2027.json')); e = html.escape
ICON = open(R + '/icon.svg').read().replace('<rect width="32" height="32" fill="#0f1115"/>', '')
CL = [('Boca Juniors', 'Boca', 'River Plate'), ('River Plate', 'River', 'Boca Juniors'), ('Racing Club', 'Racing', 'Independiente'), ('Independiente', 'Independiente', 'Racing Club'), ('San Lorenzo', 'San Lorenzo', 'Huracán')]
S = {'Boca Juniors': 'Boca', 'River Plate': 'River', 'Racing Club': 'Racing', 'Gimnasia La Plata': 'Gimnasia (LP)', 'Estudiantes de La Plata': 'Estudiantes', 'Defensores (Villa Ramallo)': 'Defensores (V. Ramallo)', 'Sol de América (Formosa)': 'Sol de América', 'Kimberley (Mar del Plata)': 'Kimberley'}
s = lambda n: S.get(n, n); dm = lambda d: f'{int(d[8:])}/{int(d[5:7])}'
BASE = '''*{margin:0;box-sizing:border-box}body{width:1080px;background:#0f1115;color:#fff;font-family:Montserrat;position:relative;overflow:hidden}
.k{color:#ffb000;font-weight:800;font-size:33px;letter-spacing:.5px}.g{color:#9aa0aa;font-weight:600}
.foot{position:absolute;left:80px;right:80px;bottom:70px;display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:34px}
.foot .b{display:flex;align-items:center;gap:22px}.foot svg{width:44px;height:44px}.foot .tg{color:#ffb000;font-weight:700;font-size:32px}
h1{font-weight:800;letter-spacing:-4px;line-height:1.03}'''
FOOT = f'<div class="foot"><div class="b">{ICON}butacadeportes.com</div><div class="tg">Qué ver, cuándo y dónde</div></div>'
page = lambda css, b, h=1350: f'<!doctype html><meta charset="utf-8"><style>{BASE}body{{height:{h}px}}{css}</style><body>{b}</body>'
def slides():
    out = [page('.w{padding:122px 80px}', f'<div class="w"><div class="k">TORNEO APERTURA 2027</div><h1 style="font-size:124px;margin-top:150px">Ya está el<br>fixture.</h1><div class="g" style="font-size:46px;line-height:1.25;margin-top:70px">El debut, el clásico y el rival<br>de Copa Argentina de los<br>cinco grandes.</div><div class="k" style="font-size:44px;margin-top:110px">Deslizá →</div></div>{FOOT}')]
    for t, n, riv in CL:
        ms = [(i + 1, d, m) for i, (d, l) in enumerate(J['apertura']) for m in l if t in m]
        loc = lambda m: 'de local' if m[0] == t else 'de visitante'; op = lambda m: m[1] if m[0] == t else m[0]
        deb = ms[0]; cla = next(x for x in ms if riv in x[2]); cop = next(c for c in J['copa'] if t in c)
        rows = [('DEBUT', op(deb[2]), f'Fecha 1 · finde del {dm(deb[1])} · {loc(deb[2])}'), ('CLÁSICO', op(cla[2]), f'Fecha {cla[0]} · finde del {dm(cla[1])} · {loc(cla[2])}'), ('COPA ARGENTINA', op(cop), '32avos de final · fecha y sede a confirmar')]
        out.append(page('.w{padding:122px 80px}.r{margin-top:62px}.m{font-weight:800;font-size:62px;letter-spacing:-1.5px;margin-top:8px;line-height:1.05}.t{font-size:34px;margin-top:12px}.r .k{font-size:29px;letter-spacing:1.5px}',
            f'<div class="w"><div class="g" style="font-size:33px;font-weight:700">Apertura 2027</div><h1 style="font-size:122px;margin-top:20px">{e(n)}</h1>' + ''.join(f'<div class="r"><div class="k">{a}</div><div class="m">vs {e(s(b))}</div><div class="t g">{e(c)}</div></div>' for a, b, c in rows) + f'</div>{FOOT}'))
    out.append(page('.w{padding:122px 80px}', f'<div class="w"><div class="k">LAS 15 FECHAS</div><h1 style="font-size:108px;margin-top:150px">¿Y tu equipo?</h1><div class="g" style="font-size:46px;line-height:1.28;margin-top:60px">El fixture completo de los<br>30 equipos y los 32 cruces<br>de Copa Argentina.</div><div style="font-weight:800;font-size:52px;line-height:1.2;margin-top:90px">Entrá a<br><span style="color:#ffb000">butacadeportes.com</span></div><div class="g" style="font-size:36px;margin-top:22px">Link en la bio</div></div>{FOOT}'))
    return out
async def main(o, pre, src):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
        c = await b.new_page(viewport={'width': 400, 'height': 600}, device_scale_factor=2); await c.set_content(open(src).read()); await c.wait_for_timeout(500); shot = base64.b64encode(await c.screenshot()).decode()
        pg = await b.new_page(viewport={'width': 1080, 'height': 1350})
        for i, h in enumerate(slides(), 1): await pg.set_content(h); await pg.wait_for_timeout(400); await pg.screenshot(path=f'{o}/{pre}-fixture-{i}.png')
        await pg.set_viewport_size({'width': 1080, 'height': 1920})
        await pg.set_content(page('.w{position:absolute;left:88px;right:88px;top:300px}img{position:absolute;left:290px;top:660px;width:500px;height:750px;border:9px solid #272c37;border-radius:50px}', f'<div class="w"><div class="k" style="font-size:40px;letter-spacing:2px">TORNEO APERTURA 2027</div><h1 style="font-size:96px;letter-spacing:-3px;margin-top:16px">Ya está listo<br>el fixture.</h1><div class="g" style="font-size:36px;margin-top:20px">Buscá a tu equipo, fecha por fecha</div></div><img src="data:image/png;base64,{shot}"><div class="k" style="position:absolute;left:0;right:0;top:1450px;text-align:center;font-size:46px">Entrá a butacadeportes.com</div>', 1920))
        await pg.wait_for_timeout(500); await pg.screenshot(path=f'{o}/{pre}-story-fixture.png'); await b.close()
asyncio.run(main(*sys.argv[1:4]))
