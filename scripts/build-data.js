// Butaca: los datos cargados a mano viven en data/*.json, no en el código.
// Este script los valida y los inyecta en index.html entre marcas /*@data NOMBRE*/ ... /*@end*/.
// Uso:
//   node scripts/build-data.js           → valida y reescribe index.html
//   node scripts/build-data.js --check   → valida y falla si index.html no está al día (lo corre GitHub)
// Si un dato está mal (fecha inválida, canal vacío, resultado sin marcador...), NO toca index.html y sale con error:
// la web nunca se publica con datos rotos.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

const eventos = read('eventos.json');
const canales = read('canales.json');
const arg = read('argentinos.json');
const padel = read('padel.json');
const polo = read('polo.json');
const ar27 = read('argentina-2027.json');
const dakar = read('dakar.json');

const errors = [], warns = [];
const err = m => errors.push(m), warn = m => warns.push(m);
const isoOk = t => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/.test(t) && !isNaN(Date.parse(t));
const pair = (v, where) => {
  if (!Array.isArray(v) || v.length !== 2 || v.some(x => typeof x !== 'string' || !x.trim())) err(`${where}: el canal debe ser ["en vivo", "repetición"] sin vacíos`);
  else {
    if (/\bo\b/i.test(v[0]) && /espn|fox|tnt|disney/i.test(v[0])) err(`${where}: un solo canal, nunca "X o Y" (${v[0]})`);
    if (/fuentes|duda|\?/i.test(v[0])) warn(`${where}: canal con duda: "${v[0]}"`);
  }
};

// --- eventos ---
const SPORTS = new Set(['futbol', 'f1', 'rugby', 'nfl', 'basquet', 'tenis', 'padel', 'hockey', 'golf', 'motor', 'combate', 'olimp', 'voley', 'polo']);
const MANUAL = e => ['padel', 'hockey', 'combate', 'golf', 'olimp', 'voley'].includes(e.s) || /seven/i.test(e.comp);
const seen = new Set();
eventos.forEach((e, i) => {
  const id = `eventos.json #${i + 1} (${e.comp || '?'} ${e.a || e.one || ''}${e.b ? ' – ' + e.b : ''})`;
  if (!SPORTS.has(e.s)) err(`${id}: deporte "${e.s}" desconocido`);
  ['comp', 'stage'].forEach(k => { if (typeof e[k] !== 'string' || !e[k].trim()) err(`${id}: falta "${k}"`); });
  if (!isoOk(e.t)) err(`${id}: hora inválida "${e.t}" (usar UTC, ej. 2026-12-13T15:00Z)`);
  if (!['prog', 'fin', 'live'].includes(e.st)) err(`${id}: estado "${e.st}" (prog, live o fin)`);
  if (typeof e.tier !== 'number') err(`${id}: falta "tier"`);
  if (!e.one && !(e.a && e.b)) err(`${id}: falta el partido (a y b) o el título (one)`);
  if (e.st === 'fin' && e.a && e.b && !(Number.isFinite(e.sa) && Number.isFinite(e.sb)) && !e.res && !e.note) err(`${id}: terminado sin resultado`);
  // Solo para lo que no trae resultado solo (ESPN ya completa fútbol, NBA, NFL, F1...)
  if (MANUAL(e) && e.st === 'prog' && isoOk(e.t) && Date.parse(e.t) < Date.now() - 6 * 3600e3) warn(`${id}: ya pasó y sigue "prog" (falta el resultado)`);
  if (e.c && (!Array.isArray(e.c) || e.c.some(c => !/^[A-Z]{2}$/.test(c)))) err(`${id}: países "c" inválidos`);
  if (e.tv) Object.entries(e.tv).forEach(([k, v]) => pair(v, `${id} tv.${k}`));
  const key = [e.s, e.comp, e.t, e.a, e.b, e.one].join('|');
  if (seen.has(key)) err(`${id}: evento duplicado`); seen.add(key);
});

