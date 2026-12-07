// Sube a Cloudflare R2 (bucket butaca-datos, servido en datos.butacadeportes.com) solo los archivos cuyo contenido cambió.
// Ignora el sello "_at" para no reescribir archivos que solo cambiaron de hora. Usa la API compatible con S3.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ACC = process.env.R2_ACCOUNT_ID || '8fc24df59c310c3f7122ca8ee727d890';
const BUCKET = process.env.R2_BUCKET || 'butaca-datos';
const KEY = (process.env.R2_ACCESS_KEY_ID || '').replace(/\s+/g, ''), SECRET = (process.env.R2_SECRET_ACCESS_KEY || '').replace(/\s+/g, '');
let S3 = null, client = null, HASH = null, HF = null, warned = false;
const SKIP = /^(\.git|probe)(\/|$)|^u\/r2_hashes\.json$|^\.r2|^u\/(apisports|push_sent)/;
function init(out) {
  if (client !== null) return client;
  if (!KEY || !SECRET) { if (!warned) { console.log('r2: sin credenciales, no se sube'); warned = true; } client = false; return false; }
  try { S3 = require('@aws-sdk/client-s3'); } catch (e) { console.error('r2: falta @aws-sdk/client-s3'); client = false; return false; }
  client = new S3.S3Client({ region: 'auto', endpoint: `https://${ACC}.r2.cloudflarestorage.com`, credentials: { accessKeyId: KEY, secretAccessKey: SECRET }, forcePathStyle: true, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
  HF = path.join(out, '.r2hashes.json');
  try { HASH = JSON.parse(fs.readFileSync(HF, 'utf8')); } catch (_) { HASH = {}; }
  if (HASH._v !== 2) HASH = { _v: 2 }; // v2: todo se vuelve a publicar una vez, ya con imágenes propias y sin links
  return client;
}
function walk(dir, base, out) { for (const n of fs.readdirSync(dir, { withFileTypes: true })) { const rel = base ? base + '/' + n.name : n.name; if (SKIP.test(rel)) continue; const p = path.join(dir, n.name); if (n.isDirectory()) walk(p, rel, out); else out.push(rel); } return out; }
// Imágenes propias: los logos y fotos que aparecen en los datos se copian una vez a R2 (lg/…) en tamaño chico,
// y los JSON se publican apuntando ahí y sin los links a la fuente.
const IMG = /https?:\/\/[^"\s]+?\.(?:png|jpe?g|svg|webp)(?:\?[^"\s]*)?(?=")/gi;
const LGBASE = 'https://datos.butacadeportes.com/lg/';
const fnv = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const lgKey = u => fnv(u) + '.' + ((u.match(/\.(png|jpe?g|svg|webp)/i) || [, 'png'])[1].toLowerCase().replace('jpeg', 'jpg'));
const CT = { png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp' };
let LG = null, LGF = null;
function strip(o) {
  if (Array.isArray(o)) { o.forEach(strip); return o; }
  if (!o || typeof o !== 'object') return o;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (k === 'links' || k === '$ref') { delete o[k]; continue; }
    if (typeof v === 'string' && /^https?:\/\/[^/]*espn\./i.test(v) && !/\.(png|jpe?g|svg|webp)(\?|$)/i.test(v)) { delete o[k]; continue; }
    strip(v);
  }
  return o;
}
async function fetchImg(u) {
  // Logos de ESPN: se piden ya achicados (128 px) al servicio de recorte de la propia ESPN
  const m = u.match(/^https?:\/\/a\d?\.espncdn\.com(\/i\/(?:teamlogos|leaguelogos|countries|headshots)\/[^?]+\.png)/i);
  const src = m ? `https://a.espncdn.com/combiner/i?img=${m[1]}&w=128&h=128&scale=crop&cquality=80` : u;
  const r = await fetch(src, { headers: { 'User-Agent': 'Mozilla/5.0 (Butaca mirror)' } });
  if (!r.ok) throw new Error('img ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
async function scrub(c, out, todo) {
  if (!LG) { LGF = path.join(out, '.r2logos.json'); try { LG = JSON.parse(fs.readFileSync(LGF, 'utf8')); } catch (_) { LG = {}; } }
  const want = new Map();
  for (const t of todo) {
    if (!t.rel.endsWith('.json')) continue;
    let o; try { o = JSON.parse(t.buf.toString('utf8')); } catch (_) { continue; }
    t.txt = JSON.stringify(strip(o));
    for (const u of t.txt.match(IMG) || []) if (!LG[lgKey(u)]) want.set(lgKey(u), u);
  }
  let n = 0, bad = 0;
  const list = [...want].slice(0, 400);
  for (let i = 0; i < list.length; i += 8) {
    await Promise.all(list.slice(i, i + 8).map(async ([k, u]) => {
      try {
        const body = await fetchImg(u);
        await c.send(new S3.PutObjectCommand({ Bucket: BUCKET, Key: 'lg/' + k, Body: body, ContentType: CT[k.split('.').pop()] || 'image/png', CacheControl: 'public, max-age=31536000, immutable' }));
        LG[k] = 1; n++;
      } catch (e) { bad++; if (/ 404$/.test(e.message)) LG[k] = -1; }
    }));
  }
  if (n || bad) { try { fs.writeFileSync(LGF, JSON.stringify(LG)); } catch (_) {} console.log(`r2: imágenes ${n} nuevas${bad ? ', ' + bad + ' fallaron' : ''}`); }
  for (const t of todo) {
    if (t.txt == null) continue;
    let pend = false;
    const txt = t.txt.replace(IMG, u => { const k = lgKey(u); if (LG[k] === 1) return LGBASE + k; if (LG[k] === -1) return ''; pend = true; return u; });
    t.buf = Buffer.from(txt); t.pend = pend;
  }
}
const norm = s => s.replace(/"_at":"[^"]*",?/g, '').replace(/"at":"[^"]*",?/g, '');
async function sync(out) {
  const c = init(out); if (!c) return;
  const files = walk(out, '', []); let up = 0, fail = 0;
  const todo = [];
  for (const rel of files) {
    let buf; try { buf = fs.readFileSync(path.join(out, rel)); } catch (_) { continue; }
    const h = crypto.createHash('md5').update(rel.endsWith('.json') ? norm(buf.toString('utf8')) : buf).digest('hex');
    const live = /^(sb|day|d)\/|^status\.json$/.test(rel);
    if (HASH[rel] === h && !(live && rel === 'status.json')) continue;
    todo.push({ rel, buf, h });
  }
  try { await scrub(c, out, todo); } catch (e) { console.error('r2: falló scrub', e.message); }
  for (let i = 0; i < todo.length; i += 8) {
    await Promise.all(todo.slice(i, i + 8).map(async t => { const { rel, buf, h } = t;
      try {
        await c.send(new S3.PutObjectCommand({ Bucket: BUCKET, Key: rel, Body: buf, ContentType: rel.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', CacheControl: /^(sb|day)\/|^status\.json$|^u\/(wa|basket|volley|euroleague)/.test(rel) ? 'public, max-age=15' : 'public, max-age=60' }));
        if (!t.pend) HASH[rel] = h; up++;
      } catch (e) { fail++; if (fail < 4) console.error('r2: falló', rel, e.name, e.message, (e.stack || '').split('\n')[1] || ''); }
    }));
  }
  if (up) { try { fs.writeFileSync(HF, JSON.stringify(HASH)); } catch (_) {} }
  if (up || fail) console.log(`r2: subidos ${up}${fail ? ', fallaron ' + fail : ''}`);
}
module.exports = { sync };
