// Butaca: envía por mail los avisos pendientes guardados en Firestore (users/{uid}.mail).
// Corre en GitHub Actions cada 15 minutos. Requiere secretos: FIREBASE_SA, GMAIL_USER, GMAIL_APP_PASS.
if (!process.env.FIREBASE_SA || !process.env.GMAIL_USER || !process.env.GMAIL_APP_PASS) { console.log('Avisos por mail sin configurar todavía (faltan secretos).'); process.exit(0); }
const admin = require('firebase-admin');
const nodemailer = require('nodemailer');

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();
const mailer = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASS },
});
const WINDOW_MIN = 20; // el cron corre cada 15 min; margen para no perder avisos
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

(async () => {
  const now = Date.now();
  const snap = await db.collection('users').where('mail.on', '==', true).get();
  let sent = 0;
  for (const d of snap.docs) {
    const u = d.data();
    const m = u.mail || {};
    if (!u.email || !Array.isArray(m.items)) continue;
    const done = new Set(u.mailSent || []);
    const lead = (m.min || 30) * 60e3;
    const due = m.items.filter(it => {
      const st = Date.parse(it.t);
      return !done.has(it.id) && st - now <= lead + WINDOW_MIN * 60e3 && st - now > -10 * 60e3;
    });
    if (!due.length) continue;
    const fmt = iso => new Intl.DateTimeFormat('es-AR', { timeZone: m.tz || 'America/Argentina/Buenos_Aires', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
    const rows = due.map(it => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee"><b style="font-size:15px">${esc(it.title)}</b><br><span style="color:#666;font-size:13px">${esc(it.comp)} · ${esc(fmt(it.t))}</span>${it.tv ? `<br><span style="font-size:13px">Dónde verlo: <b>${esc(it.tv)}</b></span>` : ''}${it.rep ? `<br><span style="font-size:13px;color:#666">Repetición: ${esc(it.rep)}</span>` : ''}</td></tr>`).join('');
    const subject = due.length === 1 ? `Empieza pronto: ${due[0].title}` : `Empiezan pronto: ${due.length} partidos`;
    const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:auto"><h2 style="margin:0 0 4px">🍿 Butaca</h2><p style="color:#666;margin:0 0 12px">Lo que seguís arranca en breve.</p><table style="width:100%;border-collapse:collapse">${rows}</table><p style="margin-top:16px"><a href="https://manuelcrende-cloud.github.io/butaca/" style="background:#ffb000;color:#111;padding:10px 14px;border-radius:8px;text-decoration:none;font-weight:700">Abrir Butaca</a></p><p style="color:#999;font-size:11px">Recibís esto porque activaste "Avisos por mail" en Butaca. Lo podés desactivar en Personalizar.</p></div>`;
    try {
      await mailer.sendMail({ from: `Butaca <${process.env.GMAIL_USER}>`, to: u.email, subject, html });
      const ids = [...done, ...due.map(x => x.id)].slice(-300);
      await d.ref.set({ mailSent: ids }, { merge: true });
      sent += due.length;
    } catch (e) { console.error('fallo envío', d.id, e.message); }
  }
  console.log('avisos enviados:', sent);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
