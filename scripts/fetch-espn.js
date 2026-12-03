// Butaca: espejo de los resultados de ESPN.
// Corre en GitHub Actions y guarda los scoreboards en la rama "data".
// Así la app no depende de que ESPN responda a cada usuario (evita bloqueos por IP).
// Uso: node scripts/fetch-espn.js <carpeta> [--loop <minutos>]
//  - Con --loop repite cada 2 minutos hasta cumplir los minutos indicados y publica cada vez.
//  - Ligas con partidos en vivo o por empezar: cada vuelta. Resto: cada 5 vueltas (~10 min).
//  - Ventana completa (-3..+6 días): al inicio y una vez por hora.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const OUT = process.argv[2] || 'out';
const li = process.argv.indexOf('--loop');
const LOOP_MIN = li > 0 ? +process.argv[li + 1] : 0;
const html = fs.readFileSync('index.html', 'utf8');
const leagues = [...new Set([...html.matchAll(/[{,]\s*p:'((?:soccer|rugby|basketball|football|racing|tennis)\/[^']+)'/g)].map(m => m[1]))];
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/';
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hot = new Set(); // ligas con partidos en vivo o cercanos

function isHot(j, now) {
  return (j.events || []).some(e => {
    const st = e.status && e.status.type && e.status.type.state;
    if (st === 'in') return true;
    const t = Date.parse(e.date);
    return st === 'pre' && t - now < 40 * 60e3 && t - now > -4 * 3600e3;
  });
}

async function pass(n) {
  const now = new Date();
  const full = n === 0 || now.getUTCMinutes() < 2;
  const range = full ? [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6] : [-1, 0, 1];
  const dates = range.map(o => ymd(new Date(now.getTime() + o * 864e5)));
  let ok = 0, fail = 0, done = 0;
  for (const p of leagues) {
    if (!full && n % 5 !== 0 && !hot.has(p)) continue;
    let h = false;
    for (const d of dates) {
      try {
        const r = await fetch(`${BASE}${p}/scoreboard?dates=${d}&lang=es&region=ar`, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        if (isHot(j, now.getTime())) h = true;
        j._at = now.toISOString();
        const f = path.join(OUT, 'sb', p.replace(/\//g, '_'), d + '.json');
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, JSON.stringify(j));
        ok++;
      } catch (e) { fail++; console.error('falló', p, d, e.message); }
      await sleep(120);
    }
    h ? hot.add(p) : hot.delete(p);
    done++;
  }
  fs.writeFileSync(path.join(OUT, 'status.json'), JSON.stringify({ at: now.toISOString(), ok, fail, leagues: leagues.length, fetched: done, hot: [...hot], full }));
  console.log(`${now.toISOString()} vuelta ${n}: ${done} ligas, ${ok} ok, ${fail} fallas, en vivo: ${[...hot].join(' ') || '-'}`);
}

function publish() {
  const sh = c => execSync(c, { cwd: OUT, stdio: 'inherit' });
  try {
    sh('git add -A');
    try { execSync('git diff --cached --quiet', { cwd: OUT }); return; } catch (_) {}
    const msg = `datos ${new Date().toISOString()}`;
    const count = +execSync('git rev-list --count HEAD 2>/dev/null || echo 0', { cwd: OUT }).toString().trim();
    sh(count > 0 ? `git commit -q --amend -m "${msg}"` : `git commit -q -m "${msg}"`);
    sh('git push -q -f origin HEAD:data');
  } catch (e) { console.error('no se pudo publicar', e.message); }
}

(async () => {
  const end = Date.now() + LOOP_MIN * 60e3;
  let n = 0;
  do {
    const t0 = Date.now();
    await pass(n);
    if (LOOP_MIN) publish();
    n++;
    const wait = 120e3 - (Date.now() - t0);
    if (LOOP_MIN && Date.now() + Math.max(wait, 0) < end) await sleep(Math.max(wait, 5e3)); else break;
  } while (true);
})();
