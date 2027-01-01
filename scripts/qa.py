# Revisión diaria completa de butacadeportes.com, como un usuario que toca todo.
# Uso: python scripts/qa.py [URL]   (por defecto https://butacadeportes.com)
# Deja qa/report.md, qa/report.json y capturas en qa/shots/. No falla el job: el reporte lo revisa una persona (o Claude).
import asyncio, datetime, json, sys, re, time, pathlib, urllib.request
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://butacadeportes.com'
OUT = pathlib.Path('qa'); SH = OUT / 'shots'; SH.mkdir(parents=True, exist_ok=True)
OFF = {'golf|LIV Golf', 'motor|IndyCar'}
R = {'url': URL, 'at': time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime()), 'ok': [], 'bad': [], 'warn': [], 'shots': []}
ok = lambda m: R['ok'].append(m)
bad = lambda m: R['bad'].append(m)
warn = lambda m: R['warn'].append(m)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def get(u, timeout=20):
    req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 ButacaQA'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return r.status, r.read().decode('utf-8', 'replace')

async def shot(pg, name):
    f = SH / (slug(name) + '.png'); await pg.screenshot(path=str(f)); R['shots'].append(f.name)

async def main_text(pg):
    return await pg.evaluate("(document.querySelector('main')||document.body).innerText")

