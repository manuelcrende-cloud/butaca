// Butaca: espejo de los resultados de ESPN.
// Corre en GitHub Actions y guarda los scoreboards en la rama "data".
// Así la app no depende de que ESPN responda a cada usuario (evita bloqueos por IP).
// Uso: node scripts/fetch-espn.js <carpeta> [--loop <minutos>]
//  - Con --loop repite cada 60 s hasta cumplir los minutos indicados y publica cada vez.
//  - Liga+día con partidos en vivo o por empezar: vuelta propia cada ~40 s.
//  - Todas las ligas, ayer/hoy/mañana: cada 3 vueltas.
//  - Resto de la ventana (-3..+10 días): un día por vuelta, rotando (cada ~17 min).
//  - Cada ~15 min: tablas, rankings y estadísticas en u/.
//  - Además escribe day/<fecha>.json: qué ligas tienen partidos ese día (la app baja solo esas).
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const OUT = process.argv[2] || 'out';
const li = process.argv.indexOf('--loop');
const LOOP_MIN = li > 0 ? +process.argv[li + 1] : 0;
const html = fs.readFileSync('index.html', 'utf8');
const leagues = [...new Set([...html.matchAll(/[{,]\s*p:'((?:soccer|rugby|basketball|football|racing|tennis)\/[^']+)'/g)].map(m => m[1]))];
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/';
// Avisos con estilo único: título = el partido (con resultado), cuerpo = qué pasó · torneo. Sin emojis.
const NSHORT = (() => { try { return Object.assign(JSON.parse((html.match(/const NSHORT=(\{[^}]*\});/) || [])[1] || '{}'), { 'River Plate': 'River', 'Boca Juniors': 'Boca', 'Racing Club': 'Racing' }); } catch (_) { return {}; } })();
const sn = n => NSHORT[n] || n;
const VS = (a, b) => `${sn(a)} – ${sn(b)}`;
const SCO = (a, x, y, b) => `${sn(a)} ${x} – ${y} ${sn(b)}`;
const LGS = n => String(n || '').replace(/ de Fútbol$/, '').replace(/ presented by .*/i, '');
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
// Freno: si ESPN responde 403/429, no insistir durante 10 minutos (evita que nos bloqueen)
let ESPN_PAUSE = 0, ESPN_HITS = 0; const _fetch = global.fetch;
global.fetch = async (u, o) => {
  const isE = /espn\.com/.test(String(u));
  if (isE && Date.now() < ESPN_PAUSE) throw new Error('pausa ESPN');
  const r = await _fetch(u, o);
  if (isE) { ESPN_HITS++; if (r.status === 403 || r.status === 429) { ESPN_PAUSE = Date.now() + 10 * 60e3; console.error(`ESPN respondió ${r.status}: pausa de 10 min`); } }
  return r;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hot = new Set(); // "liga|fecha" con partidos en vivo o cercanos
const idx = {};        // fecha -> { liga: {n, logo} }

function isHot(j, now) {
  const subHot = e => (e.groupings || [{ competitions: e.competitions || [] }]).concat(e.groupings ? [{ competitions: e.competitions || [] }] : []).some(g => (g.competitions || []).some(c => { const st = c.status && c.status.type && c.status.type.state; if (st === 'in') return true; const t = Date.parse(c.date || c.startDate); return st === 'pre' && t - now < 20 * 60e3 && t - now > -3 * 3600e3; }));
  return (j.events || []).some(e => {
    if (subHot(e)) return true;
    const st = e.status && e.status.type && e.status.type.state;
    if (st === 'in') return true;
    const t = Date.parse(e.date);
    return st === 'pre' && t - now < 30 * 60e3 && t - now > -4 * 3600e3;
  });
}
function note(p, d, j) {
  const lg = (j.leagues || [])[0] || {};
  (idx[d] = idx[d] || {})[p] = { n: (j.events || []).length, logo: (lg.logos && lg.logos[0] && lg.logos[0].href) || '' };
}


// Tablas, rankings y estadísticas (mismas URLs que pide la app; la app las lee de acá primero)
const ukey = u => u.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9.]+/g, '_') + '.json';
// Nombre neutro (no deja ver la fuente): hash de la URL. La app nueva lee este; el viejo queda unos días para las copias en caché.
const hkey = u => { let h = 0x811c9dc5; for (let i = 0; i < u.length; i++) { h ^= u.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return 'k' + h.toString(36) + '.json'; };
function writeU(url, data) { const s = JSON.stringify(data); fs.mkdirSync(path.join(OUT, 'u'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'u', ukey(url)), s); fs.writeFileSync(path.join(OUT, 'u', hkey(url)), s); }
function extraUrls(now) {
  const S = 'https://site.api.espn.com/apis/v2/sports/';
  const Y = now.getUTCFullYear(), RY = Y + (now.getUTCMonth() >= 7 ? 1 : 0);
  const u = [];
  for (const p of leagues) if (p.startsWith('soccer/')) { u.push(`${S}${p}/standings?lang=es&region=ar`, `${BASE}${p}/statistics`); }
  u.push(`${S}basketball/nba/standings?lang=es&region=ar`, `${S}football/nfl/standings?lang=es&region=ar`, `${S}football/nfl/standings?level=3`, `${S}racing/f1/standings`);
  for (const id of [270559, 267979, 271937, 270557]) u.push(`${S}rugby/${id}/standings?season=${RY}`);
  u.push(`${S}rugby/242041/standings`, `${S}rugby/271937/standings?season=${RY - 1}`);
  for (const p of ['soccer/conmebol.libertadores', 'soccer/uefa.champions', 'soccer/conmebol.sudamericana', 'soccer/uefa.europa', 'soccer/uefa.europa.conf'].concat(CUPS)) for (const y of now.getUTCMonth() >= 9 ? [Y, Y + 1] : [Y]) u.push(`${BASE}${p}/scoreboard?dates=${y}&limit=500&lang=es&region=ar`); // oct-dic: también el año próximo (copas de enero/febrero, ej. Supercopa de España)
  u.push(`${BASE}tennis/atp/scoreboard?dates=${Y}`, `${BASE}tennis/wta/scoreboard?dates=${Y}`, `${BASE}tennis/atp/rankings`, `${BASE}tennis/wta/rankings`);
  u.push('https://api.worldaquatics.com/fina/competitions/5052/events');
  for (const p of ['golf/pga', 'golf/lpga', 'golf/eur', 'golf/liv', 'mma/ufc', 'mma/pfl', 'racing/irl']) u.push(`${BASE}${p}/scoreboard?dates=${Y}`);
  u.push('https://site.api.espn.com/apis/site/v3/sports/basketball/nba/leaders', 'https://site.api.espn.com/apis/site/v3/sports/football/nfl/leaders');
  return u;
}
// Archivos livianos para el celular: el calendario anual de tenis pesa 20+ MB; dejamos solo lo necesario y los campeones ya calculados
function slim(url, j) {
  if (/tennis\/(atp|wta)\/scoreboard\?dates=\d{4}$/.test(url)) {
    return { _at: j._at, events: (j.events || []).map(e => {
      const champ = {};
      for (const G of e.groupings || []) {
        const g = G.grouping && G.grouping.displayName; if (!g) continue;
        const f = (G.competitions || []).find(c => /^Final$/i.test((c.round && c.round.displayName) || ''));
        const W = f && (f.competitors || []).find(x => x.winner);
        if (W) champ[g] = (W.athlete || W.roster || {}).displayName || '';
      }
      return { id: e.id, name: e.name, shortName: e.shortName, date: e.date, endDate: e.endDate, major: e.major, venue: e.venue, champ };
    }) };
  }
  if (/tennis\/(atp|wta)\/rankings$/.test(url)) {
    return { _at: j._at, rankings: (j.rankings || []).slice(0, 1).map(r => ({ name: r.name, ranks: (r.ranks || []).slice(0, 300).map(x => ({ current: x.current, previous: x.previous, points: x.points, athlete: x.athlete && { displayName: x.athlete.displayName, flag: x.athlete.flag, flagAltText: x.athlete.flagAltText } })) })) };
  }
  return j;
}

// Sondeo de fuentes para básquet (ACB, Liga Nacional, EuroLeague): guarda la respuesta cruda para evaluarlas
async function probe(now) {
  const urls = ['https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=4408', 'https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=4408', 'https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=4408&s=2026-2027', 'https://www.thesportsdb.com/api/v1/json/123/search_all_leagues.php?c=Argentina&s=Basketball', 'https://api-live.euroleague.net/v1/results?seasonCode=E2026', 'https://api-live.euroleague.net/v1/standings?seasonCode=E2026', 'https://api-live.euroleague.net/v2/competitions/E/seasons/E2026/games'];
  for (const [i, u] of urls.entries()) {
    try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)', Accept: 'application/json' } }); const t = await r.text(); fs.mkdirSync(path.join(OUT, 'probe'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'probe', i + '.txt'), `${u}\n${r.status} ${r.headers.get('content-type')}\n` + t.slice(0, 200000)); } catch (e) { console.error('sondeo', u, e.message); }
    await sleep(300);
  }
}

// Copas de fútbol (cuadro de cruces en la app): se baja el año completo
const CUPS = ['soccer/arg.copa', 'soccer/fifa.intercontinental_cup', 'soccer/conmebol.recopa', 'soccer/concacaf.champions', 'soccer/uefa.nations', 'soccer/eng.fa', 'soccer/eng.league_cup', 'soccer/esp.copa_del_rey', 'soccer/esp.super_cup', 'soccer/ita.coppa_italia', 'soccer/ger.dfb_pokal', 'soccer/fra.coupe_de_france', 'soccer/bra.copa_do_brazil', 'soccer/fifa.cwc'];

// NCAA de fútbol americano: conferencias, ranking del comité, siembra y cuadro del College Football Playoff (archivo liviano)
async function ncaaf(now) {
  try {
    const H = { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } }, F = u => fetch(u, H).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const [st, rk, ps] = await Promise.all([F('https://site.api.espn.com/apis/v2/sports/football/college-football/standings'), F(`${BASE}football/college-football/rankings`), F(`${BASE}football/college-football/scoreboard?seasontype=3&groups=80&limit=200`)]);
    const g = (e, t) => ((e.stats || []).find(x => x.type === t) || {}).displayValue || '';
    const conf = c => ({ n: c.name, rows: ((c.standings || {}).entries || []).map(e => ({ t: e.team.shortDisplayName || e.team.displayName, seed: +g(e, 'playoffseed') || 99, c: g(e, 'vsconf'), o: g(e, 'total') })).sort((a, b) => a.seed - b.seed) });
    const confs = (st.children || []).flatMap(c => c.children ? c.children.map(conf) : [conf(c)]).filter(c => c.rows.length);
    const R = rk.rankings || [], pick = re => R.find(x => re.test(x.name || ''));
    const rl = x => (x ? (x.ranks || []).map(r => ({ r: r.current, t: (r.team && (r.team.nickname || r.team.location)) || '', rec: r.recordSummary || '', seed: r.seed || null, bye: !!r.firstRoundBye })) : []);
    const rank = rl(pick(/Committee/) || pick(/AP Top/)), seeds = rl(pick(/Seeding/)), rkName = (pick(/Committee/) || pick(/AP Top/) || {}).name || '';
    const side = c => c ? { n: (c.team && (c.team.shortDisplayName || c.team.displayName)) || 'A definir', s: c.score, w: !!c.winner, r: (c.curatedRank && c.curatedRank.current < 99) ? c.curatedRank.current : null } : { n: 'A definir' };
    const post = (ps.events || []).map(e => { const c = (e.competitions || [])[0] || {}, nt = ((c.notes || [])[0] || {}).headline || ''; const cs = c.competitors || []; return { id: e.id, t: e.date, nt, st: e.status && e.status.type && e.status.type.state, h: side(cs.find(x => x.homeAway === 'home')), a: side(cs.find(x => x.homeAway === 'away')), v: c.venue && c.venue.fullName }; }).filter(x => /College Football Playoff|National Championship/i.test(x.nt));
    if (!confs.length && !rank.length && !post.length) return;
    const f = path.join(OUT, 'u', 'ncaaf.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ _at: now.toISOString(), rkName, rank, seeds, confs, post }));
  } catch (e) { console.error('falló ncaaf', e.message); }
}

// Hockey: FIH Pro League (datos públicos de fih.hockey): partidos con resultado y tablas de varones y mujeres
const FIH_SERIES = { M: 1953, F: 1954 }; // 2026-27
async function fihPL(now) {
  try {
    const H = { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } };
    const J = u => fetch(u, H).then(r => r.ok ? r.json() : null).catch(() => null);
    const out = { _at: now.toISOString(), m: [], tab: {} };
    for (const [g, sid] of Object.entries(FIH_SERIES)) {
      const mj = await J(`https://www.fih.hockey/default.aspx?methodtype=3&client=8696669363&sport=5&league=0&timezone=0530&language=en&tournament=${sid}`);
      for (const m of (mj && mj.matches) || []) {
        const p = m.participants || []; let home = p.find(x => x.is_home === '1') || p[0], away = p.find(x => x !== home) || p[1];
        const vc = ((m.venue_name || '').match(/\((\w{3})\)\s*$/) || [])[1]; // el local real es el país de la sede
        if (vc && away && away.short_name === vc) [home, away] = [away, home];
        if (!home || !away || !m.start_date) continue;
        out.m.push({ id: m.game_id, g, t: new Date(m.start_date).toISOString(), a: home.name, b: away.name, sa: home.value || '', sb: away.value || '', st: m.event_state, res: m.result_sub_code || m.event_sub_status || '', ven: m.venue_name || '' });
      }
      const sj = await J(`https://www.fih.hockey/datafeeds/static/json/en/standings/${sid}_standings.json`);
      const teams = (((((sj || {}).standings || {}).groups || [])[0] || {}).teams || {}).team || [];
      out.tab[g] = teams.map(t => ({ pos: +t.position, n: t.team_name, pj: +t.played || 0, w: +t.wins || 0, d: +t.draws || 0, l: +t.lost || 0, sow: +t.so_win || 0, gf: +t.gf || 0, ga: +t.ga || 0, pts: +t.points || 0 })).sort((x, y) => x.pos - y.pos);
    }
    if (!out.m.length && !Object.values(out.tab).some(x => x.length)) return;
    const f = path.join(OUT, 'u', 'fih_pl.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(out));
  } catch (e) { console.error('falló fihPL', e.message); }
}

// EuroLeague (API oficial pública): calendario completo + tabla, en un archivo liviano
async function euroleague(now) {
  try {
    const season = 'E' + (now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1);
    const H = { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)', Accept: 'application/json' } };
    const g = await (await fetch(`https://api-live.euroleague.net/v2/competitions/E/seasons/${season}/games`, H)).json();
    const side = x => ({ n: x.club.name, ab: x.club.abbreviatedName, ed: x.club.editorialName, code: x.club.code, crest: x.club.images && x.club.images.crest, s: x.score, q: Object.values(x.partials || {}).filter(v => typeof v === 'number') });
    const games = (g.data || []).map(x => ({ id: x.identifier, round: x.round, phase: x.phaseType && x.phaseType.name, utc: x.utcDate, played: x.played, status: x.gameStatus, h: side(x.local), a: side(x.road), venue: x.venue && x.venue.name }));
    const elSt = x => { if (x.played) return 'post'; const t = Date.parse(x.utc); if (t > Date.now() || !(x.h.s || x.a.s)) return 'pre'; const n = Math.max(x.h.q.filter(v => v > 0).length, x.a.q.filter(v => v > 0).length); return ['Q1', 'Q1', 'Q2', 'Q3', 'Q4', 'OT'][Math.min(n, 5)]; };
    detectBasket('el', games.filter(x => Math.abs(Date.parse(x.utc) - Date.now()) < 864e5).map(x => Object.assign({}, x, { st: elSt(x) })), 'EuroLeague', x => ['el:' + x.h.code, 'el:' + x.a.code]);
    const xml = await (await fetch(`https://api-live.euroleague.net/v1/standings?seasonCode=${season}`, H)).text();
    const tag = (t, n) => { const m = t.match(new RegExp(`<${n}>([^<]*)</${n}>`)); return m ? m[1] : ''; };
    const grp = (xml.match(/<group [\s\S]*?<\/group>/) || [''])[0];
    const standings = [...grp.matchAll(/<team>([\s\S]*?)<\/team>/g)].map(m => ({ name: tag(m[1], 'name'), code: tag(m[1], 'code'), rank: +tag(m[1], 'ranking'), g: +tag(m[1], 'totalgames'), w: +tag(m[1], 'wins'), l: +tag(m[1], 'losses'), pf: +tag(m[1], 'ptsfavour'), pa: +tag(m[1], 'ptsagainst'), dif: +tag(m[1], 'difference') }));
    const f = path.join(OUT, 'u', 'euroleague.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ _at: now.toISOString(), season, games, standings }));
  } catch (e) { console.error('falló euroleague', e.message); }
}

// Liga Nacional (Argentina) y Liga ACB (España) vía API-Sports (plan gratis: 100 pedidos/día).
// Necesita el secreto APISPORTS_KEY. Presupuesto: temporada cada 3 h, tabla cada 6 h, en vivo cada 15 min solo con partidos en juego.
const AS_KEY = process.env.APISPORTS_KEY || '';
const AS = { last: {}, ids: null };
async function asGet(q, host = 'basketball') {
  const r = await fetch(`https://v1.${host}.api-sports.io/` + q, { headers: { 'x-apisports-key': AS_KEY } });
  const j = await r.json();
  if (j.errors && Object.keys(j.errors).length) throw new Error(JSON.stringify(j.errors).slice(0, 200));
  return j;
}
async function basket(now) {
  if (!AS_KEY) return;
  const due = (k, ms) => { if (Date.now() - (AS.last[k] || 0) < ms) return false; AS.last[k] = Date.now(); return true; };
  try {
    const idf = path.join(OUT, 'u', 'apisports_ids.json');
    if (!AS.ids) { try { AS.ids = JSON.parse(fs.readFileSync(idf, 'utf8')); } catch (_) {} }
    if (!AS.ids) {
      const find = async (country, re) => { const j = await asGet('leagues?country=' + encodeURIComponent(country)); const L = (j.response || []).find(x => re.test(x.name)); return L ? { id: L.id, name: L.name, logo: L.logo, seasons: (L.seasons || []).map(s => s.season) } : null; };
      AS.ids = { lnb: await find('Argentina', /^(Liga A|LNB|Liga Nacional)/i), acb: await find('Spain', /^ACB$|Liga ACB|Liga Endesa/i) };
      fs.mkdirSync(path.dirname(idf), { recursive: true }); fs.writeFileSync(idf, JSON.stringify(AS.ids));
    }
    const season = now.getUTCMonth() >= 6 ? `${now.getUTCFullYear()}-${now.getUTCFullYear() + 1}` : `${now.getUTCFullYear() - 1}-${now.getUTCFullYear()}`;
    for (const [slug, L] of Object.entries(AS.ids || {})) {
      if (!L) continue;
      const f = path.join(OUT, 'u', `basket_${slug}.json`);
      let cur = {}; try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) {}
      const slimG = g => ({ id: g.id, ts: g.timestamp, st: g.status && g.status.short, timer: g.status && g.status.timer, stage: g.stage, week: g.week, h: { id: g.teams.home.id, n: g.teams.home.name, logo: g.teams.home.logo, s: g.scores.home.total }, a: { id: g.teams.away.id, n: g.teams.away.name, logo: g.teams.away.logo, s: g.scores.away.total } });
      let changed = false;
      if (due('g' + slug, 3 * 3600e3)) { const j = await asGet(`games?league=${L.id}&season=${season}`); cur.games = (j.response || []).map(slimG); changed = true; }
      if (due('s' + slug, 6 * 3600e3)) { const j = await asGet(`standings?league=${L.id}&season=${season}`); cur.standings = (j.response || []).map(gr => gr.map(x => ({ pos: x.position, group: x.group && x.group.name, n: x.team.name, logo: x.team.logo, pj: x.games.played, w: x.games.win.total, l: x.games.lose.total, pf: x.points.for, pa: x.points.against }))); changed = true; }
      const live = (cur.games || []).some(g => g.ts * 1000 < Date.now() && Date.now() - g.ts * 1000 < 3 * 3600e3 && !/^(FT|AOT|CANC|POST|AWD|ABD)$/.test(g.st || ''));
      if (live && due('l' + slug, 15 * 60e3)) { const j = await asGet(`games?league=${L.id}&season=${season}&date=${now.toISOString().slice(0, 10)}`); const upd = new Map((j.response || []).map(g => [g.id, slimG(g)])); cur.games = (cur.games || []).map(g => upd.get(g.id) || g); changed = true; }
      if (changed) detectBasket('as' + slug, (cur.games || []).filter(g => Math.abs(g.ts * 1000 - Date.now()) < 864e5), L.name || slug, g => ['asb:' + g.h.id, 'asb:' + g.a.id]);
      if (changed) { cur._at = now.toISOString(); cur.season = season; cur.league = L; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(cur)); }
    }
  } catch (e) { console.error('falló básquet', e.message); try { fs.writeFileSync(path.join(OUT, 'u', 'apisports_err.json'), JSON.stringify({ at: now.toISOString(), basket: e.message })); } catch (_) {} }
}

