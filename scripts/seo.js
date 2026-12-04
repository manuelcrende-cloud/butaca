// Arma seo/index.json: partidos de equipos de los próximos días (y los últimos 2), con canal para Argentina.
// Lo usan las páginas /donde-ver/* (Cloudflare Pages Functions) para que Google indexe "a qué hora juega X y dónde verlo".
const fs = require('fs'), path = require('path');
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function parseHtml(html) {
  const comps = {}; for (const m of html.matchAll(/\{comp:'([^']+)',s:'([a-z0-9]+)',p:'([^']+)'/g)) if (!comps[m[3]]) comps[m[3]] = { comp: m[1], s: m[2] };
  let WATCH = {};
  try { const i = html.indexOf('const WATCH={'); let d = 0, j = i + 12; for (; j < html.length; j++) { const c = html[j]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } } WATCH = Function('return ' + html.slice(i + 12, j + 1))(); } catch (e) { console.error('seo: WATCH', e.message); }
  return { comps, WATCH };
}
function build(out, html) {
  const { comps, WATCH } = parseHtml(html);
  const now = Date.now(), from = now - 2 * 864e5, to = now + 12 * 864e5;
  const ev = [], seen = new Set();
  let dirs = []; try { dirs = fs.readdirSync(path.join(out, 'sb')); } catch (_) { return; }
  for (const dir of dirs) {
    const p = dir.replace('_', '/'); const L = comps[p]; if (!L || !/^(soccer|rugby|basketball|football)\//.test(p)) continue;
    const W = WATCH[L.comp]; const tv = W ? (W.AR || W.sur || W.all || null) : null;
    for (const f of fs.readdirSync(path.join(out, 'sb', dir))) {
      let j; try { j = JSON.parse(fs.readFileSync(path.join(out, 'sb', dir, f), 'utf8')); } catch (_) { continue; }
      for (const e of j.events || []) {
        const t = Date.parse(e.date); if (!(t >= from && t <= to) || seen.has(e.id)) continue;
        const c = (e.competitions || [])[0]; if (!c) continue;
        const h = (c.competitors || []).find(x => x.homeAway === 'home'), a = (c.competitors || []).find(x => x.homeAway === 'away');
        if (!h || !a || !h.team || !a.team) continue;
        const hn = h.team.displayName || h.team.name, an = a.team.displayName || a.team.name;
        if (!hn || !an || /^(TBD|Por definir)/i.test(hn + an)) continue;
        seen.add(e.id);
        const st = e.status && e.status.type && e.status.type.state;
        ev.push({ id: e.id, t: e.date, s: L.s, c: L.comp, cs: slug(L.comp), h: hn, a: an, hs: slug(hn), as: slug(an), st, sc: st !== 'pre' ? [h.score, a.score] : null, tv: tv ? [tv[0], tv[1]] : null, stg: (c.notes && c.notes[0] && c.notes[0].headline) || '' });
      }
    }
  }
  ev.sort((x, y) => x.t.localeCompare(y.t));
  const f = path.join(out, 'seo', 'index.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ _at: new Date().toISOString(), ev }));
  return ev.length;
}
module.exports = { build, slug };
