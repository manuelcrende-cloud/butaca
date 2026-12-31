# Uso: python3 scripts/argentinos.py AAAA-MM-DD
# Lista los eventos de Butaca de ese día (hora Argentina) donde compiten argentinos, según la propia app.
import asyncio,json,sys,os,tempfile,urllib.request
from playwright.async_api import async_playwright
day=sys.argv[1]
d=tempfile.mkdtemp();f=os.path.join(d,'index.html')
urllib.request.urlretrieve('https://raw.githubusercontent.com/manuelcrende-cloud/butaca/main/index.html',f)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(timezone_id='America/Argentina/Buenos_Aires');pg=await ctx.new_page()
        await pg.goto('file://'+f);await pg.wait_for_timeout(6000)
        await pg.evaluate(f"window.__bt.setDay('{day}')");await pg.wait_for_timeout(9000)
        # Incluye también selecciones (Pumas, Pumas 7s, Leonas, la Selección...), que no tienen plantel cargado en la app.
        r=await pg.evaluate(f"""(()=>{{const NAT=/\\b(Argentina|Los Pumas|Pumas 7s|Pumas|Leonas|Leones|Selección argentina)\\b/i;
          const nat=e=>!!e.nat||NAT.test([e.one,e.a,e.b].filter(Boolean).join(' '));
          return window.__bt.EV.filter(e=>window.__bt.keyOf(e.t)==='{day}'&&(window.__bt.argOf(e).length||nat(e)))
          .sort((x,y)=>x.t<y.t?-1:1).map(e=>({{hora_utc:e.t,deporte:e.s,competencia:e.comp,evento:e.one||(e.a+' vs '+e.b),etapa:e.stage||'',
            seleccion:nat(e),horario_a_confirmar:e.tbc||'',argentinos:window.__bt.argOf(e).length?window.__bt.argOf(e):[e.one||[e.a,e.b].filter(x=>NAT.test(x||'')).join(' / ')||'Selección']}}))}})()""")
        bj=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','bajas.json')
        fuera={n for n,x in json.load(open(bj))['bajas'].items() if day<=x['hasta']} if os.path.exists(bj) else set()
        for e in r: e['argentinos']=[n for n in e['argentinos'] if n not in fuera]
        r=[e for e in r if e['argentinos']]
        print(json.dumps(r,ensure_ascii=False,indent=1))
        print('OJO: la lista sale de planteles cargados a mano (data/argentinos.json), no de las formaciones. Antes de armar placas, buscar noticias de la fecha y de cada jugador que se nombra: retiros, pases, lesiones. Si alguien se retiró o cambió de club, corregir data/argentinos.json.',file=sys.stderr);await b.close()
asyncio.run(main())
