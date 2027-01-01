import { loadIndex, SITE, WL, TOPA } from './_lib.js';
export async function onRequest() {
  let ev = [], ath = {}, kn = {}, D0 = {}; try { const D = await loadIndex(); D0 = D; ev = D.ev || []; ath = D.ath || {}; kn = D.kn || {}; } catch (_) {}
  const urls = new Set([`${SITE}/`, `${SITE}/partidos-de-hoy`, `${SITE}/partidos-de-hoy/mexico`, `${SITE}/partidos-de-hoy/uruguay`, `${SITE}/partidos-de-hoy/chile`, `${SITE}/partidos-de-hoy/colombia`, `${SITE}/partidos-de-hoy/peru`, `${SITE}/tabla/`, `${SITE}/goleadores/`, `${SITE}/como-ver/`, ...['disney-plus-premium', 'premier-league', 'champions-league', 'copa-libertadores', 'copa-sudamericana', 'europa-league', 'serie-a', 'bundesliga', 'nba', 'nfl', 'formula-1', 'liga-profesional', 'primera-nacional'].map(k => `${SITE}/como-ver/${k}`), `${SITE}/partidos-de-manana`, `${SITE}/donde-ver/`, `${SITE}/donde-ver/seleccion-argentina`, `${SITE}/donde-ver/rally-dakar`]);
  const now = Date.now();
  // Solo páginas fuertes (mismo criterio que el noindex de cada página): torneos de WL, sus equipos y sus partidos de los próximos días
  for (const e of ev) { if (!WL.has(e.cs)) continue; if (!e.ad && Date.parse(e.t) > now - 864e5 && Date.parse(e.t) < now + 12 * 864e5) urls.add(`${SITE}/donde-ver/${e.hs}-vs-${e.as}`); urls.add(`${SITE}/donde-ver/${e.hs}`); urls.add(`${SITE}/donde-ver/${e.as}`); urls.add(`${SITE}/donde-ver/${e.cs}`); }
  const evT = new Map(ev.map(e => [e.id, Date.parse(e.t)]));
  for (const k in ath) { const a = ath[k]; if (TOPA.has(k) || a.sp === 'f1' || a.sp === 'motor' || a.sp === 'tenis' || a.sp === 'padel' || a.ids.some(id => evT.get(id) > now - 864e5 && evT.get(id) < now + 7 * 864e5)) urls.add(`${SITE}/donde-ver/${k}`); }
  // Equipos de Primera en receso: siguen en el sitemap (son las búsquedas más grandes)
  for (const k in (kn.t || {})) if (['torneo-clausura', 'torneo-apertura', 'liga-profesional'].includes(kn.t[k][1])) urls.add(`${SITE}/donde-ver/${k}`);
  // Torneos fuertes en receso: también siguen
  for (const k in (kn.c || {})) if (WL.has(k) && k !== 'trofeo-de-campeones') urls.add(`${SITE}/donde-ver/${k}`);
  if (D0.ar27) { urls.add(`${SITE}/donde-ver/torneo-apertura`); if (D0.ar27.ca.length) urls.add(`${SITE}/donde-ver/copa-argentina`); }
  for (const k in (D0.tb || {})) urls.add(`${SITE}/tabla/${k}`);
  for (const k in (D0.gl || {})) urls.add(`${SITE}/goleadores/${k}`);
  // Sin lastmod a propósito: no sabemos cuándo cambió cada página y poner siempre "hoy" hace que Google deje de creerle al dato
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls].map(u => `<url><loc>${u}</loc><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
