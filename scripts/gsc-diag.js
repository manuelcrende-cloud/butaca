// Diagnóstico de Search Console (solo lectura): caída de impresiones día por día, por página y estado de indexación.
const SITE = 'sc-domain:butacadeportes.com';
const E = process.env, H = tk => ({ authorization: 'Bearer ' + tk, 'content-type': 'application/json' });
async function token() {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: (E.GSC_CLIENT_ID || '').trim(), client_secret: (E.GSC_CLIENT_SECRET || '').trim(), refresh_token: (E.GSC_REFRESH_TOKEN || '').trim() }) });
  const j = await r.json(); if (!j.access_token) throw new Error(JSON.stringify(j)); return j.access_token;
}
const d = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
async function q(tk, body) { const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, { method: 'POST', headers: H(tk), body: JSON.stringify(body) }); return (await r.json()).rows || []; }
(async () => {
  const tk = await token();
  console.log('== POR DÍA (clics · impresiones · posición)');
  for (const r of await q(tk, { startDate: d(30), endDate: d(1), dimensions: ['date'], rowLimit: 40 })) console.log(r.keys[0], r.clicks, r.impressions, r.position.toFixed(1));
  console.log('== PÁGINAS: impresiones 4-10/12 vs 11-17/12');
  const A = await q(tk, { startDate: '2026-12-04', endDate: '2026-12-10', dimensions: ['page'], rowLimit: 30 }), B = await q(tk, { startDate: '2026-12-11', endDate: '2026-12-17', dimensions: ['page'], rowLimit: 200 });
  const bm = new Map(B.map(r => [r.keys[0], r])); for (const r of A) { const b = bm.get(r.keys[0]); console.log(r.keys[0].replace('https://butacadeportes.com', ''), r.impressions, '→', b ? b.impressions : 0, '· pos', r.position.toFixed(1), '→', b ? b.position.toFixed(1) : '-'); }
  console.log('== SITEMAPS');
  const sm = await (await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps`, { headers: H(tk) })).json();
  for (const s of sm.sitemap || []) console.log(s.path, 'último leído', s.lastDownloaded, 'errores', s.errors, 'avisos', s.warnings, JSON.stringify(s.contents || []));
  console.log('== INDEXACIÓN');
  const urls = ['https://butacadeportes.com/', ...A.slice(0, 12).map(r => r.keys[0]), 'https://butacadeportes.com/partidos-de-hoy', 'https://butacadeportes.com/donde-ver/nba'];
  for (const u of [...new Set(urls)]) {
    const r = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { method: 'POST', headers: H(tk), body: JSON.stringify({ inspectionUrl: u, siteUrl: SITE, languageCode: 'es' }) });
    const j = await r.json(); const x = j.inspectionResult && j.inspectionResult.indexStatusResult;
    console.log(u.replace('https://butacadeportes.com', '') || '/', x ? [x.verdict, x.coverageState, 'rastreo', x.lastCrawlTime, 'canónica Google', x.googleCanonical, 'fetch', x.pageFetchState, 'robots', x.robotsTxtState, 'index', x.indexingState].join(' | ') : JSON.stringify(j).slice(0, 200));
  }
})().catch(e => { console.error(e.message); process.exit(1); });
