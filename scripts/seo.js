// Arma seo/index.json: partidos de equipos de los próximos días (y los últimos 2), con canal para Argentina.
// Lo usan las páginas /donde-ver/* (Cloudflare Pages Functions) para que Google indexe "a qué hora juega X y dónde verlo".
const fs = require('fs'), path = require('path');
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function parseHtml(html) {
  const comps = {}; for (const m of html.matchAll(/\{comp:'([^']+)',s:'([a-z0-9]+)',p:'([^']+)'/g)) if (!comps[m[3]]) comps[m[3]] = { comp: m[1], s: m[2] };
  let WATCH = {};
  try { const i = html.indexOf('const WATCH={'); let d = 0, j = i + 12; for (; j < html.length; j++) { const c = html[j]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } } WATCH = Function('return ' + html.slice(i + 12, j + 1))(); } catch (e) { console.error('seo: WATCH', e.message); }
  let TV_PART = {}; try { const m = html.match(/\/\*@data TV_PART\*\/const TV_PART=([\s\S]*?);\/\*@end\*\//); if (m) TV_PART = JSON.parse(m[1]); } catch (e) { console.error('seo: TV_PART', e.message); }
  return { comps, WATCH, TV_PART };
}
// Ligas con derechos de ESPN / Disney+ Premium en Uruguay, Colombia, Chile y Perú (validado con dos fuentes, temporada 2026/27)
const SUR_OK = new Set(['Premier League', 'Champions League', 'Europa League', 'Copa Libertadores', 'Copa Sudamericana', 'Serie A', 'FA Cup']);
// Cancelados y postergados: ESPN los da como terminados 0-0. No van a las páginas ni a los resultados.
const noVa = e => /CANCELED|POSTPONED/.test((e && e.status && e.status.type && e.status.type.name) || '');
function build(out, html) {
  const { comps, WATCH, TV_PART } = parseHtml(html);
  const now = Date.now(), from = now - 2 * 864e5, to = now + 12 * 864e5;
  const ev = [], seen = new Set(), old = [], res = [];
  let dirs = []; try { dirs = fs.readdirSync(path.join(out, 'sb')); } catch (_) { return; }
  for (const dir of dirs) {
    const p = dir.replace('_', '/'); const L = comps[p]; if (!L || !/^(soccer|rugby|basketball|football)\//.test(p)) continue;
    const W = WATCH[L.comp]; const tv = W ? (W.AR || W.sur || W.all || null) : null; const tvm = W ? (W.MX || W.all || null) : null;
    for (const f of fs.readdirSync(path.join(out, 'sb', dir))) {
      let j; try { j = JSON.parse(fs.readFileSync(path.join(out, 'sb', dir, f), 'utf8')); } catch (_) { continue; }
      for (const e of j.events || []) {
        if (noVa(e)) continue;
        const t = Date.parse(e.date);
        { const c0 = (e.competitions || [])[0] || {}, cc0 = c0.competitors || [], h0 = cc0.find(x => x.homeAway === 'home'), a0 = cc0.find(x => x.homeAway === 'away');
          if (e.status && e.status.type && e.status.type.state === 'post' && h0 && a0 && h0.team && a0.team && h0.score != null && a0.score != null) { const hn0 = h0.team.displayName || h0.team.name, an0 = a0.team.displayName || a0.team.name; if (hn0 && an0) res.push([slug(hn0), slug(an0), e.date, hn0, an0, h0.score, a0.score, L.comp, h0.shootoutScore != null && a0.shootoutScore != null ? [h0.shootoutScore, a0.shootoutScore] : null]); } }
        if (!(t >= from && t <= to)) { const cc = ((e.competitions || [])[0] || {}).competitors || []; cc.forEach(x => { const n = x.team && (x.team.displayName || x.team.name); if (n && !/^(TBD|Por definir)/i.test(n)) old.push([n, L.comp]); }); continue; }
        if (seen.has(e.id)) continue;
        const c = (e.competitions || [])[0]; if (!c) continue;
        const h = (c.competitors || []).find(x => x.homeAway === 'home'), a = (c.competitors || []).find(x => x.homeAway === 'away');
        if (!h || !a || !h.team || !a.team) continue;
        const hn = h.team.displayName || h.team.name, an = a.team.displayName || a.team.name;
        if (!hn || !an || /^(TBD|Por definir)/i.test(hn + an)) continue;
        seen.add(e.id); const hid = String(h.team.id || ''), aid = String(a.team.id || '');
        const st = e.status && e.status.type && e.status.type.state;
        // Canal propio del partido (ligas repartidas, ej. NBA): misma clave que usa la app
        const us = /^(basketball|football)\//.test(p), sn = x => (us && x.team.shortDisplayName) || x.team.displayName, pk = `${L.comp}|${sn(h)}|${sn(a)}|${new Date(t - 108e5).toISOString().slice(0, 10)}`;
        const tvP = (TV_PART.AR || {})[pk] || tv, tmP = (TV_PART.MX || {})[pk] || tvm;
        ev.push({ id: e.id, t: e.date, s: L.s, c: L.comp, tl: SUR_OK.has(L.comp) ? ['Disney+ Premium'] : null, cs: slug(L.comp), h: hn, a: an, hs: slug(hn), as: slug(an), st, sc: st !== 'pre' ? [h.score, a.score] : null, pen: h.shootoutScore != null && a.shootoutScore != null ? [h.shootoutScore, a.shootoutScore] : null, _ids: [hid, aid], tv: tvP ? [tvP[0], tvP[1]] : null, tm: tmP ? [tmP[0], tmP[1]] : null, v: (c.venue && c.venue.fullName) || '', vc: (c.venue && c.venue.address && [c.venue.address.city, c.venue.address.country].filter(Boolean).join(', ')) || '', stg: (c.notes && c.notes[0] && c.notes[0].headline) || '' });
      }
    }
  }
  ev.sort((x, y) => x.t.localeCompare(y.t));
  const ath = buildAth(out, html, ev, WATCH, from, to);
  // ids de equipo para los avisos push (deporte:id), desde partidos y tablas de posiciones
  const SPK = { futbol: 'soccer', basquet: 'basketball', rugby: 'rugby', nfl: 'football' }, tid = {};
  for (const e of ev) if (SPK[e.s] && e._ids) { if (e._ids[0]) tid[e.hs] = SPK[e.s] + ':' + e._ids[0]; if (e._ids[1]) tid[e.as] = SPK[e.s] + ':' + e._ids[1]; }
  try { for (const f of fs.readdirSync(path.join(out, 'u'))) { const m = f.match(/sports_(soccer|basketball|football|rugby)_.*standings/); if (!m) continue;
    let j; try { j = JSON.parse(fs.readFileSync(path.join(out, 'u', f), 'utf8')); } catch (_) { continue; }
    const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); if (o.team && o.team.id && o.team.displayName && o.stats) { const k = slug(o.team.displayName); if (!tid[k]) tid[k] = m[1] + ':' + o.team.id; } for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
    walk(j); } } catch (_) {}
  ev.forEach(e => delete e._ids);
  // Temporada completa (u/): últimos resultados y página para todos los equipos de Primera, Copa Argentina y la Selección, aunque estén en receso
  const fx = {};
  const SEAS = { 'arg.1': 'soccer/arg.1', 'arg.copa': 'soccer/arg.copa', 'fifa.friendly': 'soccer/fifa.friendly' }, seasT = [];
  try { for (const f of fs.readdirSync(path.join(out, 'u'))) { const m = f.match(/sports_soccer_(arg\.1|arg\.copa|fifa\.friendly)_scoreboard_dates_\d{8}_\d{8}/); if (!m) continue; const L = comps[SEAS[m[1]]]; if (!L) continue;
    let j; try { j = JSON.parse(fs.readFileSync(path.join(out, 'u', f), 'utf8')); } catch (_) { continue; }
    for (const e of j.events || []) { if (noVa(e)) continue; const c0 = (e.competitions || [])[0] || {}, cc0 = c0.competitors || [], h0 = cc0.find(x => x.homeAway === 'home'), a0 = cc0.find(x => x.homeAway === 'away'); if (!h0 || !a0 || !h0.team || !a0.team) continue;
      const hn0 = h0.team.displayName || h0.team.name, an0 = a0.team.displayName || a0.team.name; if (!hn0 || !an0 || /^(TBD|Por definir)/i.test(hn0 + an0)) continue;
      if (m[1] !== 'fifa.friendly') seasT.push([hn0, L.comp], [an0, L.comp]);
      // Fixture que todavía no entra en la ventana de 12 días (Apertura 2027 después del sorteo del 22/12): solo el fin de semana y el rival
      if (m[1] === 'arg.1' && e.status && e.status.type && e.status.type.state === 'pre' && Date.parse(e.date) > to) for (const [x, y, lv] of [[hn0, an0, 1], [an0, hn0, 0]]) (fx[slug(x)] = fx[slug(x)] || []).push([e.date, y, slug(y), lv]);
      if (e.status && e.status.type && e.status.type.state === 'post' && h0.score != null && a0.score != null) res.push([slug(hn0), slug(an0), e.date, hn0, an0, h0.score, a0.score, L.comp, h0.shootoutScore != null && a0.shootoutScore != null ? [h0.shootoutScore, a0.shootoutScore] : null]); } } } catch (_) {}
  // Sorteo del 22/12 cargado a mano: vale hasta que ESPN traiga el fixture de cada equipo
  const SL27 = { 'Godoy Cruz': 'godoy-cruz-antonio-tomba' }, s27 = n => SL27[n] || slug(n);
  let ar27 = null; try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'argentina-2027.json'), 'utf8'));
    const hay = new Set(Object.keys(fx)), P = p => [p[0], p[1], s27(p[0]), s27(p[1])];
    ar27 = { ap: j.apertura.map(([d, ms]) => [d, ms.map(P)]), ca: now < Date.parse('2027-02-15') ? j.copa.map(P) : [] };
    ar27.ap.forEach(([d, ms]) => { const t = d + 'T15:00Z'; if (Date.parse(t) < now - 864e5) return; ms.forEach(([a, b, as, bs]) => { for (const [x, y, ys, lv] of [[as, b, bs, 1], [bs, a, as, 0]]) if (!hay.has(x)) (fx[x] = fx[x] || []).push([t, y, ys, lv]); }); });
  } catch (e) { console.error('seo: argentina-2027', e.message); }
  const tb = buildTables(out), gl = buildScorers(out);
  const f = path.join(out, 'seo', 'index.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
  // Registro acumulado de todo lo que alguna vez tuvo página: así un equipo sin partidos próximos no da 404 en Google
  let kn = { t: {}, c: {}, a: {}, p: {} }; try { kn = Object.assign(kn, JSON.parse(fs.readFileSync(f, 'utf8')).kn || {}); } catch (_) {}
  for (const [n, c] of old) { if (!kn.t[slug(n)]) kn.t[slug(n)] = [n, slug(c)]; kn.c[slug(c)] = c; }
  for (const [n, c] of seasT) { if (!kn.t[slug(n)]) kn.t[slug(n)] = [n, slug(c)]; kn.c[slug(c)] = c; }
  // Primera 2027: ascendidos adentro, descendidos afuera (así sus páginas no dicen que vuelven en el Apertura)
  if (ar27) { ar27.ap[0][1].forEach(([a, b, as, bs]) => { for (const [n, k] of [[a, as], [b, bs]]) if (!kn.t[k] || !/^torneo-/.test(kn.t[k][1])) kn.t[k] = [n, 'torneo-apertura']; });
    for (const k of ['aldosivi', 'estudiantes-de-rio-cuarto']) if (kn.t[k]) kn.t[k] = [kn.t[k][0], 'primera-nacional']; }
  kn.p = kn.p || {}; for (const e of ev) kn.p[e.hs + '-vs-' + e.as] = [e.h, e.a, e.hs, e.as, e.cs];
  for (const e of ev) { kn.t[e.hs] = [e.h, e.cs]; kn.t[e.as] = [e.a, e.cs]; kn.c[e.cs] = e.c; }
  for (const k in ath) kn.a[k] = ath[k].n;
  // Retirados: su página deja de existir (si no, seguiría diciendo que falta confirmar el próximo partido)
  for (const k of ['benjamin-urdapilleta']) delete kn.a[k];
  // Último resultado de cada equipo: las páginas de equipos en receso muestran cómo terminó su último partido
  kn.l = kn.l || {}; for (const [hs, as, t, h, a, sh, sa, c, pen] of res) for (const k of [hs, as]) if (!kn.l[k] || kn.l[k][0] < t) kn.l[k] = [t, h, a, sh, sa, c, pen];
  for (const k in fx) fx[k] = fx[k].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 19);
  // Versión liviana para la app (antes bajaba todo index.json, ~400 KB, solo para saber qué páginas existen y los ids de avisos)
  { const k = new Set(); ev.forEach(e => { k.add(e.hs); k.add(e.as); }); Object.keys(ath).forEach(x => k.add(x)); fs.writeFileSync(path.join(out, 'seo', 'app.json'), JSON.stringify({ k: [...k], tid })); }
  fs.writeFileSync(f, JSON.stringify({ _at: new Date().toISOString(), ev, ath, tid, kn, tb, fx, gl, ar27 }));
  return ev.length;
}

