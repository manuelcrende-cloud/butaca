export const DATA = 'https://datos.butacadeportes.com/seo/index.json';
export const SITE = 'https://butacadeportes.com';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TZ = 'America/Argentina/Buenos_Aires';
export const fecha = t => new Date(t).toLocaleDateString('es-AR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
export const hora = t => new Date(t).toLocaleTimeString('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
export const fechaZ = (t, tz) => new Date(t).toLocaleDateString('es-AR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' });
export const horaZ = (t, tz) => new Date(t).toLocaleTimeString('es-AR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
export const diaZ = (t, tz) => new Date(t).toLocaleDateString('en-CA', { timeZone: tz });
export const MX = 'America/Mexico_City', AR = 'America/Argentina/Buenos_Aires';
export const ICO = { futbol: '⚽', rugby: '🏉', basquet: '🏀', nfl: '🏈', f1: '🏎️', motor: '🏁', tenis: '🎾', padel: '🎾' };
export async function loadIndex() {
  const r = await fetch(DATA, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) throw new Error('datos ' + r.status);
  return r.json();
}
// Torneos fuertes para Argentina: solo sus páginas (y las de sus equipos y partidos) se ofrecen a Google; el resto queda noindex para no inflar el sitio con páginas flojas.
export const WL = new Set(['torneo-clausura', 'torneo-apertura', 'liga-profesional', 'primera-nacional', 'trofeo-de-campeones', 'copa-argentina', 'copa-libertadores', 'copa-sudamericana', 'premier-league', 'laliga', 'serie-a', 'bundesliga', 'ligue-1', 'champions-league', 'europa-league', 'mls', 'liga-mx', 'brasileirao', 'nba', 'nfl', 'seleccion-argentina', 'eliminatorias-sudamericanas', 'amistosos-internacionales', 'copa-america', 'mundial']);
// Argentinos más buscados: su página queda siempre indexable, también en recesos (si no, entra y sale de Google con cada parate).
export const TOPA = new Set(['lionel-messi', 'lautaro-martinez', 'julian-alvarez', 'cristian-romero', 'rodrigo-de-paul', 'enzo-fernandez', 'alexis-mac-allister', 'emiliano-martinez', 'nicolas-tagliafico', 'nahuel-molina', 'lisandro-martinez', 'exequiel-palacios', 'giovani-lo-celso', 'nico-gonzalez', 'nico-paz', 'franco-mastantuono', 'giuliano-simeone', 'alejandro-garnacho', 'paulo-dybala', 'geronimo-rulli', 'juan-musso', 'facundo-medina', 'leonardo-balerdi', 'valentin-barco', 'giovanni-simeone']);
// Torneos en receso: cuándo vuelven. Cada fecha con dos fuentes (24/12/2026): UEFA y Football Web Pages; bundesliga.com y anstosszeiten; TUDN y Excélsior; mlssoccer.com, AP y Reuters; CBF (Trivela, Estadão); Infobae y ESPN. "h": hasta cuándo se muestra.
export const VUE = {
  'champions-league': { a: 'la', h: '2027-01-20T03:00Z', c: '19 de enero', x: 'La Champions League vuelve el martes 19 y el miércoles 20 de enero de 2027, con la fecha 7 de la fase de liga. La fecha 8, la última, se juega completa el miércoles 27 de enero.' },
  'europa-league': { a: 'la', h: '2027-01-22T03:00Z', c: '21 de enero', x: 'La Europa League vuelve el jueves 21 de enero de 2027, con la fecha 7 de la fase de liga. La fecha 8, la última, es el jueves 28 de enero.' },
  'bundesliga': { a: 'la', eq: 1, h: '2027-01-09T03:00Z', c: '8 de enero', x: 'La Bundesliga vuelve del receso de invierno el viernes 8 de enero de 2027, con la fecha 15.' },
  'liga-mx': { a: 'la', eq: 1, fin: 'Tabla final del Apertura 2026 (fase regular)', fg: 'Goleadores del Apertura 2026', h: '2027-01-09T06:00Z', c: '8 de enero', x: 'La Liga MX vuelve el viernes 8 de enero de 2027, con la jornada 1 del Torneo Clausura. Lo abren Atlante y Querétaro.' },
  'brasileirao': { a: 'el', fin: 'Así terminó el Brasileirão 2026', fg: 'Goleadores del Brasileirão 2026', h: '2027-01-28T03:00Z', c: '27 de enero', x: 'El Brasileirão 2027 arranca el miércoles 27 de enero, con la primera fecha repartida entre el miércoles 27 y el jueves 28.' },
  'primera-nacional': { a: 'la', h: '2027-02-07T03:00Z', c: '6 de febrero', x: 'La Primera Nacional 2027 arranca el fin de semana del sábado 6 de febrero.' },
  'mls': { a: 'la', eq: 1, fin: 'Así terminó la fase regular 2026', h: '2027-02-20T05:00Z', c: '19 de febrero', x: 'La MLS vuelve el viernes 19 de febrero de 2027, con Inter Miami vs FC Cincinnati en Miami.' },
};
export const vueOf = (k, now) => VUE[k] && now < Date.parse(VUE[k].h) ? VUE[k] : null;
// Cómo busca la gente cada torneo ("goleadores liga española", "liga de campeones posiciones", "tabla de goleo liga mx")
export const AKA = { 'champions-league': 'Liga de Campeones de la UEFA', 'laliga': 'liga española', 'premier-league': 'liga inglesa', 'serie-a': 'liga italiana', 'bundesliga': 'liga alemana', 'ligue-1': 'liga francesa', 'liga-profesional': 'fútbol argentino', 'liga-mx': 'fútbol mexicano', 'brasileirao': 'liga brasileña', 'primeira-liga': 'liga de Portugal' };
export const crumbs = l => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: l.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
export function page({ title, desc, canonical, body, ld, foot, robots }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">${robots ? `<meta name="robots" content="${robots}">` : ''}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Butaca"><meta property="og:image" content="${SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0f1115"><link rel="icon" href="/icon.svg">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
<style>body{margin:0;font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f6f7f9;color:#14161a}a{color:inherit}
header{background:#0f1115;color:#fff;padding:12px 16px;display:flex;align-items:center;gap:10px}header a{text-decoration:none;font-weight:800;font-size:20px;display:flex;align-items:center;gap:8px}
main{max-width:760px;margin:0 auto;padding:16px}h1{font-size:26px;line-height:1.2;margin:8px 0 6px}h2{font-size:18px;margin:22px 0 8px}.sub{color:#5b6270;margin:0 0 14px}
.next{background:#fff;border:2px solid #ffb000;border-radius:14px;padding:14px 16px}.next .when{font-weight:800;font-size:20px}.tv{display:inline-block;background:#fff4d6;border-radius:8px;padding:2px 8px;font-weight:600;margin-top:6px}
ul.m{list-style:none;padding:0;margin:0;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb}ul.m li{padding:10px 14px;border-top:1px solid #eef0f3}ul.m li:first-child{border-top:0}
.d{color:#5b6270;font-size:13px}.r{font-weight:800}.cta{display:block;text-align:center;background:#ffb000;color:#0f1115;font-weight:800;border-radius:12px;padding:14px;margin:22px 0;text-decoration:none}
.mt{display:flex;gap:10px;flex-wrap:wrap}.mt>div{flex:1 1 220px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:10px 12px}.mt b{font-size:20px}.mt .d{margin-bottom:2px}a.lk{text-decoration:none}a.lk:hover{text-decoration:underline}
.chips a{display:inline-block;background:#fff;border:1px solid #e5e7eb;border-radius:999px;padding:6px 12px;margin:4px 4px 0 0;text-decoration:none;font-size:14px}footer{color:#5b6270;font-size:13px;text-align:center;padding:24px 16px}</style></head>
<body><header><a href="/"><svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#ffb000"/><path d="M9 8.5h14a2 2 0 0 1 2 2V17H7v-6.5a2 2 0 0 1 2-2z" fill="#0f1115"/><rect x="5.5" y="17" width="21" height="4" rx="1.6" fill="#0f1115"/><rect x="8.5" y="21" width="3" height="4.5" rx="1" fill="#0f1115"/><rect x="20.5" y="21" width="3" height="4.5" rx="1" fill="#0f1115"/></svg>butaca</a></header>
<main>${body}</main><footer>${foot || 'Horarios en hora argentina. Canales para Argentina; pueden cambiar.'} © ${new Date().getFullYear()} Butaca · <a href="/donde-ver/">Todos los equipos</a></footer></body></html>`;
}
export const html = (s, ttl = 600) => new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': `public, max-age=${ttl}` } });
