import { loadIndex, SITE } from './_lib.js';
export async function onRequest() {
  let ev = []; try { ev = (await loadIndex()).ev || []; } catch (_) {}
  const urls = new Set([`${SITE}/`, `${SITE}/donde-ver/`]);
  for (const e of ev) { urls.add(`${SITE}/donde-ver/${e.hs}`); urls.add(`${SITE}/donde-ver/${e.as}`); urls.add(`${SITE}/donde-ver/${e.cs}`); }
  const d = new Date().toISOString().slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls].map(u => `<url><loc>${u}</loc><lastmod>${d}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