// --- canales ---
Object.entries(canales.WATCH || {}).forEach(([comp, m]) => Object.entries(m).forEach(([k, v]) => pair(v, `canales WATCH "${comp}".${k}`)));
Object.entries(canales.TV_MX || {}).forEach(([k, v]) => { if (typeof v !== 'string' || !v.trim()) err(`canales TV_MX "${k}" vacío`); if (k.split('|').length !== 3) err(`canales TV_MX "${k}": la clave va "Liga|Local|Visitante" con los nombres completos de la app`); });
Object.entries(canales.TV_PART || {}).forEach(([p, m]) => { if (!/^[A-Z]{2}$/.test(p)) err(`canales TV_PART: país "${p}" inválido`); Object.entries(m).forEach(([k, v]) => { pair(v, `canales TV_PART ${p} "${k}"`); if (!/^[^|]+\|[^|]+\|[^|]+\|\d{4}-\d{2}-\d{2}$/.test(k)) err(`canales TV_PART ${p} "${k}": la clave va "Liga|Local|Visitante|AAAA-MM-DD" (fecha en Argentina)`); if (/ · | \/ /.test(v && v[0])) err(`canales TV_PART ${p} "${k}": un solo canal`); }); });
Object.entries(canales.NFL_MX || {}).forEach(([k, v]) => { if (typeof v !== 'string' || !v.trim()) err(`canales NFL_MX "${k}" vacío`); });

// --- argentinos ---
Object.entries(arg.ARGN || {}).forEach(([club, id]) => { if (!(arg.ARGID || {})[id]) err(`argentinos ARGN "${club}" apunta a un id sin jugadores (${id})`); });

(arg.ARGR || []).forEach((r, i) => { if (!Array.isArray(r) || typeof r[0] !== 'string' || typeof r[1] !== 'string') err(`argentinos ARGR #${i + 1}: debe ser ["club", "Jugador;Jugador"]`); else try { new RegExp(r[0]) } catch (_) { err(`argentinos ARGR #${i + 1}: club inválido`) } });

// --- pádel ---
const rk = (L, n) => (L || []).forEach((r, i) => { if (!Array.isArray(r) || typeof r[0] !== 'string' || !/^[A-Z]{3}$/.test(r[1]) || typeof r[2] !== 'number') err(`padel ${n} #${i + 1} mal formado`); });
rk(padel.PADEL_M, 'PADEL_M'); rk(padel.PADEL_F, 'PADEL_F');
(padel.PADEL_FIN || []).forEach((r, i) => {
  const id = `padel PADEL_FIN #${i + 1} (${r[3]} – ${r[4]})`;
  if (!isoOk(r[0])) err(`${id}: hora inválida`);
  if (!['M', 'F'].includes(r[1])) err(`${id}: categoría M o F`);
  if (r[6] && (!Array.isArray(r[6]) || r[6].length !== 3)) err(`${id}: resultado debe ser [setsA, setsB, "detalle"]`);
  if (!r[6] && isoOk(r[0]) && Date.parse(r[0]) < Date.now() - 6 * 3600e3 && r[4]) warn(`${id}: ya se jugó y no tiene resultado`);
});

// --- polo ---
(polo.matches || []).forEach((m, i) => {
  const id = `polo #${i + 1} (${m[2]} – ${m[4]})`;
  if (!isoOk(m[0])) err(`${id}: hora inválida`);
  [m[2], m[4]].forEach(n => { if (!(polo.teams || {})[n]) err(`${id}: equipo "${n}" no está en teams`); });
  const has = Number.isFinite(m[3]) && Number.isFinite(m[5]);
  if ((m[3] == null) !== (m[5] == null)) err(`${id}: resultado incompleto`);
  if (!has && isoOk(m[0]) && Date.parse(m[0]) < Date.now() - 4 * 3600e3) warn(`${id}: ya se jugó y no tiene resultado`);
});

