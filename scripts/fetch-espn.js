// Butaca: espejo de los resultados de ESPN.
// Corre en GitHub Actions cada 10 minutos y guarda los scoreboards en la rama "data".
// Así la app no depende de que ESPN responda a cada usuario (evita bloqueos por IP).
const fs = require('fs');
const path = require('path');

const OUT = process.argv[2] || 'out';
const html = fs.readFileSync('index.html', 'utf8');
const leagues = [...new Set([...html.matchAll(/[{,]\s*p:'((?:soccer|rugby|basketball|football|racing|tennis)\/[^']+)'/g)].map(m => m[1]))];
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/';

const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const now = new Date();
const full = now.getUTCMinutes() < 10; // una vez por hora, ventana completa
const range = full ? [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6] : [-1, 0, 1];
const dates = range.map(o => ymd(new Date(now.getTime() + o * 864e5)));
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let ok = 0, fail = 0;
  for (const p of leagues) {
    for (const d of dates) {
      const url = `${BASE}${p}/scoreboard?dates=${d}&lang=es&region=ar`;
      try {
        const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        j._at = now.toISOString();
        const f = path.join(OUT, 'sb', p.replace(/\//g, '_'), d + '.json');
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, JSON.stringify(j));
        ok++;
      } catch (e) { fail++; console.error('falló', p, d, e.message); }
      await sleep(150);
    }
  }
  fs.writeFileSync(path.join(OUT, 'status.json'), JSON.stringify({ at: now.toISOString(), ok, fail, leagues: leagues.length, full }));
  console.log(`listo: ${ok} ok, ${fail} fallas, ${leagues.length} ligas, ventana ${full ? 'completa' : 'corta'}`);
})();
