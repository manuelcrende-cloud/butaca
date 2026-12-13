import { loadIndex, SITE } from './_lib.js';
export async function onRequest() {
  let ev = [], ath = {}; try { const D = await loadIndex(); ev = D.ev || []; ath = D.ath || {}; } catch (_) {}
  const urls = new Set([`${SITE}/`, `${SITE}/partidos-de-hoy`, `${SITE}/partidos-de-hoy/mexico`, `${SITE}/partidos-de-manana`, `${SITE}/donde-ver/`]);
  const now = Date.now();
  for (const e of ev) { if (!e.ad && Date.parse(e.t) > now - 864e5) urls.add(`${SITE}/donde-ver/${e.hs}-vs-${e.as}`); urls.add(`${SITE}/donde-ver/${e.hs}`); urls.add(`${SITE}/donde-ver/${e.as}`); urls.add(`${SITE}/donde-ver/${e.cs}`); }
  for (const k in ath) { const a = ath[k]; if (a.sp === 'f1' || a.sp === 'tenis' || a.sp === 'padel' || a.ids.length) urls.add(`${SITE}/donde-ver/${k}`); }
  const d = new Date().toISOString().slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls].map(u => `<url><loc>${u}</loc><lastmod>${d}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