// Vóley (API-Sports): ligas argentinas
async function volley(now) {
  if (!AS_KEY) return;
  const due = (k, ms) => { if (Date.now() - (AS.last[k] || 0) < ms) return false; AS.last[k] = Date.now(); return true; };
  try {
    const idf = path.join(OUT, 'u', 'apisports_volley_ids2.json');
    if (!AS.vids) { try { AS.vids = JSON.parse(fs.readFileSync(idf, 'utf8')); } catch (_) {} }
    if (!AS.vids) {
      const j = await asGet('leagues?country=Argentina', 'volleyball');
      const all = (j.response || []).map(x => ({ id: x.id, name: x.name, type: x.type, logo: x.logo, seasons: (x.seasons || []).map(z => ({ s: z.season, cur: !!z.current, start: z.start, end: z.end })) }));
      const pick = re => all.find(x => re.test(x.name)) || null;
      AS.vids = { all, lva: pick(/^LVA$|^(?!.*(wom|fem)).*(Liga|Serie A|A1)/i), lvaf: pick(/(Liga|Serie A|A1).*(wom|fem)|(wom|fem).*(Liga|Serie A|A1)/i) };
      fs.mkdirSync(path.dirname(idf), { recursive: true }); fs.writeFileSync(idf, JSON.stringify(AS.vids));
    }
    for (const slug of ['lva', 'lvaf']) {
      const L = AS.vids[slug]; if (!L) continue;
      const cs = (L.seasons || []).find(z => z.cur) || (L.seasons || []).slice(-1)[0]; if (!cs) continue;
      const season = cs.s;
      const f = path.join(OUT, 'u', `volley_${slug}.json`);
      let cur = {}; try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) {}
      const num = v => v == null ? null : typeof v === 'object' ? (v.total != null ? v.total : null) : v;
      const slimG = g => ({ id: g.id, ts: g.timestamp, st: g.status && g.status.short, stage: g.stage || '', week: g.week || '', h: { id: g.teams.home.id, n: g.teams.home.name, logo: g.teams.home.logo, s: num(g.scores && g.scores.home) }, a: { id: g.teams.away.id, n: g.teams.away.name, logo: g.teams.away.logo, s: num(g.scores && g.scores.away) }, p: g.periods ? Object.values(g.periods).filter(x => x && x.home != null).map(x => [x.home, x.away]) : [] });
      let changed = false;
      if (due('vg' + slug, 3 * 3600e3)) { const j = await asGet(`games?league=${L.id}&season=${season}`, 'volleyball'); cur.games = (j.response || []).map(slimG); changed = true; }
      if (due('vs' + slug, 6 * 3600e3)) { const j = await asGet(`standings?league=${L.id}&season=${season}`, 'volleyball'); cur.standings = (j.response || []).map(gr => (Array.isArray(gr) ? gr : [gr]).map(x => ({ pos: x.position, group: x.group && x.group.name, n: x.team && x.team.name, logo: x.team && x.team.logo, pts: x.points, pj: x.games && x.games.played, w: x.games && x.games.win && x.games.win.total, l: x.games && x.games.lose && x.games.lose.total }))); changed = true; }
      const live = (cur.games || []).some(g => g.ts * 1000 < Date.now() && Date.now() - g.ts * 1000 < 3 * 3600e3 && !/^(FT|CANC|POST|AWD|ABD)$/.test(g.st || ''));
      if (live && due('vl' + slug, 15 * 60e3)) { const j = await asGet(`games?league=${L.id}&season=${season}&date=${now.toISOString().slice(0, 10)}`, 'volleyball'); const upd = new Map((j.response || []).map(g => [g.id, slimG(g)])); cur.games = (cur.games || []).map(g => upd.get(g.id) || g); changed = true; }
      if (changed) { cur._at = now.toISOString(); cur.season = season; cur.league = { id: L.id, name: L.name, logo: L.logo }; fs.writeFileSync(f, JSON.stringify(cur)); }
    }
  } catch (e) { console.error('falló vóley', e.message); try { fs.writeFileSync(path.join(OUT, 'u', 'apisports_err_v.json'), JSON.stringify({ at: now.toISOString(), volley: e.message })); } catch (_) {} }
}

