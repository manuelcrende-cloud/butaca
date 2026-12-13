// Informe de Google Search Console (solo lectura) con una cuenta de servicio. Sin dependencias.
// Necesita el secreto GSC_KEY (el JSON de la cuenta de servicio) y que esa cuenta esté agregada como usuario en Search Console.
const crypto = require('crypto');
const key = JSON.parse(process.env.GSC_KEY || '{}');
const SITE = process.env.GSC_SITE || 'sc-domain:butacadeportes.com';
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function token() {
  // Con tu propia cuenta (OAuth): GSC_CLIENT_ID + GSC_CLIENT_SECRET + GSC_REFRESH_TOKEN
  if (process.env.GSC_REFRESH_TOKEN) {
    const cid = (process.env.GSC_CLIENT_ID || '').trim(); console.log('ID de cliente con formato correcto:', /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(cid), '· largo', cid.length);
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: (process.env.GSC_CLIENT_ID || '').trim(), client_secret: (process.env.GSC_CLIENT_SECRET || '').trim(), refresh_token: (process.env.GSC_REFRESH_TOKEN || '').trim() }) });
    const j = await r.json(); if (!j.access_token) throw new Error('token: ' + (j.error || '') + ' ' + (j.error_description || '')); return j.access_token;
  }
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const body = b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + body).sign(key.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${sig}` }) });
  const j = await r.json(); if (!j.access_token) throw new Error('token: ' + JSON.stringify(j)); return j.access_token;
}
const day = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
async function q(tk, dims, start, end, rowLimit = 25) {
  const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, { method: 'POST', headers: { authorization: 'Bearer ' + tk, 'content-type': 'application/json' }, body: JSON.stringify({ startDate: start, endDate: end, dimensions: dims, rowLimit }) });
  const j = await r.json(); if (j.error) throw new Error(JSON.stringify(j.error)); return j.rows || [];
}
(async () => {
  const tk = await token();
  const sl = await (await fetch('https://www.googleapis.com/webmasters/v3/sites', { headers: { authorization: 'Bearer ' + tk } })).json();
  console.log('Propiedades que ve el robot:', JSON.stringify((sl.siteEntry || []).map(x => x.siteUrl + ' (' + x.permissionLevel + ')')));
  // Search Console tarda ~2-3 días en tener datos completos
  const end = day(3), start = day(9), pEnd = day(10), pStart = day(16);
  const [tot, prev, queries, pages, countries] = await Promise.all([
    q(tk, [], start, end), q(tk, [], pStart, pEnd), q(tk, ['query'], start, end, 250), q(tk, ['page'], start, end, 20), q(tk, ['country'], start, end, 8)]);
  const out = { site: SITE, desde: start, hasta: end, total: tot[0] || {}, semanaAnterior: prev[0] || {}, busquedas: queries, paginas: pages, paises: countries };
  require('fs').mkdirSync('gsc', { recursive: true });
  require('fs').writeFileSync('gsc/informe.json', JSON.stringify(out, null, 1));
  const f = x => x ? `${x.clicks || 0} clics · ${x.impressions || 0} impresiones · pos ${(x.position || 0).toFixed(1)}` : '-';
  console.log(`Semana ${start} a ${end}: ${f(out.total)}\nSemana anterior: ${f(out.semanaAnterior)}`);
  queries.sort((a, b) => b.impressions - a.impressions); queries.slice(0, 15).forEach(r => console.log(`  ${r.keys[0]} | ${r.clicks} clics | ${r.impressions} imp | pos ${r.position.toFixed(1)}`));
  console.log('PAGINAS'); pages.forEach(r => console.log(`  ${r.keys[0]} | ${r.clicks} | ${r.impressions} | pos ${r.position.toFixed(1)}`));
  console.log('PAISES'); countries.forEach(r => console.log(`  ${r.keys[0]} | ${r.clicks} | ${r.impressions} | pos ${r.position.toFixed(1)}`));
  console.log('TOP40'); queries.slice(15, 40).forEach(r => console.log(`  ${r.keys[0]} | ${r.clicks} | ${r.impressions} | pos ${r.position.toFixed(1)}`));
})().catch(e => { console.error(e.message); process.exit(1); });
