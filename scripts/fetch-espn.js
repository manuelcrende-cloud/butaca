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
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hot = new Set(); // "liga|fecha" con partidos en vivo o cercanos
const idx = {};        // fecha -> { liga: {n, logo} }

function isHot(j, now) {
  return (j.events || []).some(e => {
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
function extraUrls(now) {
  const S = 'https://site.api.espn.com/apis/v2/sports/';
  const Y = now.getUTCFullYear(), RY = Y + (now.getUTCMonth() >= 7 ? 1 : 0);
  const u = [];
  for (const p of leagues) if (p.startsWith('soccer/')) { u.push(`${S}${p}/standings?lang=es&region=ar`, `${BASE}${p}/statistics`); }
  u.push(`${S}basketball/nba/standings?lang=es&region=ar`, `${S}football/nfl/standings?lang=es&region=ar`, `${S}football/nfl/standings?level=3`, `${S}racing/f1/standings`);
  for (const id of [270559, 267979, 271937, 270557]) u.push(`${S}rugby/${id}/standings?season=${RY}`);
  u.push(`${S}rugby/242041/standings`, `${S}rugby/271937/standings?season=${RY - 1}`);
  for (const p of ['soccer/conmebol.libertadores', 'soccer/uefa.champions', 'soccer/conmebol.sudamericana', 'soccer/uefa.europa', 'soccer/uefa.europa.conf']) u.push(`${BASE}${p}/scoreboard?dates=${Y}&limit=500&lang=es&region=ar`);
  u.push(`${BASE}tennis/atp/scoreboard?dates=${Y}`, `${BASE}tennis/wta/scoreboard?dates=${Y}`, `${BASE}tennis/atp/rankings`, `${BASE}tennis/wta/rankings`);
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

// EuroLeague (API oficial pública): calendario completo + tabla, en un archivo liviano
async function euroleague(now) {
  try {
    const season = 'E' + (now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1);
    const H = { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)', Accept: 'application/json' } };
    const g = await (await fetch(`https://api-live.euroleague.net/v2/competitions/E/seasons/${season}/games`, H)).json();
    const side = x => ({ n: x.club.name, ab: x.club.abbreviatedName, ed: x.club.editorialName, crest: x.club.images && x.club.images.crest, s: x.score });
    const games = (g.data || []).map(x => ({ id: x.identifier, round: x.round, phase: x.phaseType && x.phaseType.name, utc: x.utcDate, played: x.played, status: x.gameStatus, h: side(x.local), a: side(x.road), venue: x.venue && x.venue.name }));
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
async function asGet(q) {
  const r = await fetch('https://v1.basketball.api-sports.io/' + q, { headers: { 'x-apisports-key': AS_KEY } });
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
      const slimG = g => ({ id: g.id, ts: g.timestamp, st: g.status && g.status.short, timer: g.status && g.status.timer, stage: g.stage, week: g.week, h: { n: g.teams.home.name, logo: g.teams.home.logo, s: g.scores.home.total }, a: { n: g.teams.away.name, logo: g.teams.away.logo, s: g.scores.away.total } });
      let changed = false;
      if (due('g' + slug, 3 * 3600e3)) { const j = await asGet(`games?league=${L.id}&season=${season}`); cur.games = (j.response || []).map(slimG); changed = true; }
      if (due('s' + slug, 6 * 3600e3)) { const j = await asGet(`standings?league=${L.id}&season=${season}`); cur.standings = (j.response || []).map(gr => gr.map(x => ({ pos: x.position, group: x.group && x.group.name, n: x.team.name, logo: x.team.logo, pj: x.games.played, w: x.games.win.total, l: x.games.lose.total, pf: x.points.for, pa: x.points.against }))); changed = true; }
      const live = (cur.games || []).some(g => g.ts * 1000 < Date.now() && Date.now() - g.ts * 1000 < 3 * 3600e3 && !/^(FT|AOT|CANC|POST|AWD|ABD)$/.test(g.st || ''));
      if (live && due('l' + slug, 15 * 60e3)) { const j = await asGet(`games?league=${L.id}&season=${season}&date=${now.toISOString().slice(0, 10)}`); const upd = new Map((j.response || []).map(g => [g.id, slimG(g)])); cur.games = (cur.games || []).map(g => upd.get(g.id) || g); changed = true; }
      if (changed) { cur._at = now.toISOString(); cur.season = season; cur.league = L; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(cur)); }
    }
  } catch (e) { console.error('falló básquet', e.message); }
}

async function extras(now) {
  let ok = 0, fail = 0;
  for (const url of extraUrls(now)) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
      if (!r.ok) throw new Error(r.status);
      let j = await r.json(); j._at = now.toISOString(); j = slim(url, j);
      const f = path.join(OUT, 'u', ukey(url)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(j)); ok++;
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
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json(); j._at = now.toISOString();
      for (const e of j.events || []) { const c = (e.competitions || [])[0]; if (c) { delete c.details; delete c.headlines; delete c.odds; delete c.statistics; for (const t of c.competitors || []) { delete t.statistics; delete t.leaders; delete t.records; } } }
      const f = path.join(OUT, 'u', ukey(url)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(j)); ok++;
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
      const f = path.join(OUT, 'u', ukey(url)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(j));
    } catch (e) { console.error('falló tabla', url, e.message); }
    await sleep(100);
  }
}

// ---- Avisos push por equipo: inicio, goles (fútbol) y final. Necesita el secreto FIREBASE_SA. ----
let PUSH = null; const PREV = new Map(); const QUEUE = []; let SUBS = { at: 0, list: [] };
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
function evState(e) {
  const c = (e.competitions || [])[0]; if (!c) return null;
  const h = (c.competitors || []).find(x => x.homeAway === 'home'), a = (c.competitors || []).find(x => x.homeAway === 'away');
  if (!h || !a || !h.team || !a.team) return null;
  return { c, h, a, st: e.status && e.status.type && e.status.type.state, sh: +h.score || 0, sa: +a.score || 0 };
}
function seed(p, j) { for (const e of j.events || []) { const s = evState(e); if (s) PREV.set(e.id, { st: s.st, sh: s.sh, sa: s.sa }); } }
function detect(p, j) {
  const sport = p.split('/')[0];
  for (const e of j.events || []) {
    const s = evState(e); if (!s) continue;
    const prev = PREV.get(e.id); PREV.set(e.id, { st: s.st, sh: s.sh, sa: s.sa });
    if (!prev) continue;
    const H = s.h.team.shortDisplayName || s.h.team.displayName, A = s.a.team.shortDisplayName || s.a.team.displayName;
    const teams = [sport + ':' + s.h.team.id, sport + ':' + s.a.team.id];
    const lg = ((j.leagues || [])[0] || {}).name || '';
    const url = './?ev=espn' + e.id;
    if (prev.st === 'pre' && s.st === 'in') QUEUE.push({ teams, d: { title: `▶️ Empezó ${H} - ${A}`, body: lg, tag: 'ini' + e.id, url } });
    if (s.st === 'in' && sport === 'soccer' && (s.sh > prev.sh || s.sa > prev.sa)) {
      const det = (s.c.details || []).filter(d => d.scoringPlay); const last = det[det.length - 1];
      const who = last && last.athletesInvolved && last.athletesInvolved[0] ? last.athletesInvolved[0].shortName || last.athletesInvolved[0].displayName : '';
      const min = last && last.clock ? last.clock.displayValue : '';
      const side = s.sh > prev.sh ? H : A;
      QUEUE.push({ teams, d: { title: `⚽ Gol de ${side}`, body: `${H} ${s.sh}-${s.sa} ${A}` + (who || min ? ` · ${min} ${who}`.trimEnd() : ''), tag: 'gol' + e.id + '-' + s.sh + '-' + s.sa, url } });
    }
    if (prev.st === 'in' && s.st === 'post') QUEUE.push({ teams, d: { title: `🏁 Final: ${H} ${s.sh}-${s.sa} ${A}`, body: lg, tag: 'fin' + e.id, url } });
  }
}
async function flushPush() {
  if (!QUEUE.length) return; const P = await pushInit(); if (!P) { QUEUE.length = 0; return; }
  try {
    if (Date.now() - SUBS.at > 120e3) { const q = await P.db.collection('users').where('push.on', '==', true).get(); SUBS = { at: Date.now(), list: q.docs.map(d => ({ ref: d.ref, teams: new Set((d.data().push || {}).teams || []), subs: (d.data().push || {}).subs || {} })) }; }
    const items = QUEUE.splice(0);
    for (const u of SUBS.list) for (const it of items) {
      if (!it.teams.some(t => u.teams.has(t))) continue;
      for (const [h, sub] of Object.entries(u.subs)) {
        try { await P.webpush.sendNotification(sub, JSON.stringify(it.d), { TTL: 3600 }); }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { delete u.subs[h]; await u.ref.update({ ['push.subs.' + h]: P.admin.firestore.FieldValue.delete() }).catch(() => {}); } else console.error('push', e.statusCode || e.message); }
      }
    }
    console.log(`avisos enviados: ${items.length} eventos`);
  } catch (e) { console.error('push: error', e.message); }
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

async function get(p, d, now) {
  const r = await fetch(`${BASE}${p}/scoreboard?dates=${d}&lang=es&region=ar`, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json();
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
  }
  fs.writeFileSync(path.join(OUT, 'status.json'), JSON.stringify(Object.assign({ at: now.toISOString(), leagues: leagues.length, hot: [...hot] }, st)));
}

// En vivo: vuelta propia cada ~40 s, independiente de las tareas largas
async function hotLoop(end) {
  while (Date.now() < end) {
    const t0 = Date.now(), now = new Date();
    let ok = 0;
    for (const k of [...hot]) { const [p, d] = k.split('|'); try { await get(p, d, now); ok++; } catch (e) { console.error('falló en vivo', k, e.message); } await sleep(80); }
    if (ok) { writeIndex(now, { what: 'en vivo', jobs: ok }); publish(); }
    await flushPush();
    await sleep(Math.max(40e3 - (Date.now() - t0), 3e3));
  }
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
    await basket(new Date());
    await flushPush();
    if (n % 60 === 2) await seasons(new Date());
    if (LOOP_MIN) publish();
    n++;
    const wait = 60e3 - (Date.now() - t0);
    if (LOOP_MIN && Date.now() + Math.max(wait, 0) < end) await sleep(Math.max(wait, 3e3)); else break;
  } while (true);
})();