// Natación: World Aquatics (competencias en curso). Guarda el índice y el detalle de cada prueba.
const WA = [5052];
const waDone = {};
async function aquatics(now) {
  for (const cid of WA) {
    try {
      const get = async u => { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } }); if (!r.ok) throw new Error(r.status); return r.json(); };
      const comp = await get(`https://api.worldaquatics.com/fina/competitions/${cid}/events`);
      const live = comp.IsLive || (Date.parse(comp.From) - now < 864e5 && now - Date.parse(comp.To) < 864e5);
      const dir = path.join(OUT, 'u', 'wa', String(cid)); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ _at: now.toISOString(), ...comp }));
      const slimD = [];
      for (const sp of comp.Sports || []) for (const d of sp.DisciplineList || []) {
        const fin = (d.HeatList || []).length && (d.HeatList || []).every(h => h.ResultStatus === 'OFFICIAL');
        if (fin && waDone[d.Id]) continue;
        if (!live && waDone[d.Id]) continue;
        try { const j = await get(`https://api.worldaquatics.com/fina/events/${d.Id}`); j._at = now.toISOString(); fs.writeFileSync(path.join(dir, d.Id + '.json'), JSON.stringify(j)); if (fin) waDone[d.Id] = 1; else waDone[d.Id] = waDone[d.Id] || 0; } catch (e) { console.error('falló WA', d.Id, e.message); }
        await sleep(120);
      }
      for (const sp of comp.Sports || []) for (const d of sp.DisciplineList || []) {
        let j = null; try { j = JSON.parse(fs.readFileSync(path.join(dir, d.Id + '.json'), 'utf8')); } catch (_) { continue; }
        const heats = [];
        for (const h of j.Heats || []) {
          const R = h.Results || [];
          const isSum = /Summary|^Final$/i.test(h.Name || '');
          const hasArg = R.some(x => x.NAT === 'ARG');
          if (!isSum && !hasArg) continue;
          const keep = R.filter((x, i) => /^Final$/i.test(h.Name) || x.NAT === 'ARG' || (x.Rank && x.Rank <= 8) || (!x.Rank && i < 8));
          heats.push({ n: h.Name, ph: h.PhaseName, t: h.UtcDateTime ? h.UtcDateTime + 'Z' : null, sum: isSum, r: keep.map(x => ({ k: x.Rank, h: x.HeatRank, n: x.FullName || (x.Competitors || []).map(c => c.FullName).join(', ') || x.TeamName || x.NAT, nat: x.NAT, tm: x.Time, m: x.MedalTag || '', q: x.Qualified || x.QualificationTag || '', rec: x.RecordType || '' })) });
        }
        slimD.push({ id: d.Id, n: d.DisciplineName || j.DisciplineName, g: d.Gender, st: (d.HeatList || []).map(h => [h.Phase, h.ResultStatus]), heats });
      }
      fs.writeFileSync(path.join(OUT, 'u', `wa_${cid}.json`), JSON.stringify({ _at: now.toISOString(), id: cid, name: comp.Name, city: comp.City, from: comp.From, to: comp.To, live: !!comp.IsLive, d: slimD }));
    } catch (e) { console.error('falló WA', cid, e.message); }
  }
}