// ---------- deportistas argentinos: futbolistas en el exterior, rugbiers, pilotos y tenistas ----------
const FIX = { 'Francisco Cerundolo': 'Francisco Cerúndolo', 'Juan Manuel Cerundolo': 'Juan Manuel Cerúndolo', 'Sebastian Baez': 'Sebastián Báez', 'Tomas Martin Etcheverry': 'Tomás Martín Etcheverry', 'Thiago Agustin Tirante': 'Thiago Agustín Tirante', 'Facundo Diaz Acosta': 'Facundo Díaz Acosta', 'Roman Andres Burruchaga': 'Román Andrés Burruchaga', 'Francisco Comesana': 'Francisco Comesaña' };
const NZ = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const SES = { FP1: 'Práctica 1', FP2: 'Práctica 2', FP3: 'Práctica 3', Qual: 'Clasificación', Race: 'Carrera', Sprint: 'Sprint', SS: 'Clasificación Sprint', SQ: 'Clasificación Sprint' };
const grab = (html, re) => { const m = html.match(re); if (!m) return null; try { return JSON.parse(m[1]); } catch (_) { return null; } };
function readDir(out, dir) { const r = []; let fs_ = []; try { fs_ = fs.readdirSync(path.join(out, 'sb', dir)); } catch (_) { return r; } for (const f of fs_) { try { r.push(JSON.parse(fs.readFileSync(path.join(out, 'sb', dir, f), 'utf8'))); } catch (_) {} } return r; }
function buildAth(out, html, ev, WATCH, from, to) {
  const A = {}; const add = (n, sp, club) => { const k = slug(n); if (!A[k]) A[k] = { n: FIX[n] || n, sp, club: club || null, ids: [], x: [] }; return A[k]; };
  const ARGN = grab(html, /const ARGN=(\{[^;]*?\});/) || {}, ARGID = grab(html, /const ARGID=(\{[^;]*?\});/) || {}, ARGR = grab(html, /const ARGR=(\[\[[\s\S]*?\]\])\.map/) || [];
  const idClub = {}; for (const n in ARGN) idClub[ARGN[n]] = n;
  for (const id in ARGID) for (const pl of ARGID[id]) add(pl, 'futbol', idClub[id]);
  for (const [re, ps] of ARGR) for (const pl of ps.split(';')) add(pl, 'rugby', re.replace('^', ''));
  for (const e of ev) {
    if (e.s === 'futbol') e._ids.forEach(id => (ARGID[id] || []).forEach(pl => A[slug(pl)].ids.push(e.id)));
    if (e.s === 'rugby') for (const [re, ps] of ARGR) { const R = new RegExp(re, 'i'); if (R.test(e.h) || R.test(e.a)) ps.split(';').forEach(pl => A[slug(pl)].ids.push(e.id)); }
  }
  // F1
  const f1d = (html.match(/const F1D=new Set\((\[[^\]]*\])\)/) || [])[1]; let F1 = []; try { F1 = JSON.parse(f1d.replace(/'/g, '"')); } catch (_) {}
  const tvF1 = WATCH['Fórmula 1'] ? (WATCH['Fórmula 1'].AR || WATCH['Fórmula 1'].sur) : null;
  const f1 = [], seenF = new Set();
  for (const j of readDir(out, 'racing_f1')) for (const e of j.events || []) for (const c of e.competitions || []) {
    const t = Date.parse(c.date), ab = c.type && c.type.abbreviation; const id = e.id + ':' + (c.id || ab);
    if (!(t >= from && t <= to) || seenF.has(id)) continue; seenF.add(id);
    const st = c.status && c.status.type && c.status.type.state; const top = (c.competitors || []).slice().sort((x, y) => (x.order || 99) - (y.order || 99));
    f1.push({ id, t: c.date, s: 'f1', c: 'Fórmula 1', h: (e.name || '').replace(/^.*?(?=\b(Abu Dhabi|[A-Z][a-zé]+ Grand Prix))/, '').replace(/ Grand Prix$/, '') || e.name, a: SES[ab] || ab, st, tv: tvF1 ? [tvF1[0], tvF1[1]] : null, w: st === 'post' && top[0] ? top[0].athlete.displayName : null });
  }
  f1.sort((x, y) => x.t.localeCompare(y.t));
  for (const d of F1) { const o = add(d, 'f1', 'Alpine'); o.x = f1; }
  // Tenis
  const ten = []; for (const m of html.matchAll(/'([A-Z][^';]+(?:;[^';]+)+)'\.split\(';'\)\.forEach\(n=>\{if\(!m\.has\(n\)\)m\.set\(n,'Tenis · (ATP|WTA)'/g)) m[1].split(';').forEach(n => ten.push([n, m[2]]));
  const tvT = WATCH['ATP'] ? WATCH['ATP'].AR : null;
  for (const [n, tour] of ten) add(n, 'tenis', tour);
  const tk = new Map(ten.map(([n]) => [NZ(n), slug(n)]));
  for (const dir of ['tennis_atp', 'tennis_wta']) for (const j of readDir(out, dir)) for (const e of j.events || []) for (const g of e.groupings || [{ competitions: e.competitions || [] }]) for (const c of g.competitions || []) {
    const t = Date.parse(c.date || e.date); if (!(t >= from && t <= to)) continue;
    const ps = (c.competitors || []).map(x => (x.athlete && (x.athlete.displayName || x.athlete.fullName)) || (x.team && x.team.displayName) || ''); if (ps.length < 2) continue;
    const st = c.status && c.status.type && c.status.type.state;
    for (let i = 0; i < 2; i++) { const k = tk.get(NZ(ps[i])); if (!k) continue; const o = A[k]; if (o.x.some(z => z.id === c.id)) continue;
      o.x.push({ id: c.id, t: c.date || e.date, s: 'tenis', c: e.name || e.shortName || dir.slice(7).toUpperCase(), h: FIX[ps[i]] || ps[i], a: FIX[ps[1 - i]] || ps[1 - i], st, tv: tvT ? [tvT[0], tvT[1]] : null, w: st === 'post' ? ((c.competitors[i].winner ? ps[i] : ps[1 - i])) : null }); }
  }
  // Pádel (carga manual en la app): argentinos del ranking; el evento de Finals solo para los que ya están confirmados.
  const pad = []; for (const m of html.matchAll(/const PADEL_[MF]=(\[[^;]*\]);/g)) { try { JSON.parse(m[1].replace(/'/g, '"')).forEach(r => { if (r[1] === 'ARG') pad.push(r[0]); }); } catch (_) {} }
  const pf = []; const fm = html.match(/const PADEL_FIN=(\[[\s\S]*?\]\]);/);
  if (fm) { try { JSON.parse(fm[1].replace(/'/g, '"')).forEach((r, i) => { const ms = Date.parse(r[0]); if (ms >= from && ms <= to) pf.push({ id: 'pf' + i, t: r[0], s: 'padel', c: 'Premier Padel', h: r[4] ? r[3] + ' vs ' + r[4] : 'Premier Padel Finals', a: r[4] ? r[2] + (r[1] === 'M' ? ' · Masculino' : ' · Femenino') : r[3].split(' · ').pop(), g: r[1], st: ms + 3 * 3600e3 < Date.now() ? 'post' : 'pre', tv: ['Disney+ Premium', 'Disney+ Premium'], w: null }); }); } catch (_) {} }
  for (const n of pad) { const o = add(n, 'padel', 'Premier Padel'); { const sur = n.split(' ').slice(-1)[0].toLowerCase(); o.x = pf.filter(m => String(m.h).toLowerCase().split(/[\s/·,]+/).includes(sur)); if (o.x.length) o.x = o.x.concat(pf.filter(m => m.h === 'Premier Padel Finals' && m.g === o.x[0].g)).sort((x, y) => x.t.localeCompare(y.t)); } }
  // Rally Dakar: página por piloto argentino, con todas las etapas (sin la ventana de 12 días, para que Google las indexe antes)
  try { const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'dakar.json'), 'utf8')), W = WATCH[D.comp], num = n => D.stages.findIndex(x => x.n === n);
    if (Date.now() < Date.parse(D.stages[D.stages.length - 1].t) + 7 * 864e5) for (const r of D.arg) { if (r[3] !== 'Piloto') continue; const o = add(r[0], 'motor', r[2] + (r[4] ? ' · ' + r[4] : ''));
      o.x = D.stages.filter((_, i) => !r[6] || num(r[6]) >= i).map(x => ({ id: 'dakar-' + slug(x.n), t: new Date(x.t).toISOString(), s: 'motor', c: D.comp, h: x.n, a: x.de === x.a ? x.de : x.de + ' – ' + x.a, st: x.res || Date.now() > Date.parse(x.t) + x.h * 3600e3 ? 'post' : Date.now() >= Date.parse(x.t) ? 'in' : 'pre', tv: W && W.AR ? W.AR.slice(0, 2) : null, tm: null, w: null, r: x.res || '' })); }
  } catch (e) { console.error('seo: dakar', e.message); }
  for (const k in A) A[k].x.sort((x, y) => x.t.localeCompare(y.t));
  return A;
}
// Primera argentina: ESPN arma una temporada por torneo (16 fechas). Si la temporada es de un año anterior, fue el Clausura; si es la de este año, Apertura hasta junio y Clausura desde julio
// En el receso (diciembre y enero) ESPN ya rotula con el año siguiente la tabla del Clausura recién terminado
const argLabel = yr => { const n = new Date(); if (yr > n.getFullYear()) return `Torneo Clausura ${n.getFullYear()}`; if (yr === n.getFullYear() && n.getMonth() === 0 && n.getDate() < 23) return `Torneo Clausura ${yr - 1}`; return !yr ? '' : yr < n.getFullYear() ? `Torneo Clausura ${yr}` : n.getMonth() >= 6 ? `Torneo Clausura ${yr}` : `Torneo Apertura ${yr}`; };
// ---------- tablas de posiciones (ESPN standings, ya bajadas en u/) ----------
const TB = [['arg.1', 'liga-profesional', 'Liga Profesional', 'Zona'], ['eng.1', 'premier-league', 'Premier League'], ['esp.1', 'laliga', 'LaLiga'], ['ita.1', 'serie-a', 'Serie A'], ['ger.1', 'bundesliga', 'Bundesliga'], ['fra.1', 'ligue-1', 'Ligue 1'], ['mex.1', 'liga-mx', 'Liga MX'], ['uru.1', 'liga-uruguaya', 'Liga Uruguaya'], ['bra.1', 'brasileirao', 'Brasileirão'], ['por.1', 'primeira-liga', 'Primeira Liga'], ['uefa.champions', 'champions-league', 'Champions League'], ['usa.1', 'mls', 'MLS']];
function buildTables(out) {
  const T = {};
  for (const [lg, k, name, grp] of TB) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(out, 'u', `site.api.espn.com_apis_v2_sports_soccer_${lg}_standings_lang_es_region_ar.json`), 'utf8')); } catch (_) { continue; }
    const ch = j.children || []; if (!ch.length) continue;
    const st = (e, n) => { const x = (e.stats || []).find(z => z.name === n); return x ? Number(x.value != null ? x.value : x.displayValue) : 0; };
    const groups = ch.map(c => ({ n: ch.length > 1 ? (grp && /^Grupo ([A-Z])$/.test(c.name) ? grp + ' ' + c.name.slice(-1) : /^Conferencia/.test(c.name) ? c.name : '') : '',
      rows: ((c.standings || {}).entries || []).map(e => { const n = e.team.displayName || e.team.name; return [st(e, 'rank'), n, slug(n), st(e, 'gamesPlayed'), st(e, 'wins'), st(e, 'ties'), st(e, 'losses'), st(e, 'pointsFor'), st(e, 'pointsAgainst'), st(e, 'points')]; }).sort((a, b) => a[0] - b[0]) }));
    if (!groups.some(g => g.rows.some(r => r[3] > 0))) continue; // temporada sin arrancar
    if (groups.some(g => ch.length > 1 && !g.n)) continue; // grupos con nombres en inglés o raros: mejor no publicar
    const sd = (j.season && j.season.displayName) || ''; const m = sd.match(/^(\d{4})-(\d{2})/);
    const yr = j.season && j.season.year; // ESPN a veces adelanta el año de la temporada (MLS 2027 con la 2026 terminada): en ese caso, sin año
    T[k] = { n: name, s: lg === 'arg.1' ? argLabel(yr) : m ? `${m[1]}/${m[2]}` : (yr && yr <= new Date().getFullYear() ? String(yr) : ''), g: groups };
  }
  return T;
}
// ---------- goleadores (ESPN statistics, ya bajadas en u/) ----------
const GL = [['arg.1', 'liga-profesional', 'Liga Profesional'], ['eng.1', 'premier-league', 'Premier League'], ['esp.1', 'laliga', 'LaLiga'], ['ita.1', 'serie-a', 'Serie A'], ['ger.1', 'bundesliga', 'Bundesliga'], ['fra.1', 'ligue-1', 'Ligue 1'], ['mex.1', 'liga-mx', 'Liga MX'], ['uefa.champions', 'champions-league', 'Champions League'], ['conmebol.libertadores', 'copa-libertadores', 'Copa Libertadores'], ['bra.1', 'brasileirao', 'Brasileirão'], ['uru.1', 'liga-uruguaya', 'Liga Uruguaya'], ['por.1', 'primeira-liga', 'Primeira Liga']];
function buildScorers(out) {
  const G = {};
  for (const [lg, k, name] of GL) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(out, 'u', `site.api.espn.com_apis_site_v2_sports_soccer_${lg}_statistics.json`), 'utf8')); } catch (_) { continue; }
    const st = (j.stats || []).find(x => x.name === 'goalsLeaders'); if (!st || !(st.leaders || []).length) continue;
    const rows = st.leaders.slice(0, 25).map(l => { const a = l.athlete || {}, t = (a.team && (a.team.displayName || a.team.name)) || '', m = String(l.displayValue || '').match(/(\d+)\D+\d+/); const pj = m ? Number(m[1]) : null; return [FIX[a.displayName] || a.displayName, slug(a.displayName), t, slug(t), Number(l.value) || 0, pj]; }).filter(r => r[0] && r[4] > 0);
    if (!rows.length) continue;
    const sd = (j.season && j.season.displayName) || '', m = sd.match(/^(\d{4})-(\d{2})/), yr = j.season && j.season.year;
    G[k] = { n: name, s: lg === 'arg.1' ? argLabel(yr) : m ? `${m[1]}/${m[2]}` : (yr && yr <= new Date().getFullYear() ? String(yr) : ''), r: rows };
  }
  return G;
}
module.exports = { build, slug };