// --- Dakar ---
dakar.stages.forEach((e, i) => {
  const id = `dakar etapa #${i + 1} (${e.n})`;
  if (!isoOk(e.t)) err(`${id}: hora inválida "${e.t}"`);
  if (i && Date.parse(e.t) <= Date.parse(dakar.stages[i - 1].t)) err(`${id}: fuera de orden`);
  if (![e.n, e.de, e.a].every(x => typeof x === 'string' && x.trim()) || !(e.km > 0) || !(e.h > 0)) err(`${id}: faltan datos (n, de, a, km, h)`);
  if (e.lines && !Array.isArray(e.lines)) err(`${id}: "lines" debe ser una lista`);
  if (!e.res && isoOk(e.t) && Date.parse(e.t) < Date.now() - 20 * 3600e3) warn(`${id}: ya se corrió y no tiene resultado`);
});
{ const s = new Set(); dakar.arg.forEach(r => { if (!Array.isArray(r) || r.length < 6 || !Number.isInteger(r[1]) || !['Piloto', 'Navegante'].includes(r[3])) err(`dakar argentino mal formado: ${JSON.stringify(r)}`); if (s.has(r[0])) err(`dakar: ${r[0]} repetido`); s.add(r[0]); if (r[6] && !dakar.stages.some(e => e.n === r[6])) err(`dakar: ${r[0]}: abandono en "${r[6]}", que no es una etapa`); }); }

// --- fútbol argentino 2027 (sorteo) ---
{ const vs = new Set();
  ar27.apertura.forEach(([d, ms], i) => { const id = `argentina-2027 fecha ${i + 1}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || new Date(d + 'T12:00Z').getUTCDay() !== 0) err(`${id}: "${d}" no es un domingo`);
    if (ms.length !== 15 || new Set(ms.flat()).size !== 30) err(`${id}: tienen que ser 15 partidos con 30 equipos distintos`);
    ms.forEach(m => { const k = m.slice().sort().join('|'); if (vs.has(k)) err(`${id}: cruce repetido ${m.join(' – ')}`); vs.add(k); }); });
  if (ar27.copa.length !== 32 || new Set(ar27.copa.flat()).size !== 64) err('argentina-2027 copa: tienen que ser 32 cruces con 64 equipos distintos'); }

// --- inyección ---
const js = v => JSON.stringify(v).replace(/<\//g, '<\\/');
const lines = a => '[\n' + a.map(x => ' ' + js(x)).join(',\n') + '\n]';
const BLOCKS = {
  EV: lines(eventos),
  WATCH: js(canales.WATCH), TV_MX: js(canales.TV_MX), NFL_MX: js(canales.NFL_MX), TV_PART: js(canales.TV_PART || {}),
  ARGID: js(arg.ARGID), ARGN: js(arg.ARGN), ARGR: js(arg.ARGR) + ".map(([r,p])=>[new RegExp(r,'i'),p.split(';')])",
  PADEL_CAL: js(padel.PADEL_CAL), PADEL_M: js(padel.PADEL_M), PADEL_F: js(padel.PADEL_F), PADEL_FIN: lines(padel.PADEL_FIN),
  POLO: js(polo), DAKAR: js(dakar), AR27: js({ ap: ar27.apertura, ca: ar27.copa }),
};

const file = path.join(ROOT, 'index.html');
const html = fs.readFileSync(file, 'utf8');
let out = html;
for (const [name, val] of Object.entries(BLOCKS)) {
  const re = new RegExp(`/\\*@data ${name}\\*/[\\s\\S]*?/\\*@end\\*/`);
  if (!re.test(out)) { err(`index.html: falta la marca /*@data ${name}*/`); continue; }
  out = out.replace(re, () => `/*@data ${name}*/const ${name}=${val};/*@end*/`);
}

warns.forEach(w => console.log('AVISO  ' + w));
if (errors.length) { errors.forEach(e => console.error('ERROR  ' + e)); console.error(`\n${errors.length} error(es): index.html no se tocó.`); process.exit(1); }
if (CHECK) {
  if (out !== html) { console.error('index.html no está al día con data/*.json: correr node scripts/build-data.js'); process.exit(1); }
  console.log(`Datos OK (${eventos.length} eventos, ${warns.length} avisos).`);
} else {
  if (out !== html) fs.writeFileSync(file, out);
  console.log(`Datos OK e inyectados (${eventos.length} eventos, ${warns.length} avisos).`);
}
