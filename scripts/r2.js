// Sube a Cloudflare R2 (bucket butaca-datos, servido en datos.butacadeportes.com) solo los archivos cuyo contenido cambió.
// Ignora el sello "_at" para no reescribir archivos que solo cambiaron de hora. Usa la API compatible con S3.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ACC = process.env.R2_ACCOUNT_ID || '8fc24df59c310c3f7122ca8ee727d890';
const BUCKET = process.env.R2_BUCKET || 'butaca-datos';
const KEY = (process.env.R2_ACCESS_KEY_ID || '').replace(/\s+/g, ''), SECRET = (process.env.R2_SECRET_ACCESS_KEY || '').replace(/\s+/g, '');
let S3 = null, client = null, HASH = null, HF = null, warned = false;
const SKIP = /^(\.git|probe)(\/|$)|^u\/r2_hashes\.json$|^\.r2/;
function init(out) {
  if (client !== null) return client;
  if (!KEY || !SECRET) { if (!warned) { console.log('r2: sin credenciales, no se sube'); warned = true; } client = false; return false; }
  try { S3 = require('@aws-sdk/client-s3'); } catch (e) { console.error('r2: falta @aws-sdk/client-s3'); client = false; return false; }
  client = new S3.S3Client({ region: 'auto', endpoint: `https://${ACC}.r2.cloudflarestorage.com`, credentials: { accessKeyId: KEY, secretAccessKey: SECRET }, forcePathStyle: true, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED' });
  HF = path.join(out, '.r2hashes.json');
  try { HASH = JSON.parse(fs.readFileSync(HF, 'utf8')); } catch (_) { HASH = {}; }
  return client;
}
function walk(dir, base, out) { for (const n of fs.readdirSync(dir, { withFileTypes: true })) { const rel = base ? base + '/' + n.name : n.name; if (SKIP.test(rel)) continue; const p = path.join(dir, n.name); if (n.isDirectory()) walk(p, rel, out); else out.push(rel); } return out; }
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
  for (let i = 0; i < todo.length; i += 8) {
    await Promise.all(todo.slice(i, i + 8).map(async ({ rel, buf, h }) => {
      try {
        await c.send(new S3.PutObjectCommand({ Bucket: BUCKET, Key: rel, Body: buf, ContentType: rel.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', CacheControl: /^(sb|day)\/|^status\.json$|^u\/(wa|basket|volley|euroleague)/.test(rel) ? 'public, max-age=15' : 'public, max-age=60' }));
        HASH[rel] = h; up++;
      } catch (e) { fail++; if (fail < 4) console.error('r2: falló', rel, e.name, e.message, (e.stack || '').split('\n')[1] || ''); }
    }));
  }
  if (up) { try { fs.writeFileSync(HF, JSON.stringify(HASH)); } catch (_) {} }
  if (up || fail) console.log(`r2: subidos ${up}${fail ? ', fallaron ' + fail : ''}`);
}
module.exports = { sync };