async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, timezone_id='America/Argentina/Buenos_Aires', locale='es-AR')
        pg = await ctx.new_page(); errs, fails = [], []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('requestfailed', lambda r: fails.append(r.url[:120]) if 'butacadeportes' in r.url else None)
        espn = []
        pg.on('request', lambda r: espn.append(r.url) if (r.url.split('/')[2].endswith('espn.com')) else None)
        pg.on('response', lambda r: fails.append(f'{r.status} {r.url[:120]}') if ('butacadeportes' in r.url and r.status >= 500) else None)
        await pg.add_init_script("window.open=u=>{window.__opened=u};try{delete navigator.share}catch(e){}")

        # 1. Carga
        t0 = time.time()
        try:
            await pg.goto(URL, wait_until='domcontentloaded', timeout=30000)
            await pg.wait_for_selector('details.ev, .ev, #list', timeout=20000)
            ok(f'Carga inicial en {time.time()-t0:.1f}s')
        except Exception as e:
            bad(f'La página no cargó: {e}'); await shot(pg, '00-carga'); return
        await pg.wait_for_timeout(9000)
        await shot(pg, '01-home')
        txt = await main_text(pg)
        if 'Cargando' in txt: bad('Home: quedó "Cargando…" después de 10 s')
        n = await pg.evaluate("document.querySelectorAll('details.ev').length"); (ok if n else bad)(f'Home: {n} eventos en el día')

        # 2. Primera visita: "¿Qué equipos o deportistas seguís?"
        try:
            await pg.wait_for_selector('#onb', timeout=15000)
            await pg.fill('#onbq', 'Colapinto'); await pg.wait_for_timeout(400)
            c = await pg.query_selector('[data-onb="Franco Colapinto"]')
            if c: await c.click()
            await shot(pg, '02-primera-visita'); await pg.click('#onbok'); await pg.wait_for_timeout(800)
            favs = await pg.evaluate("(JSON.parse(localStorage.getItem('ag-prefs')||'{}').favs)||[]")
            (ok if 'Franco Colapinto' in favs else bad)(f'Primera visita: elegir Colapinto → favoritos {favs}')
        except Exception as e:
            bad(f'Primera visita: no apareció o no funcionó ({str(e)[:80]})')

        # 3. Días
        days = await pg.evaluate("[...document.querySelectorAll('#days [data-day]')].map(x=>x.dataset.day)")
        for d in days:
            # el aviso "¿Te avisamos cuando jueguen?" es un modal real: se cierra como lo haría un usuario
            try:
                for _ in range(4):
                    btn = await pg.query_selector('#pof #aonok, #pof #pofno')
                    if not btn: break
                    await btn.click(timeout=3000); await pg.wait_for_timeout(700)
            except Exception: pass
            await pg.click(f'#days [data-day="{d}"]'); await pg.wait_for_timeout(1500)
            t = await main_text(pg); k = await pg.evaluate("document.querySelectorAll('details.ev').length")
            if 'Cargando' in t: await pg.wait_for_timeout(3000); t = await main_text(pg)
            if 'Cargando' in t: bad(f'Día {d}: quedó cargando')
            elif not k: warn(f'Día {d}: sin eventos')
            if 'resultado sin cargar' in t: bad(f'Día {d}: hay eventos con "resultado sin cargar" (quedaron colgados sin resultado)')
            # Partidos sin canal (columna "Dónde verlo" en "—"), por torneo
            sin = await pg.evaluate("(()=>{const m={};document.querySelectorAll('details.ev').forEach(d=>{const t=(d.querySelector('.tvq')||{}).innerText||'';if(t.trim()==='—'||!t.trim()){const g=d.closest('.grp');const n=((g&&g.querySelector('.gh b, .gh a span'))||{}).innerText||'?';m[n]=(m[n]||0)+1}});return m})()")
            if sin: warn(f'Día {d}: partidos sin canal — ' + ', '.join(f'{n} ({c})' for n, c in sin.items()))
        ok(f'Días revisados: {len(days)}')
        today = await pg.evaluate("(document.querySelector('#days [data-day][aria-pressed]')||{}).dataset?.day")
        hoy = await pg.query_selector('#showhoy');
        if hoy and await hoy.is_visible(): await hoy.click()
        elif days: await pg.click(f'#days [data-day="{days[min(2, len(days)-1)]}"]')
        await pg.wait_for_timeout(1000)

        # 4. Filtros de deporte
        sps = await pg.evaluate("[...document.querySelectorAll('#sports [data-s]')].map(x=>x.dataset.s)")
        for s in sps:
            try:
                await pg.click(f'#sports [data-s="{s}"]', timeout=4000); await pg.wait_for_timeout(700)
                if 'Cargando' in await main_text(pg): bad(f'Filtro {s}: quedó cargando')
            except Exception as e: bad(f'Filtro {s}: no se pudo tocar ({str(e)[:60]})')
        await pg.click('#sports [data-s="all"]'); await pg.wait_for_timeout(600)
        ok(f'Filtros de deporte revisados: {len(sps)}')

        # 5. Detalle de partidos + botones
        det = await pg.evaluate("document.querySelectorAll('details.ev').length")
        for i in range(min(det, 12)):
            await pg.evaluate(f"(()=>{{const d=document.querySelectorAll('details.ev')[{i}];d.open=true;d.scrollIntoView()}})()")
            await pg.wait_for_timeout(150)
        await shot(pg, '03-detalles')
        sh = await pg.query_selector('details.ev[open] [data-share]')
        if sh:
            await sh.click(); await pg.wait_for_timeout(300)
            u = await pg.evaluate('window.__opened||""')
            (ok if 'wa.me' in u and 'butacadeportes.com' in u else bad)(f'Compartir: {u[:110] or "no abrió nada"}')
        else: bad('Compartir: no hay botón en el detalle')
        links = await pg.evaluate("[...document.querySelectorAll('.dvl a')].map(a=>a.getAttribute('href'))")
        (ok if links else warn)(f'Links "dónde ver" en detalles: {len(links)}')

        # 6. Torneos: cada uno, con sus pestañas (fixture, posiciones, etc.)
        keys = await pg.evaluate("[...new Set(window.__bt.COMPS.map(window.__bt.tkey))]")
        # PGA y LPGA: entre diciembre y el primer torneo del año no hay tabla en juego, solo calendario (es normal)
        hoy = datetime.datetime.now(datetime.timezone.utc); entre_temporadas = hoy.month == 12 or (hoy.month, hoy.day) <= (2, 4)
        top = 0
        for k in keys:
            if k in OFF: continue
            await pg.evaluate(f"window.__bt.go({json.dumps(k)},'')"); await pg.wait_for_timeout(700)
            t = await main_text(pg)
            if 'Cargando' in t: await pg.wait_for_timeout(2500); t = await main_text(pg)
            if 'Cargando' in t: bad(f'{k}: quedó cargando'); continue
            tabs = await pg.evaluate("[...document.querySelectorAll('[data-tabv]')].filter(b=>!b.disabled).map(b=>[b.dataset.tabv,b.innerText.trim()])")
            empty = 'No hay actividad programada' in t
            for tv, lbl in tabs:
                try:
                    await pg.click(f'[data-tabv="{tv}"]', timeout=15000); await pg.wait_for_timeout(600)
                except Exception as e:
                    # Una pestaña colgada no corta toda la revisión: se anota y se recarga la página
                    bad(f'{k} · {lbl}: la pestaña no responde (página colgada o lenta: {str(e).splitlines()[0][:80]})')
                    try: await pg.reload(timeout=30000); await pg.wait_for_timeout(3000)
                    except Exception: pass
                    break
                if re.search(r'posici|tabla|ranking|campeonato', lbl, re.I):
                    rows = await pg.evaluate("document.querySelectorAll('main table tr, main .tbl tr, main [class*=stand] tr').length")
                    if rows < 3: bad(f'{k} · {lbl}: tabla vacía o rota ({rows} filas)')
                    elif top < 18: await shot(pg, f'tabla-{k}'); top += 1
                elif re.search(r'cuadro', lbl, re.I):
                    tt = await main_text(pg)
                    if len(tt) < 150 or 'Cargando' in tt: bad(f'{k} · {lbl}: cuadro vacío')
                    elif top < 18: await shot(pg, f'cuadro-{k}'); top += 1
            if empty and not tabs: bad(f'{k}: sin partidos ni tabla')
            # Toda liga o copa tiene que tener algo más que el fixture (posiciones, zonas, cuadro, ranking…)
            if len(tabs) <= 1 and not re.search(r'Amistosos|UFC|PFL|TC2000|LIV|Turismo|Natación|Trofeo de Campeones|United Cup|DP World Tour', k) and not (k in ('golf|PGA Tour', 'golf|LPGA') and entre_temporadas): bad(f'{k}: solo tiene fixture/calendario (faltan posiciones, cuadro o ranking)')
        ok(f'Torneos revisados: {len(keys)}')

        # 7. Menú lateral: cada sección
        await pg.evaluate("window.__bt.go('agenda','')"); await pg.wait_for_timeout(500)
        mb = await pg.query_selector('#menu')
        if mb and await mb.is_visible():
            await mb.click(); await pg.wait_for_timeout(600); await shot(pg, '04-menu')
            gos = await pg.evaluate("[...document.querySelectorAll('#side [data-go]')].map(x=>x.dataset.go)")
            for g in gos:
                try:
                    if not await pg.is_visible('#side'): await mb.click(); await pg.wait_for_timeout(500)
                    await pg.click(f'#side [data-go="{g}"]', timeout=3000); await pg.wait_for_timeout(700)
                    if 'Cargando' in await main_text(pg): bad(f'Menú {g}: quedó cargando')
                except Exception as e: bad(f'Menú {g}: no se pudo tocar ({str(e)[:60]})')
            ok(f'Secciones del menú revisadas: {len(gos)}')
        else: bad('Menú: no se encontró el botón')

        # 8. Buscador (ex Profe)
        try:
            await pg.evaluate("window.__bt.go('agenda','')"); await pg.wait_for_timeout(400)
            for i, q in enumerate(['Colapinto', 'San Lorenzo', '¿Qué hay esta noche?']):
                if i == 0: await pg.fill('#sbq', q); await pg.press('#sbq', 'Enter')
                else: await pg.fill('#aski', q); await pg.press('#aski', 'Enter')
                await pg.wait_for_timeout(1200)
                a = (await pg.evaluate("(()=>{const q=document.querySelectorAll('#asko .qa');return q.length?q[q.length-1].innerText:''})()")).strip()
                a = a.split('\n', 1)[-1].strip().replace('\n', ' ')
                if not a or re.search(r'no entend|no encontr', a, re.I): warn(f'Buscador "{q}": respuesta floja → {a[:120]}')
                else: ok(f'Buscador "{q}" → {a[:120]}')
            await shot(pg, '05-buscador')
            x = await pg.query_selector('#askx');
            if x: await x.click()
        except Exception as e: bad(f'Buscador: no funcionó ({str(e)[:80]})')

        # 9. Ojo (sin spoilers) y personalizar
        for sel, name in [('#spoil', 'Sin spoilers'), ('#open', 'Personalizar')]:
            try:
                await pg.click(sel, timeout=3000); await pg.wait_for_timeout(500); await shot(pg, f'06-{name}')
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
                if sel == '#spoil': await pg.click(sel); await pg.wait_for_timeout(300)
                ok(f'{name}: abre')
            except Exception as e: bad(f'{name}: no se pudo tocar ({str(e)[:60]})')

        if errs: bad('Errores de JavaScript: ' + ' | '.join(sorted(set(errs))[:6]))
        else: ok('Sin errores de JavaScript')
        if fails: warn('Pedidos fallidos a nuestros dominios: ' + ' | '.join(sorted(set(fails))[:6]))
        if espn: bad(f'El navegador le pidió datos directo a ESPN ({len(espn)} pedidos), ej: {espn[0][:100]}')
        else: ok('El navegador no le pide nada directo a ESPN')
        # 9. México: canales de hoy y los próximos 2 días (la región que más falta completar)
        try:
            cm = await b.new_context(viewport={'width': 1300, 'height': 900}, timezone_id='America/Mexico_City', locale='es-MX'); pm = await cm.new_page()
            await pm.add_init_script("localStorage.setItem('bt-onb','1');localStorage.setItem('bt-favtoday','x')")
            await pm.goto(URL, wait_until='domcontentloaded', timeout=30000); await pm.wait_for_timeout(9000)
            dd = await pm.evaluate("[...document.querySelectorAll('#days [data-day]')].map(x=>x.dataset.day)")
            i0 = dd.index(await pm.evaluate("(document.querySelector('#days [data-day][aria-pressed=true]')||document.querySelector('#days .on')||{}).dataset?.day")) if dd else 0
            for d in dd[i0:i0 + 3]:
                await pm.click(f'#days [data-day="{d}"]'); await pm.wait_for_timeout(1500)
                sin = await pm.evaluate("(()=>{const m={};document.querySelectorAll('details.ev').forEach(d=>{const t=(d.querySelector('.tvq')||{}).innerText||'';if(t.trim()==='—'||!t.trim()){const g=d.closest('.grp');const n=((g&&g.querySelector('.gh b, .gh a span'))||{}).innerText||'?';m[n]=(m[n]||0)+1}});return m})()")
                if sin: warn(f'México · {d}: partidos sin canal — ' + ', '.join(f'{n} ({c})' for n, c in sin.items()))
            await cm.close()
        except Exception as e: warn(f'México: no se pudo revisar canales ({str(e)[:80]})')
        await b.close()

    # 10. Páginas para Google y datos
    try:
        st, x = get(URL + '/sitemap.xml'); urls = re.findall(r'<loc>([^<]+)</loc>', x)
        (ok if len(urls) > 300 else bad)(f'Sitemap: {len(urls)} páginas')
        pick = [u for u in urls if re.search(r'/(boca-juniors|san-lorenzo|franco-colapinto|agustin-tapia|francisco-cerundolo|lionel-messi|torneo-clausura|argentina)$', u)]
        pick += urls[2::max(1, len(urls)//12)][:12]
        for u in pick:
            try:
                s, h = get(u)
                if s != 200 or '<h1>' not in h: bad(f'{u}: respuesta {s}')
            except Exception as e: bad(f'{u}: {str(e)[:60]}')
        ok(f'Páginas "dónde ver" probadas: {len(pick)}')
    except Exception as e: bad(f'Sitemap: {e}')
    try:
        s, h = get('https://datos.butacadeportes.com/status.json?x=%d' % time.time())
        at = json.loads(h).get('at') or json.loads(h).get('_at'); age = (time.time() - time.mktime(time.strptime(at[:19], '%Y-%m-%dT%H:%M:%S')) + time.timezone) / 60 if at else 999
        (ok if age < 15 else bad)(f'Datos en vivo: actualizados hace {age:.0f} min')
        jj = json.loads(h)
        if jj.get('espnPause'): bad(f"El robot está en pausa: ESPN rechazó pedidos (hasta {jj['espnPause']})")
    except Exception as e: bad(f'Datos en vivo: no responde ({str(e)[:60]})')

asyncio.run(run())
md = [f"# Revisión diaria · {R['at']}", f"{len(R['bad'])} problemas · {len(R['warn'])} avisos · {len(R['ok'])} OK", '']
md += ['## Problemas'] + [f'- ❌ {x}' for x in R['bad']] + ['', '## Avisos'] + [f'- ⚠️ {x}' for x in R['warn']] + ['', '## OK'] + [f'- ✅ {x}' for x in R['ok']]
(OUT / 'report.md').write_text('\n'.join(md)); (OUT / 'report.json').write_text(json.dumps(R, ensure_ascii=False, indent=1))
print('\n'.join(md))
