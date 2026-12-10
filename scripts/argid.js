// Argentinos por club, desde los planteles ACTUALES de ESPN (reemplaza la lista escrita a mano en index.html).
// Uso: node scripts/argid.js <carpeta de salida>  → escribe <salida>/u/argid.json
// Formato: {"at": ISO, "ids": {"<id ESPN del club>": ["Nombre", ...]}, "names": {"<nombre del club>": "<id>"}, "teams": N}
// Lo corre todos los días el workflow argid.yml y lo publica en la rama data. La web y scripts/argentinos.py lo leen.
const fs = require('fs'), path = require('path');
const out = process.argv[2] || 'out';
const LIGAS = ['eng.1', 'eng.2', 'esp.1', 'esp.2', 'ita.1', 'ita.2', 'ger.1', 'fra.1', 'por.1', 'ned.1', 'bel.1', 'tur.1',
  'sco.1', 'gre.1', 'mex.1', 'usa.1', 'bra.1', 'arg.1', 'chi.1', 'uru.1', 'col.1', 'ksa.1', 'aut.1', 'sui.1', 'den.1', 'isr.1'];
const API = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)', Accept: 'application/json' } });
      if (r.ok) return await r.json();
      if (i === 2) console.error('ESPN', r.status, url);
    } catch (e) { if (i === 2) console.error('ESPN', e.message, url); }
    await sleep(800 * (i + 1));
  }
  return null;
}
const esArg = a => [a.citizenship, a.citizenshipCountry && a.citizenshipCountry.name, a.flag && a.flag.alt]
  .some(x => typeof x === 'string' && /^argentin/i.test(x.trim()));

(async () => {
  const ids = {}, names = {};
  let teams = 0, ligasOk = 0;
  for (const lg of LIGAS) {
    const j = await get(`${API}/${lg}/teams`);
    const list = (((j || {}).sports || [])[0] || {}).leagues?.[0]?.teams || [];
    if (list.length) ligasOk++;
    for (const { team: t } of list) {
      if (!t || !t.id) continue;
      const r = await get(`${API}/${lg}/teams/${t.id}/roster`);
      if (!r) continue;
      teams++;
      const ath = (r.athletes || []).flatMap(x => Array.isArray(x.items) ? x.items : [x]);
      const arg = ath.filter(esArg).map(a => a.displayName || a.fullName).filter(Boolean);
      if (arg.length) {
        ids[t.id] = [...new Set(arg)];
        [t.displayName, t.shortDisplayName, t.name].filter(Boolean).forEach(n => { names[n] = String(t.id); });
      }
      await sleep(120);
    }
  }
  const total = Object.values(ids).reduce((s, v) => s + v.length, 0);
  console.log(`ligas ${ligasOk}/${LIGAS.length} · clubes ${teams} · con argentinos ${Object.keys(ids).length} · jugadores ${total}`);
  // Si ESPN falló en casi todo, no pisar el archivo bueno del día anterior.
  if (ligasOk < LIGAS.length / 2 || total < 100) { console.error('Muy pocos datos: no se actualiza argid.json'); process.exit(1); }
  fs.mkdirSync(path.join(out, 'u'), { recursive: true });
  fs.writeFileSync(path.join(out, 'u', 'argid.json'), JSON.stringify({ at: new Date().toISOString(), teams, ids, names }));
})();
