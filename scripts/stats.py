# Junta métricas de GoatCounter (necesita el secreto GOATCOUNTER_TOKEN) y las deja en qa/stats.json.
# Usuarios activos por día (dia-activo), cuántos vuelven (dia-vuelve), app instalada (dia-app), primera visita y compartidos.
import os, json, urllib.request, datetime, pathlib
T = os.environ.get('GOATCOUNTER_TOKEN', '').strip()
OUT = pathlib.Path('qa'); OUT.mkdir(exist_ok=True)
if not T:
    (OUT / 'stats.json').write_text(json.dumps({'error': 'falta GOATCOUNTER_TOKEN'})); raise SystemExit(0)
B = 'https://butacadeportes.goatcounter.com/api/v0'
end = datetime.date.today(); start = end - datetime.timedelta(days=28)
def api(p):
    r = urllib.request.Request(B + p, headers={'Authorization': 'Bearer ' + T, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(r, timeout=30) as x: return json.load(x)
q = f'start={start}&end={end}'
res = {'at': datetime.datetime.utcnow().isoformat() + 'Z', 'desde': str(start), 'hasta': str(end), 'eventos': {}, 'paginas': [], 'referers': []}
try: res['total'] = api('/stats/total?' + q)
except Exception as e: res['total_error'] = str(e)
try:
    h = api('/stats/hits?limit=100&' + q)
    for x in h.get('hits', []):
        daily = {d['day']: d.get('daily', 0) for d in x.get('stats', [])}
        if x.get('event'): res['eventos'][x['path']] = {'total': x.get('count'), 'por_dia': daily}
        else: res['paginas'].append({'path': x['path'], 'visitas': x.get('count')})
except Exception as e: res['hits_error'] = str(e)
try: res['referers'] = [{'ref': r.get('name'), 'visitas': r.get('count')} for r in api('/stats/toprefs?limit=20&' + q).get('stats', [])]
except Exception as e: res['refs_error'] = str(e)
(OUT / 'stats.json').write_text(json.dumps(res, ensure_ascii=False, indent=1))
print(json.dumps({k: v for k, v in res.items() if k != 'paginas'}, ensure_ascii=False)[:1500])