// Respaldo: a veces ESPN devuelve vacío el ranking de tenis (pasó el 1/1, con el cambio de año) o la tabla del Top 14.
// Los mismos datos están en su otra API. Lo armado dura 12 h; si no se puede armar, queda el último archivo bueno.
const CORE = 'https://sports.core.api.espn.com/v2/sports/';
const coreGet = async u => { const r = await fetch(u.replace(/^http:/, 'https:'), { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } }); if (!r.ok) throw new Error('core ' + r.status); return r.json(); };
async function enTandas(list, f, n = 10) { const out = []; for (let i = 0; i < list.length; i += n) { out.push(...await Promise.all(list.slice(i, i + n).map(x => f(x).catch(() => null)))); await sleep(100); } return out; }
const hayRank = j => !!((((j || {}).rankings || [])[0] || {}).ranks || []).length;
const hayTabla = j => ((j || {}).children || []).some(c => ((c.standings || {}).entries || []).length);
async function respaldo(url, j, now) {
  const tn = url.match(/tennis\/(atp|wta)\/rankings$/), t14 = url.match(/rugby\/270559\/standings\?season=(\d{4})$/);
  const hay = tn ? hayRank : t14 ? hayTabla : null;
  if (!hay || hay(j)) return j;
  let prev = null; try { prev = JSON.parse(fs.readFileSync(path.join(OUT, 'u', ukey(url)), 'utf8')); } catch (_) {}
  if (!hay(prev)) prev = null;
  if (prev && prev._resp && now.getTime() - Date.parse(prev._resp) < 12 * 3600e3) return prev;
  try {
    let r;
    if (tn) {
      const R = await coreGet(`${CORE}tennis/leagues/${tn[1]}/rankings/${tn[1] === 'atp' ? 1 : 2}`);
      const ranks = (await enTandas((R.ranks || []).slice(0, 150), async x => { const a = await coreGet(x.athlete.$ref); return { current: x.current, previous: x.previous, points: x.points, athlete: { displayName: a.displayName, flag: (a.flag || {}).href, flagAltText: (a.flag || {}).alt } }; })).filter(x => x && x.athlete.displayName);
      r = { rankings: [{ name: R.name, ranks }] };
    } else {
      const S = await coreGet(`${CORE}rugby/leagues/270559/seasons/${t14[1]}/types/1/groups/1/standings/0`);
      const L = S.standings || [];
      const entries = (await enTandas(L, async x => { const t = await coreGet(x.team.$ref); return { team: { id: t.id, displayName: t.displayName }, stats: (((x.records || [])[0] || {}).stats || []).map(k => ({ name: k.name, value: k.value })) }; })).filter(x => x && x.team.displayName);
      r = { children: entries.length === L.length && entries.length ? [{ name: 'Top 14', standings: { entries } }] : [] }; // tabla incompleta: no se publica
    }
    if (hay(r) && (!tn || r.rankings[0].ranks.length >= 100)) { r._at = r._resp = now.toISOString(); return r; }
  } catch (e) { console.error('falló respaldo', url, e.message); }
  return prev || j;
}

const FREQ = ['golf/pga', 'golf/lpga', 'golf/eur', 'golf/liv', 'mma/ufc', 'mma/pfl', 'racing/irl'].map(p => `${BASE}${p}/scoreboard`);
async function extras(now, list) {
  let ok = 0, fail = 0;
  for (const url of list || extraUrls(now)) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
      if (!r.ok) throw new Error(r.status);
      let j = await r.json(); j._at = now.toISOString(); j = await respaldo(url, slim(url, j), now);
      writeU(url, j); ok++;
    } catch (e) { fail++; console.error('falló extra', url, e.message); }
    await sleep(100);
  }
  console.log(`tablas/rankings: ${ok} ok, ${fail} fallas`);
}

// Temporada (±4 meses) de cada liga de fútbol: para mostrar la próxima fecha y la última jugada aunque caigan fuera de los 10 días
function seasonRange(now) {
  const a = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, 1)), b = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 5, 0));
  return ymd(a) + '-' + ymd(b);
}
async function seasons(now) {
  let ok = 0, fail = 0;
  const rg = seasonRange(now);
  for (const p of leagues) {
    if (!p.startsWith('soccer/')) continue;
    const url = `${BASE}${p}/scoreboard?dates=${rg}&limit=900&lang=es&region=ar`;
    try {
      // ESPN rechaza rangos largos: se pide mes por mes y se arma un solo archivo con la misma clave que lee la app
      const [a0, b0] = rg.split('-'); let cur = new Date(Date.UTC(+a0.slice(0, 4), +a0.slice(4, 6) - 1, 1)); const endD = new Date(Date.UTC(+b0.slice(0, 4), +b0.slice(4, 6) - 1, +b0.slice(6, 8)));
      const j = { events: [], leagues: null }; const seen = new Set(); let got = 0;
      while (cur <= endD) {
        const nx = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 0)); const f = d => d.toISOString().slice(0, 10).replace(/-/g, '');
        const r = await fetch(`${BASE}${p}/scoreboard?dates=${f(cur).slice(0, 6)}&limit=300&lang=es&region=ar`, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
        if (r.ok) { const k = await r.json(); got++; if (!j.leagues) j.leagues = k.leagues; for (const e of k.events || []) if (!seen.has(e.id)) { seen.add(e.id); j.events.push(e); } }
        await sleep(120); cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 1));
      }
      if (!got) throw new Error('sin datos'); j._at = now.toISOString();
      for (const e of j.events || []) { const c = (e.competitions || [])[0]; if (c) { delete c.details; delete c.headlines; delete c.odds; delete c.statistics; for (const t of c.competitors || []) { delete t.statistics; delete t.leaders; delete t.records; } } }
      writeU(url, j); ok++;
    } catch (e) { fail++; console.error('falló temporada', p, e.message); }
    await sleep(150);
  }
  console.log(`temporadas: ${ok} ok, ${fail} fallas`);
}

// Tablas de las ligas que jugaron hoy/ayer: cada 5 min (ESPN actualiza la tabla unos minutos después del final)
async function quickStand(now) {
  const S = 'https://site.api.espn.com/apis/v2/sports/';
  const ds = [-1, 0].map(o => ymd(new Date(now.getTime() + o * 864e5)));
  const ps = leagues.filter(p => p.startsWith('soccer/') && ds.some(d => idx[d] && idx[d][p] && idx[d][p].n > 0));
  const extra = [];
  if (ds.some(d => idx[d] && idx[d]['basketball/nba'] && idx[d]['basketball/nba'].n > 0)) extra.push(`${S}basketball/nba/standings?lang=es&region=ar`);
  if (ds.some(d => idx[d] && idx[d]['football/nfl'] && idx[d]['football/nfl'].n > 0)) extra.push(`${S}football/nfl/standings?lang=es&region=ar`, `${S}football/nfl/standings?level=3`);
  for (const url of ps.map(p => `${S}${p}/standings?lang=es&region=ar`).concat(extra)) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json(); j._at = now.toISOString();
      writeU(url, j);
    } catch (e) { console.error('falló tabla', url, e.message); }
    await sleep(100);
  }
}

