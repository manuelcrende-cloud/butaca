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
        r=await pg.evaluate(f"""window.__bt.EV.filter(e=>window.__bt.keyOf(e.t)==='{day}'&&window.__bt.argOf(e).length)
          .sort((x,y)=>x.t<y.t?-1:1).map(e=>({{hora_utc:e.t,deporte:e.s,competencia:e.comp,evento:e.one||(e.a+' vs '+e.b),etapa:e.stage||'',argentinos:window.__bt.argOf(e)}}))""")
        print(json.dumps(r,ensure_ascii=False,indent=1));await b.close()
asyncio.run(main())
