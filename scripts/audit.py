# Revisión diaria automática: abre la app como un usuario y revisa cada torneo.
# Si algo se rompe (error de JavaScript, torneos vacíos o trabados), falla y GitHub manda un mail.
import asyncio, json, sys, pathlib
from playwright.async_api import async_playwright

IDX = pathlib.Path(__file__).resolve().parent.parent / 'index.html'
OFF = {'golf|LIV Golf', 'motor|IndyCar'}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 390, 'height': 1400}, timezone_id='America/Argentina/Buenos_Aires')
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(IDX.as_uri())
        await pg.wait_for_timeout(30000)
        keys = await pg.evaluate("[...new Set(window.__bt.COMPS.map(window.__bt.tkey))]")
        bad = []
        for k in keys:
            if k in OFF: continue
            await pg.evaluate(f"window.__bt.go({json.dumps(k)},'')")
            await pg.wait_for_timeout(600)
            t = await pg.inner_text('main')
            if 'Cargando' in t: bad.append(f'{k}: quedó cargando')
            elif 'No hay actividad programada' in t and not any(w in t for w in ('Posiciones', 'Tabla', 'Ranking', 'Últimos resultados', 'Lo que viene')):
                bad.append(f'{k}: sin partidos ni tabla')
        await b.close()
    print(f'{len(keys)} torneos revisados')
    for x in bad: print('PROBLEMA', x)
    for e in errs[:10]: print('ERROR JS', e)
    sys.exit(1 if (bad or errs) else 0)

asyncio.run(main())