// ---- Avisos push por equipo: inicio, goles (fútbol) y final. Necesita el secreto FIREBASE_SA. ----
let PUSH = null; const PREV = new Map(); const QUEUE = []; let SUBS = { at: 0, list: [] };
// Avisos ya enviados (persisten entre corridas del mirror para no repetir, p. ej. "Empezó" al reiniciar)
const SENT_F = () => path.join(OUT, 'u', 'push_sent.json');
let SENT = null;
function sentLoad() { if (SENT) return SENT; SENT = new Map(); try { for (const [k, t] of Object.entries(JSON.parse(fs.readFileSync(SENT_F(), 'utf8')))) if (Date.now() - t < 48 * 3600e3) SENT.set(k, t); } catch (_) {} return SENT; }
function sentSave() { try { fs.mkdirSync(path.join(OUT, 'u'), { recursive: true }); fs.writeFileSync(SENT_F(), JSON.stringify(Object.fromEntries(SENT))); } catch (_) {} }
const RANK = { pre: 0, NS: 0, in: 1, post: 2 };
const setSeed = (id, v) => { const o = PREV.get(id); if (o && (RANK[o.st] || 0) > (RANK[v.st] || 0)) return; PREV.set(id, v); };
async function pushInit() {
  if (PUSH !== null) return PUSH; PUSH = false;
  if (!process.env.FIREBASE_SA) return PUSH;
  try {
    const admin = require('firebase-admin'); const webpush = require('web-push');
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
    const db = admin.firestore(); const ref = db.doc('config/vapid');
    let v = (await ref.get()).data();
    if (!v || !v.privateKey) { const k = webpush.generateVAPIDKeys(); v = { publicKey: k.publicKey, privateKey: k.privateKey }; await ref.set(v); }
    webpush.setVapidDetails('mailto:butaca-bot@users.noreply.github.com', v.publicKey, v.privateKey);
    fs.mkdirSync(path.join(OUT, 'u'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'u', 'vapid.json'), JSON.stringify({ publicKey: v.publicKey }));
    PUSH = { db, webpush, admin };
  } catch (e) { console.error('push: no se pudo iniciar', e.message); }
  return PUSH;
}
// Qué avisa cada deporte (benchmark FotMob / Flashscore / Sofascore / app de F1):
//  fútbol: inicio, goles (y goles anulados), rojas, entretiempo, final
//  básquet: inicio, fin de cada cuarto, final · NFL: inicio, cada anotación, entretiempo, final
//  rugby: inicio, tries, entretiempo, final · tenis: inicio, cada set, final
//  F1: inicio de cada sesión, cambio de líder en carrera (máx. 1 cada 10 min), final con podio y Colapinto
function evState(e) {
  const c = (e.competitions || [])[0]; if (!c) return null;
  const h = (c.competitors || []).find(x => x.homeAway === 'home'), a = (c.competitors || []).find(x => x.homeAway === 'away');
  if (!h || !a || !h.team || !a.team) return null;
  const reds = (c.details || []).filter(d => d.redCard).length;
  return { c, h, a, st: e.status && e.status.type && e.status.type.state, name: e.status && e.status.type && e.status.type.name, per: (e.status && e.status.period) || 0, sh: +h.score || 0, sa: +a.score || 0, reds };
}
const tnComps = j => { const out = []; for (const ev of j.events || []) for (const G of ev.groupings || []) { if (!/Singles/i.test((G.grouping && G.grouping.displayName) || '')) continue; for (const c of G.competitions || []) out.push({ ev, c }); } return out; };
const tnName = x => (x.athlete && (x.athlete.shortName || x.athlete.displayName)) || (x.roster && x.roster.displayName) || '';
const f1Order = c => (c.competitors || []).slice().sort((x, y) => (x.order || 99) - (y.order || 99));
const f1Name = x => (x && x.athlete && (x.athlete.shortName || x.athlete.displayName)) || '';
const SES = { FP1: 'Práctica 1', FP2: 'Práctica 2', FP3: 'Práctica 3', Qual: 'Clasificación', SS: 'Clasificación sprint', Sprint: 'Sprint', Race: 'Carrera' };
function seed(p, j) {
  const sport = p.split('/')[0];
  if (sport === 'tennis') { for (const { c } of tnComps(j)) setSeed('tn' + c.id, { st: c.status && c.status.type && c.status.type.state, sets: Math.max(...(c.competitors || []).map(x => (x.linescores || []).length), 0) }); return; }
  if (sport === 'racing') { for (const ev of j.events || []) for (const c of ev.competitions || []) setSeed('f1' + c.id, { st: c.status && c.status.type && c.status.type.state, lead: f1Name(f1Order(c)[0]), lt: 0 }); return; }
  for (const e of j.events || []) { const s = evState(e); if (s) setSeed('espn' + e.id, { st: s.st, name: s.name, per: s.per, sh: s.sh, sa: s.sa, reds: s.reds }); }
}
function detect(p, j) {
  const sport = p.split('/')[0];
  const lg = ((j.leagues || [])[0] || {}).name || '';
  const push = (keys, d) => QUEUE.push({ teams: keys, d });
  if (sport === 'tennis') {
    for (const { ev, c } of tnComps(j)) {
      const id = 'tn' + c.id, cs = c.competitors || []; if (cs.length < 2) continue;
      const st = c.status && c.status.type && c.status.type.state, sets = Math.max(...cs.map(x => (x.linescores || []).length), 0);
      const prev = PREV.get(id); PREV.set(id, { st, sets }); if (!prev) continue;
      const A = tnName(cs[0]), B = tnName(cs[1]); const keys = ['ev:' + id].concat(cs.map(x => 'tennis:' + ((x.athlete && x.athlete.id) || '')));
      const tour = String(ev.name || '').replace(/ presented by .*/i, '');
      const sc = n => cs.map(x => ((x.linescores || [])[n] || {}).value).join('-');
      if (prev.st === 'pre' && st === 'in') push(keys, { title: `${A} – ${B}`, body: `Empezó · ${tour}`, tag: 'ini' + id, url: './' });
      if (st === 'in' && sets > prev.sets && sets >= 2) { const n = sets - 2; const w = cs.find(x => (x.linescores || [])[n] && (x.linescores[n].winner || +x.linescores[n].value > +((cs.find(y => y !== x).linescores || [])[n] || {}).value)); push(keys, { title: `${A} – ${B}`, body: `Set ${n + 1} para ${w ? tnName(w) : ''} · ${sc(n)}`, tag: 'set' + id + '-' + n, url: './' }); }
      if (prev.st === 'in' && st === 'post') { const w = cs.find(x => x.winner); const all = Array.from({ length: sets }, (_, n) => sc(n)).join(' '); push(keys, { title: `${A} – ${B}`, body: `${w ? 'Ganó ' + tnName(w) : 'Final'} · ${all} · ${tour}`, tag: 'fin' + id, url: './' }); }
    }
    return;
  }
  if (sport === 'racing') {
    for (const ev of j.events || []) for (const c of ev.competitions || []) {
      const id = 'f1' + c.id, st = c.status && c.status.type && c.status.type.state, ord = f1Order(c), lead = f1Name(ord[0]);
      const prev = PREV.get(id); PREV.set(id, { st, lead, lt: prev ? prev.lt : 0 }); if (!prev) continue;
      const ab = c.type && (c.type.abbreviation || c.type.text); const ses = SES[ab] || ab || 'Sesión';
      const gp = 'GP ' + String(ev.shortName || ev.name || '').replace(/Grand Prix/i, '').trim();
      const keys = ['f1:all', 'ev:' + id].concat(ord.map(x => 'f1:' + ((x.athlete && x.athlete.id) || '')));
      const col = ord.findIndex(x => /Colapinto/i.test(f1Name(x)));
      if (prev.st === 'pre' && st === 'in') push(keys, { title: `${gp} · ${ses}`, body: ses === 'Carrera' ? 'Largó la carrera' : 'Empezó la sesión', tag: 'ini' + id, url: './' });
      if (st === 'in' && ses === 'Carrera' && lead && prev.lead && lead !== prev.lead && Date.now() - prev.lt > 10 * 60e3) { PREV.get(id).lt = Date.now(); push(keys, { title: `${gp} · ${ses}`, body: `Nuevo líder: ${lead}` + (col >= 0 ? ` · Colapinto ${col + 1}°` : ''), tag: 'lid' + id, url: './' }); }
      if (prev.st === 'in' && st === 'post') push(keys, { title: `${gp} · ${ses}`, body: 'Final · ' + ord.slice(0, 3).map((x, i) => `${i + 1}° ${f1Name(x)}`).join(' · ') + (col >= 0 ? ` · Colapinto ${col + 1}°` : ''), tag: 'fin' + id, url: './' });
    }
    return;
  }
  for (const e of j.events || []) {
    const s = evState(e); if (!s) continue; const id = 'espn' + e.id;
    const prev = PREV.get(id); PREV.set(id, { st: s.st, name: s.name, per: s.per, sh: s.sh, sa: s.sa, reds: s.reds });
    if (!prev) continue;
    const tn = t => { const x = String(t.shortDisplayName || '').trim(); return !x || /^[A-Z]{2,5}$/.test(x) ? t.displayName : x; }; const H = tn(s.h.team), A = tn(s.a.team);
    const keys = ['ev:' + id, sport + ':' + s.h.team.id, sport + ':' + s.a.team.id];
    const score = SCO(H, s.sh, s.sa, A), vs = VS(H, A), lgs = LGS(lg);
    const ico = { soccer: '⚽', basketball: '🏀', football: '🏈', rugby: '🏉' }[sport] || '•';
    if (prev.st === 'pre' && s.st === 'in') push(keys, { title: vs, body: `Empezó · ${lgs}`, tag: 'ini' + id, url: './' });
    // "Hoy juega": a quienes siguen al equipo (favorito), ~3 h antes, para que activen los avisos del partido
    { const dt = Date.parse(e.date) - Date.now(); if (s.st === 'pre' && dt > 0 && dt <= 3 * 3600e3) { const hs = Math.max(1, Math.round(dt / 3600e3)); QUEUE.push({ teams: keys.slice(1), fav: true, d: { title: vs, body: `Hoy, en ${dt < 50 * 60e3 ? 'menos de 1 hora' : hs === 1 ? '1 hora' : hs + ' horas'} · ${lgs}\nTocá para ver dónde verlo`, tag: 'hoy' + id, url: './' } }); } }
    if (s.st === 'in' || (prev.st === 'in' && s.st === 'post')) {
      const dh = s.sh - prev.sh, da = s.sa - prev.sa;
      if (sport === 'soccer') {
        if (dh > 0 || da > 0) { const det = (s.c.details || []).filter(d => d.scoringPlay); const last = det[det.length - 1]; const who = last && last.athletesInvolved && last.athletesInvolved[0] ? last.athletesInvolved[0].shortName || last.athletesInvolved[0].displayName : ''; const min = last && last.clock ? last.clock.displayValue : '';
          push(keys, { title: score, body: `Gol de ${sn(dh > 0 ? H : A)}` + (who || min ? ` · ${who} ${min}`.trimEnd() : ''), tag: 'gol' + id + '-' + s.sh + '-' + s.sa, url: './' }); }
        else if (dh < 0 || da < 0) push(keys, { title: score, body: 'Gol anulado', tag: 'anu' + id + '-' + s.sh + '-' + s.sa, url: './' });
        if (s.reds > prev.reds) { const r = (s.c.details || []).filter(d => d.redCard).pop(); const who = r && r.athletesInvolved && r.athletesInvolved[0] ? r.athletesInvolved[0].shortName || r.athletesInvolved[0].displayName : ''; const tm = r && r.team && (r.team.id === s.h.team.id ? H : r.team.id === s.a.team.id ? A : ''); push(keys, { title: score, body: `Roja${tm ? ' para ' + sn(tm) : ''} · ${who} ${(r && r.clock && r.clock.displayValue) || ''}`.trim(), tag: 'roja' + id + '-' + s.reds, url: './' }); }
        if (s.name === 'STATUS_HALFTIME' && prev.name !== 'STATUS_HALFTIME') push(keys, { title: score, body: `Entretiempo · ${lgs}`, tag: 'et' + id, url: './' });
        // Alargue y penales (ESPN: período 3-4 = tiempo extra, 5 = penales)
        const pen = x => x.per >= 5 || /SHOOTOUT|PENALT/i.test(x.name || '');
        if (s.st === 'in' && s.per >= 3 && prev.per <= 2 && !pen(s)) push(keys, { title: score, body: `Se va al alargue (tiempo extra) · ${lgs}`, tag: 'ext' + id, url: './' });
        if (s.st === 'in' && pen(s) && !pen(prev)) push(keys, { title: score, body: `Se define por penales · ${lgs}`, tag: 'pen' + id, url: './' });
      } else if (sport === 'basketball') {
        if (s.per > prev.per && prev.per >= 1 && s.st === 'in') push(keys, { title: score, body: prev.per === 4 ? `Empate: se va a tiempo extra · ${lgs}` : `Fin del ${prev.per < 4 ? prev.per + '° cuarto' : 'tiempo extra'}${prev.per > 4 ? ': otro tiempo extra' : ''} · ${lgs}`, tag: 'q' + id + '-' + prev.per, url: './' });
      } else if (sport === 'football') {
        for (const [d, t] of [[dh, H], [da, A]]) if (d > 0) push(keys, { title: score, body: `${d >= 6 ? 'Touchdown' : d === 3 ? 'Field goal' : d === 2 ? 'Safety / conversión' : 'Punto extra'} de ${sn(t)}`, tag: 'td' + id + '-' + s.sh + '-' + s.sa, url: './' });
        if (s.per === 3 && prev.per === 2) push(keys, { title: score, body: `Entretiempo · ${lgs}`, tag: 'et' + id, url: './' });
        if (s.per === 5 && prev.per === 4 && s.st === 'in') push(keys, { title: score, body: `Empate: se va a tiempo extra · ${lgs}`, tag: 'ot' + id, url: './' });
      } else if (sport === 'rugby') {
        for (const [d, t] of [[dh, H], [da, A]]) if (d >= 5) push(keys, { title: score, body: `Try de ${sn(t)}`, tag: 'try' + id + '-' + s.sh + '-' + s.sa, url: './' });
        if (s.name === 'STATUS_HALFTIME' && prev.name !== 'STATUS_HALFTIME') push(keys, { title: score, body: `Entretiempo · ${lgs}`, tag: 'et' + id, url: './' });
      }
    }
    if (prev.st === 'in' && s.st === 'post') {
      const ph = s.h.shootoutScore, pa = s.a.shootoutScore, hasPen = ph != null && pa != null && (+ph || +pa);
      const aet = /AET|EXTRA|_OT\b|OVERTIME/i.test(s.name || '') || (sport === 'soccer' ? s.per >= 3 : s.per >= 5);
      const body = hasPen ? `Final · ganó ${sn(+ph > +pa ? H : A)} ${Math.max(+ph, +pa)}-${Math.min(+ph, +pa)} en penales · ${lgs}`
        : aet ? `Final después del ${sport === 'soccer' ? 'alargue' : 'tiempo extra'} · ${lgs}` : `Final · ${lgs}`;
      push(keys, { title: score, body, tag: 'fin' + id, url: './' });
    }
  }
}
// Básquet de fuentes propias (EuroLeague, API-Sports): inicio, cuartos y final
function detectBasket(idPrefix, games, lg, keyOf) {
  for (const g of games) {
    const id = idPrefix + g.id; const st = g.st; const prev = PREV.get(id); PREV.set(id, { st }); if (!prev || prev.st === st) continue;
    const keys = ['ev:' + id].concat(keyOf(g)); const score = SCO(g.h.ed || g.h.ab || g.h.n, g.h.s, g.a.s, g.a.ed || g.a.ab || g.a.n);
    const Q = { Q1: 1, Q2: 2, Q3: 3, Q4: 4, OT: 5 };
    if ((prev.st === 'NS' || prev.st === 'pre') && (Q[st] || st === 'in')) QUEUE.push({ teams: keys, d: { title: VS(g.h.ed || g.h.ab || g.h.n, g.a.ed || g.a.ab || g.a.n), body: `Empezó · ${lg}`, tag: 'ini' + id, url: './' } });
    else if (Q[prev.st] && (Q[st] > Q[prev.st] || st === 'HT' || st === 'BT')) QUEUE.push({ teams: keys, d: { title: score, body: `Fin del ${Q[prev.st] <= 4 ? Q[prev.st] + '° cuarto' : 'alargue'} · ${lg}`, tag: 'q' + id + '-' + prev.st, url: './' } });
    if (/^(FT|AOT|post)$/.test(st) && !/^(FT|AOT|post)$/.test(prev.st)) QUEUE.push({ teams: keys, d: { title: score, body: `Final · ${lg}`, tag: 'fin' + id, url: './' } });
  }
}
async function flushPush() {
  if (!QUEUE.length) return; const P = await pushInit(); if (!P) { QUEUE.length = 0; return; }
  try {
    if (Date.now() - SUBS.at > 120e3) { const q = await P.db.collection('users').where('push.on', '==', true).get(); SUBS = { at: Date.now(), list: q.docs.map(d => ({ ref: d.ref, teams: new Set((d.data().push || {}).teams || []), fav: new Set((d.data().push || {}).fav || []), tz: (d.data().push || {}).tz || '', dig: (d.data().push || {}).dig !== false, pre: (d.data().push || {}).pre == null ? 15 : +(d.data().push || {}).pre, subs: (d.data().push || {}).subs || {}, man: (d.data().push || {}).man || [] })) }; }
    const S = sentLoad(); const items = QUEUE.splice(0).filter(it => { const k = it.d.tag; if (!k) return true; if (S.has(k)) return false; S.set(k, Date.now()); return true; }); sentSave();
    if (!items.length) return;
    for (const u of SUBS.list) for (const it of items) {
      if (it.fav ? !it.teams.some(t => u.fav.has(t) || u.teams.has(t)) : !it.teams.some(t => u.teams.has(t))) continue;
      for (const [h, sub] of Object.entries(u.subs)) {
        try { await P.webpush.sendNotification(sub, JSON.stringify(it.d), { TTL: 3600 }); }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { delete u.subs[h]; await u.ref.update({ ['push.subs.' + h]: P.admin.firestore.FieldValue.delete() }).catch(() => {}); } else console.error('push', e.statusCode || e.message); }
      }
    }
    console.log(`avisos enviados: ${items.length} eventos`);
  } catch (e) { console.error('push: error', e.message); }
}


// ---- Resumen diario: a las 9 (hora de cada usuario), lo que juega hoy de lo que sigue ----
async function digest() {
  const P = await pushInit(); if (!P) return;
  try {
    if (Date.now() - SUBS.at > 120e3) { const q = await P.db.collection('users').where('push.on', '==', true).get(); SUBS = { at: Date.now(), list: q.docs.map(d => ({ ref: d.ref, teams: new Set((d.data().push || {}).teams || []), fav: new Set((d.data().push || {}).fav || []), tz: (d.data().push || {}).tz || '', dig: (d.data().push || {}).dig !== false, pre: (d.data().push || {}).pre == null ? 15 : +(d.data().push || {}).pre, subs: (d.data().push || {}).subs || {}, man: (d.data().push || {}).man || [] })) }; }
    let IX = null; try { IX = JSON.parse(fs.readFileSync(path.join(OUT, 'seo', 'index.json'), 'utf8')); } catch (_) { return; }
    const tid = IX.tid || {}; const S = sentLoad(); let n = 0;
    for (const u of SUBS.list) {
      if (!u.dig || !u.tz || !Object.keys(u.subs).length) continue;
      let hr, day; try { const f = new Intl.DateTimeFormat('en-CA', { timeZone: u.tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()); const g = t => (f.find(x => x.type === t) || {}).value; hr = +g('hour'); day = `${g('year')}-${g('month')}-${g('day')}`; } catch (_) { continue; }
      if (hr !== 9) continue; const tag = 'dig' + day + hkey(u.ref.id).replace('.json', ''); if (S.has(tag)) continue;
      const keys = new Set([...u.fav, ...u.teams]); if (!keys.size) continue;
      const loc = t => new Intl.DateTimeFormat('en-CA', { timeZone: u.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
      const hm = t => new Intl.DateTimeFormat('es-AR', { timeZone: u.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
      const items = [];
      for (const e of IX.ev || []) { if (e.st !== 'pre' || loc(e.t) !== day) continue; if (!(keys.has(tid[e.hs]) || keys.has(tid[e.as]))) continue; items.push({ t: e.t, txt: `${hm(e.t)}  ${VS(e.h, e.a)}${e.tv ? ' · ' + e.tv[0] : ''}` }); }
      if (keys.has('f1:all')) { try { for (const f of fs.readdirSync(path.join(OUT, 'sb', 'racing_f1'))) { const j = JSON.parse(fs.readFileSync(path.join(OUT, 'sb', 'racing_f1', f), 'utf8')); for (const ev of j.events || []) for (const c of ev.competitions || []) { const ab = c.type && c.type.abbreviation; const nm = { Qual: 'Clasificación', Race: 'Carrera', Sprint: 'Sprint', SR: 'Sprint' }[ab]; if (!nm || loc(c.date) !== day || (c.status && c.status.type && c.status.type.state) !== 'pre') continue; if (!items.some(x => x.id === c.id)) items.push({ id: c.id, t: c.date, txt: `F1 ${nm} ${hm(c.date)}` }); } } } catch (_) {} }
      if (!items.length) { S.set(tag, Date.now()); continue; }
      items.sort((a, b) => a.t.localeCompare(b.t));
      const d = { title: items.length === 1 ? items[0].txt : `Hoy: ${items.length} partidos de lo que seguís`, body: items.length === 1 ? 'Hoy · Tocá para ver dónde verlo' : items.slice(0, 4).map(x => x.txt).join('\n') + (items.length > 4 ? ` · y ${items.length - 4} más` : ''), tag, url: './' };
      for (const [h, sub] of Object.entries(u.subs)) { try { await P.webpush.sendNotification(sub, JSON.stringify(d), { TTL: 3 * 3600 }); } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { delete u.subs[h]; await u.ref.update({ ['push.subs.' + h]: P.admin.firestore.FieldValue.delete() }).catch(() => {}); } } }
      S.set(tag, Date.now()); n++;
    }
    if (n) { sentSave(); console.log('resumen diario enviado a ' + n); }
  } catch (e) { console.error('resumen diario', e.message); }
}


// ---- Aviso previo: X minutos antes (lo elige cada usuario, 15 por defecto) de lo que sigue ----
async function preStart() {
  const P = await pushInit(); if (!P || !SUBS.list) return;
  let IX = null; try { IX = JSON.parse(fs.readFileSync(path.join(OUT, 'seo', 'index.json'), 'utf8')); } catch (_) { return; }
  const now = Date.now(), tid = IX.tid || {}, up = [];
  for (const e of IX.ev || []) { const dt = Date.parse(e.t) - now; if (e.st === 'pre' && dt > 0 && dt <= 61 * 60e3) up.push({ id: e.id, t: e.t, dt, keys: [tid[e.hs], tid[e.as]].filter(Boolean), title: VS(e.h, e.a), body: `${LGS(e.c)}${e.tv ? ' · ' + e.tv[0] : ''}` }); }
  try { for (const f of fs.readdirSync(path.join(OUT, 'sb', 'racing_f1'))) { const j = JSON.parse(fs.readFileSync(path.join(OUT, 'sb', 'racing_f1', f), 'utf8')); for (const ev of j.events || []) for (const c of ev.competitions || []) { const nm = { Qual: 'Clasificación', Race: 'Carrera', Sprint: 'Sprint', SR: 'Sprint' }[c.type && c.type.abbreviation]; const dt = Date.parse(c.date) - now; if (!nm || dt <= 0 || dt > 61 * 60e3 || up.some(x => x.id === 'f1' + c.id)) continue; up.push({ id: 'f1' + c.id, t: c.date, dt, keys: ['f1:all'], title: `F1 · ${String(ev.name || '').replace(/^.*?(Gran Premio|Grand Prix)/i, 'GP')} · ${nm}`, body: 'Fórmula 1' }); } } } catch (_) {}
  const S = sentLoad(); let n = 0;
  // Eventos cargados a mano (hockey, etc.): aviso antes del inicio para quien tocó la campanita
  for (const u of SUBS.list) {
    if (!Object.keys(u.subs).length) continue;
    for (const x of u.man || []) {
      const dt = Date.parse(x.t) - now; if (!(dt > 0 && dt <= (u.pre || 15) * 60e3)) continue;
      const tag = 'man' + String(x.k).replace(/[^A-Za-z0-9]/g, '') + hkey(u.ref.id).replace('.json', ''); if (S.has(tag)) continue; S.set(tag, now);
      const m = Math.max(1, Math.round(dt / 60e3)); const d = { title: x.n || 'Butaca', body: `Empieza en ${m} min${x.c ? ' · ' + x.c : ''}`, tag, url: './' };
      for (const [h, sub] of Object.entries(u.subs)) { try { await P.webpush.sendNotification(sub, JSON.stringify(d), { TTL: 1800 }); } catch (er) { if (er.statusCode === 404 || er.statusCode === 410) { delete u.subs[h]; await u.ref.update({ ['push.subs.' + h]: P.admin.firestore.FieldValue.delete() }).catch(() => {}); } } }
      n++;
    }
  }
  if (!up.length) { if (n) sentSave(S); return; }
  for (const u of SUBS.list) {
    if (!u.pre || !Object.keys(u.subs).length) continue; const keys = new Set([...u.fav, ...u.teams]);
    for (const e of up) {
      if (e.dt > u.pre * 60e3 || !e.keys.some(k => keys.has(k))) continue;
      const tag = 'pre' + e.id + hkey(u.ref.id).replace('.json', ''); if (S.has(tag)) continue; S.set(tag, now);
      const m = Math.max(1, Math.round(e.dt / 60e3)); const d = { title: e.title, body: `Empieza en ${m} min · ${e.body}`, tag, url: './' };
      for (const [h, sub] of Object.entries(u.subs)) { try { await P.webpush.sendNotification(sub, JSON.stringify(d), { TTL: 1800 }); } catch (er) { if (er.statusCode === 404 || er.statusCode === 410) { delete u.subs[h]; await u.ref.update({ ['push.subs.' + h]: P.admin.firestore.FieldValue.delete() }).catch(() => {}); } } }
      n++;
    }
  }
  if (n) { sentSave(); console.log('avisos previos enviados: ' + n); }
}

// cargar lo que ya existe para que el índice esté completo desde el arranque
function loadExisting() {
try {
  for (const dir of fs.readdirSync(path.join(OUT, 'sb'))) {
    const p = dir.replace('_', '/');
    for (const f of fs.readdirSync(path.join(OUT, 'sb', dir))) {
      try { const j = JSON.parse(fs.readFileSync(path.join(OUT, 'sb', dir, f), 'utf8')); note(p, f.replace('.json', ''), j); seed(p, j); } catch (_) {}
    }
  }
} catch (_) {}
}

// Rugby: ESPN a veces manda el mismo partido dos veces, con otros ids y la localía invertida (Bordeaux–Perpignan, 2/1/2027). Queda uno solo: el que trae estadio (mismo filtro que en index.html)
const sinDup=evs=>{const GEN=/^(stade|rugby|racing|club|union|city|united)$/,tk=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>3&&!GEN.test(w)),eq=(x,y)=>x.some(w=>y.includes(w));
  const inf=ev=>{const c=((ev&&ev.competitions)||[])[0]||{};return {lg:((ev&&ev.uid||'').match(/l:(\d+)/)||[])[1],t:Date.parse(ev&&ev.date),n:(c.competitors||[]).map(x=>tk(x.team&&x.team.displayName)),v:c.venue&&c.venue.fullName?1:0}};
  const out=[];for(const ev of evs||[]){const a=inf(ev);const i=a.lg&&a.n.length===2?out.findIndex(o=>{const b=inf(o);return b.lg===a.lg&&b.n.length===2&&Math.abs(b.t-a.t)<3*3600e3&&((eq(a.n[0],b.n[0])&&eq(a.n[1],b.n[1]))||(eq(a.n[0],b.n[1])&&eq(a.n[1],b.n[0])))}):-1;
    if(i<0)out.push(ev);else if(a.v&&!inf(out[i]).v)out[i]=ev}
  return out};
async function get(p, d, now) {
  const r = await fetch(`${BASE}${p}/scoreboard?dates=${d}&lang=es&region=ar`, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json();
  if (p.startsWith('rugby/')) j.events = sinDup(j.events);
  isHot(j, now.getTime()) ? hot.add(p + '|' + d) : hot.delete(p + '|' + d);
  try { detect(p, j); } catch (_) {}
  j._at = now.toISOString();
  const f = path.join(OUT, 'sb', p.replace(/\//g, '_'), d + '.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(j));
  note(p, d, j);
}

const FAR = [-3, -2, 2, 3, 4, 5, 6, 7, 8, 9, 10];
let farI = 0;
async function pass(n) {
  const now = new Date();
  const day = o => ymd(new Date(now.getTime() + o * 864e5));
  const jobs = [];
  const seen = new Set();
  const add = (p, d) => { const k = p + '|' + d; if (!seen.has(k)) { seen.add(k); jobs.push([p, d]); } };
  let what;
  if (n % 3 === 0) { what = 'ayer/hoy/mañana'; for (const p of leagues) for (const o of [-1, 0, 1]) add(p, day(o)); }
  else { const o = FAR[farI++ % FAR.length]; what = 'día ' + (o > 0 ? '+' : '') + o; for (const p of leagues) add(p, day(o)); }
  const range = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  let ok = 0, fail = 0;
  for (const [p, d] of jobs) {
    try { await get(p, d, now); ok++; } catch (e) { fail++; console.error('falló', p, d, e.message); }
    await sleep(100);
  }
  writeIndex(now, { ok, fail, jobs: jobs.length, what });
  console.log(`${now.toISOString()} vuelta ${n} (${what}): ${jobs.length} pedidos, ${ok} ok, ${fail} fallas, en vivo: ${[...hot].join(' ') || '-'}`);
}

function writeIndex(now, st) {
  const day = o => ymd(new Date(now.getTime() + o * 864e5));
  const keep = new Set([-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(day));
  for (const d of Object.keys(idx)) {
    if (!keep.has(d)) continue;
    const f = path.join(OUT, 'day', d + '.json');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ _at: now.toISOString(), leagues: idx[d] }));
    const B = { _at: now.toISOString(), sb: {} };
    for (const p of Object.keys(idx[d])) { if (!idx[d][p].n || !leagues.includes(p)) continue; try { const j = JSON.parse(fs.readFileSync(path.join(OUT, 'sb', p.replace(/\//g, '_'), d + '.json'), 'utf8')); for (const l of j.leagues || []) delete l.calendar; for (const e of j.events || []) { delete e.links; for (const c of e.competitions || []) { delete c.headlines; delete c.odds; delete c.tickets; } } B.sb[p] = j; } catch (_) {} }
    fs.mkdirSync(path.join(OUT, 'd'), { recursive: true }); fs.writeFileSync(path.join(OUT, 'd', d + '.json'), JSON.stringify(B));
  }
  // datos.butacadeportes.com es solo para la app: que Google no lo rastree ni lo reporte como error
  try { fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n'); } catch (_) {}
  fs.writeFileSync(path.join(OUT, 'status.json'), JSON.stringify(Object.assign({ at: now.toISOString(), leagues: leagues.length, hot: [...hot], espnPause: ESPN_PAUSE > Date.now() ? new Date(ESPN_PAUSE).toISOString() : null }, st)));
}


// ---- World Rugby (Circuito Seven y torneos de World Rugby): avisos de inicio, entretiempo y final ----
const WRN = { 'South Africa': 'Sudáfrica', 'New Zealand': 'Nueva Zelanda', France: 'Francia', 'Great Britain': 'Gran Bretaña', Fiji: 'Fiyi', Spain: 'España', USA: 'Estados Unidos', 'United States': 'Estados Unidos', Ireland: 'Irlanda', Japan: 'Japón', Canada: 'Canadá', England: 'Inglaterra', Scotland: 'Escocia', Wales: 'Gales', Italy: 'Italia', Brazil: 'Brasil', Germany: 'Alemania', Belgium: 'Bélgica', Netherlands: 'Países Bajos', China: 'China', Kenya: 'Kenia', Uruguay: 'Uruguay', Samoa: 'Samoa', Tonga: 'Tonga', Chile: 'Chile', Portugal: 'Portugal', Argentina: 'Argentina', Australia: 'Australia', Poland: 'Polonia', Mexico: 'México', Colombia: 'Colombia', Paraguay: 'Paraguay', 'Hong Kong China': 'Hong Kong' };
const wrName = n => { const raw = String(n || ''), b = raw.replace(/ 7s$/, '').trim(); if (b === 'Argentina' && / 7s$/.test(raw)) return 'Pumas 7'; return WRN[b] || b; };
const PREVW = new Map(); let WRSEEDED = false;
async function wrPoll() {
  try {
    const iso = t => new Date(t).toISOString().slice(0, 10), d0 = iso(Date.now() - 864e5), d1 = iso(Date.now() + 864e5);
    const r = await fetch(`https://api.wr-rims-prod.pulselive.com/rugby/v3/match?startDate=${d0}&endDate=${d1}&pageSize=100&page=0`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) return; const j = await r.json();
    for (const m of j.content || []) {
      if (!m.teams || m.teams.length < 2) continue;
      const id = 'wr' + m.matchId, st = m.status || 'U', sc = m.scores || [0, 0];
      const A = wrName(m.teams[0].name), B = wrName(m.teams[1].name);
      const lg = (m.events && m.events[0] && m.events[0].label) || m.competition || 'Rugby';
      const keys = ['ev:' + id, 'wr:' + m.teams[0].id, 'wr:' + m.teams[1].id];
      const prev = PREVW.get(id); PREVW.set(id, { st, sc: sc.join('-') });
      if (!WRSEEDED || !prev) continue;
      const score = SCO(A, sc[0], sc[1], B);
      if (prev.st === 'U' && st !== 'U' && st !== 'C') QUEUE.push({ teams: keys, d: { title: VS(A, B), body: `Empezó · ${lg}`, tag: 'ini' + id, url: './' } });
      if (st === 'LHT' && prev.st !== 'LHT') QUEUE.push({ teams: keys, d: { title: score, body: `Entretiempo · ${lg}`, tag: 'ht' + id, url: './' } });
      if (st === 'C' && prev.st !== 'C') QUEUE.push({ teams: keys, d: { title: score, body: `Final · ${lg}`, tag: 'fin' + id, url: './' } });
    }
    WRSEEDED = true;
  } catch (e) { console.error('world rugby', e.message); }
}

// En vivo: vuelta propia cada ~40 s, independiente de las tareas largas
async function hotLoop(end) {
  while (Date.now() < end) {
    const t0 = Date.now(), now = new Date();
    let ok = 0;
    for (const k of [...hot]) { const [p, d] = k.split('|'); try { await get(p, d, now); ok++; } catch (e) { console.error('falló en vivo', k, e.message); } await sleep(80); }
    if (ok) { writeIndex(now, { what: 'en vivo', jobs: ok }); publish(); }
    await wrPoll();
    await flushPush();
    await sleep(Math.max(40e3 - (Date.now() - t0), 3e3));
  }
}

const R2 = require('./r2');
const SEO = require('./seo');
let R2BUSY = false;
function publish() {
  if (!R2BUSY) { R2BUSY = true; R2.sync(OUT).catch(e => console.error('r2', e.message)).finally(() => { R2BUSY = false; }); }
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
  loadExisting();
  await pushInit();
  const end = Date.now() + LOOP_MIN * 60e3;
  if (LOOP_MIN) hotLoop(end - 30e3);
  let n = 0;
  do {
    const t0 = Date.now();
    await pass(n);
    if (n % 15 === 1) await extras(new Date());
    else if (n % 5 === 3) await quickStand(new Date());
    if (n % 3 === 0) await euroleague(new Date());
    if (n % 6 === 2) await ncaaf(new Date());
    if (n % 3 === 1) await fihPL(new Date());
    if (n % 3 === 1) await aquatics(new Date());
    if (n % 2 === 0) await extras(new Date(), FREQ);
    if (process.env.AS_ON) await basket(new Date()); // plan gratis de API-Sports no da la temporada actual
    if (process.env.AS_ON) await volley(new Date());
    await flushPush();
    await digest();
    await preStart();
    if (n % 60 === 2) await seasons(new Date());
    if (n % 5 === 0) { try { const k = SEO.build(OUT, html); if (k) console.log('seo: ' + k + ' partidos'); } catch (e) { console.error('seo', e.message); } }
    if (LOOP_MIN) publish();
    n++;
    const wait = 60e3 - (Date.now() - t0);
    if (LOOP_MIN && Date.now() + Math.max(wait, 0) < end) await sleep(Math.max(wait, 3e3)); else break;
  } while (true);
})();
