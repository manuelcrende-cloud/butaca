import { loadIndex, page, html, esc, fecha, hora, ICO, SITE } from '../_lib.js';
// Guías "cómo ver X en Argentina": qué contratar, qué más trae ese plan y los próximos partidos.
// Solo datos validados con dos fuentes. Sin precios: cambian todos los meses (se manda a la web oficial).
// Disney+ Premium: el plan Estándar dejó de traer ESPN (c5n; infozona). Pack Fútbol = ESPN Premium + TNT Sports (infozona; c5n).
const DP = { plan: 'Disney+ Premium', url: 'https://www.disneyplus.com/es-ar', nota: 'Tiene que ser el plan Premium: el plan Estándar de Disney+ no trae las señales de ESPN.' };
const G = {
  'disney-plus-premium': { t: 'Disney+ Premium', hub: 1 },
  'premier-league': { t: 'la Premier League', n: 'Premier League', comps: ['Premier League'], ...DP },
  'champions-league': { t: 'la Champions League', n: 'Champions League', comps: ['Champions League'], ...DP },
  'copa-libertadores': { t: 'la Copa Libertadores', n: 'Copa Libertadores', comps: ['Copa Libertadores'], ...DP },
  'copa-sudamericana': { t: 'la Copa Sudamericana', n: 'Copa Sudamericana', comps: ['Copa Sudamericana'], ...DP },
  'europa-league': { t: 'la Europa League', n: 'Europa League', comps: ['Europa League'], ...DP },
  'serie-a': { t: 'la Serie A de Italia', n: 'Serie A', comps: ['Serie A'], ...DP },
  'bundesliga': { t: 'la Bundesliga', n: 'Bundesliga', comps: ['Bundesliga'], ...DP },
  'nba': { t: 'la NBA', n: 'NBA', comps: ['NBA'], plan: 'NBA League Pass', url: 'https://www.nba.com', nota: 'NBA League Pass es la plataforma oficial de la liga y la que tiene todos los partidos de la temporada.', extra: 'Algunos partidos también van por HBO Max, Disney+ Premium o Prime Video. En Butaca ves el canal de cada uno.' },
  'nfl': { t: 'la NFL', n: 'NFL', comps: ['NFL'], ...DP, extra: 'Para ver todos los partidos también está NFL Game Pass, que en Argentina se contrata a través de DAZN.' },
  'formula-1': { t: 'la Fórmula 1', n: 'Fórmula 1', comps: [], ...DP, extra: 'Además está F1 TV Pro, la plataforma oficial de la Fórmula 1, con todas las sesiones y las cámaras a bordo.', link: ['/donde-ver/franco-colapinto', 'Cuándo corre Franco Colapinto'] },
  'liga-profesional': { t: 'la Liga Profesional', n: 'Liga Profesional', por: 'con el Pack Fútbol', ti: 'Cómo ver el fútbol argentino: qué es el Pack Fútbol y cómo contratarlo | Butaca', h1: 'Cómo ver el fútbol argentino (Liga Profesional)', comps: ['Torneo Clausura', 'Torneo Apertura', 'Liga Profesional'], plan: 'Pack Fútbol', nota: 'El Pack Fútbol suma las dos señales que tienen los partidos de Primera: ESPN Premium y TNT Sports. Se contrata como adicional en tu cableoperador o servicio de TV online (Flow, Telecentro, DirecTV y DGO, Movistar, entre otros). TNT Sports también se puede contratar sola, pero trae solo los partidos que le tocan a esa señal.', tabla: 'liga-profesional' },
  'primera-nacional': { t: 'la Primera Nacional', n: 'Primera Nacional', comps: ['Primera Nacional'], plan: 'LPF Play', nota: 'Desde 2026 el ascenso se ve por LPF Play, la plataforma de la AFA, con suscripción paga.' }
};
const fq = (q, a) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
export async function onRequest({ params }) {
  const s = (Array.isArray(params.slug) ? params.slug.join('/') : (params.slug || '')).replace(/\/$/, '');
  let D = {}; try { D = await loadIndex(); } catch (_) {}
  const ev = D.ev || [], now = Date.now();
  if (!s) {
    const body = `<h1>Cómo ver cada deporte en Argentina</h1><p class="sub">Qué plan contratar para cada liga, qué más trae y los próximos partidos.</p><div class="chips">${Object.entries(G).map(([k, g]) => `<a href="/como-ver/${k}">${esc(g.hub ? 'Qué trae Disney+ Premium' : g.n)}</a>`).join('')}</div><a class="cta" href="/partidos-de-hoy">Partidos de hoy y dónde verlos</a>`;
    return html(page({ title: 'Cómo ver fútbol, NBA, NFL y F1 en Argentina: qué contratar | Butaca', desc: 'Qué plan contratar para ver la Liga Profesional, la Premier, la Champions, la Libertadores, la NBA, la NFL y la Fórmula 1 en Argentina.', canonical: `${SITE}/como-ver/`, body }));
  }
  const g = G[s];
  if (!g) return new Response(page({ title: 'No encontramos esa guía | Butaca', desc: '', canonical: `${SITE}/como-ver/`, body: '<h1>No encontramos esa guía</h1><a class="cta" href="/como-ver/">Ver todas las guías</a>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  const same = Object.entries(G).filter(([k, x]) => !x.hub && x.plan === 'Disney+ Premium');
  if (g.hub) {
    const body = `<h1>Qué deportes trae Disney+ Premium en Argentina</h1>
<p class="sub" style="font-size:17px;color:#1b1e26"><b>Disney+ Premium trae las señales de ESPN</b>: Premier League, Champions League, Libertadores, Sudamericana, Europa League, Serie A, Bundesliga, NBA, NFL y Fórmula 1, entre otros.</p>
<p>${esc(DP.nota)}</p>
<h2>Guías por liga</h2><div class="chips">${same.map(([k, x]) => `<a href="/como-ver/${k}">${esc(x.n)}</a>`).join('')}</div>
<p class="d">El precio cambia seguido: revisalo en la <a href="${DP.url}" rel="nofollow noopener" target="_blank">web oficial de Disney+</a> antes de contratar.</p>
<a class="cta" href="/partidos-de-hoy">Qué partidos hay hoy y por dónde se ven</a>`;
    const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [fq('¿Qué deportes trae Disney+ Premium en Argentina?', 'Las señales de ESPN: Premier League, Champions League, Libertadores, Sudamericana, Europa League, Serie A, Bundesliga, NBA, NFL y Fórmula 1, entre otros.'), fq('¿El plan Estándar de Disney+ trae ESPN?', 'No. Para ver ESPN hay que tener el plan Premium.')] };
    return html(page({ title: 'Disney+ Premium en Argentina: qué deportes trae y qué plan contratar | Butaca', desc: 'Qué deportes se ven con Disney+ Premium en Argentina: Premier, Champions, Libertadores, NBA, NFL, F1 y más. Por qué tiene que ser el plan Premium.', canonical: `${SITE}/como-ver/${s}`, body, ld }));
  }
  const up = ev.filter(e => g.comps.includes(e.c) && e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3).sort((a, b) => a.t.localeCompare(b.t)).slice(0, 8);
  const li = e => `<li><div class="d">${esc(fecha(e.t))} · ${e.st === 'in' ? '<b style="color:#d4343a">EN VIVO</b>' : esc(hora(e.t)) + ' h'}</div><div>${ICO[e.s] || ''} <a class="lk" href="/donde-ver/${e.hs}-vs-${e.as}">${esc(e.h)} vs ${esc(e.a)}</a></div></li>`;
  const otros = g.plan === 'Disney+ Premium' ? same.filter(([k]) => k !== s) : [];
  const tb = (D.tb || {})[g.tabla || s], gl = (D.gl || {})[g.tabla || s];
  const body = `<h1>${esc(g.h1 || `Cómo ver ${g.t} en Argentina`)}</h1>
<p class="sub" style="font-size:17px;color:#1b1e26"><b>En Argentina, ${esc(g.t)} se ve ${esc(g.por || 'por ' + g.plan)}.</b></p>
<h2>Qué contratar</h2><p>${esc(g.nota)}${g.extra ? ' ' + esc(g.extra) : ''}</p>
${g.url ? `<p class="d">El precio cambia seguido: revisalo en la <a href="${g.url}" rel="nofollow noopener" target="_blank">web oficial</a> antes de contratar.</p>` : '<p class="d">El precio cambia según el proveedor y la zona: consultalo antes de contratar.</p>'}
${up.length ? `<h2>Próximos partidos</h2><ul class="m">${up.map(li).join('')}</ul>` : ''}
${otros.length ? `<h2>Con el mismo plan también ves</h2><div class="chips">${otros.map(([k, x]) => `<a href="/como-ver/${k}">${esc(x.n)}</a>`).join('')}</div>` : ''}
${tb || gl || g.link ? `<h2>Más</h2><div class="chips">${tb ? `<a href="/tabla/${g.tabla || s}">Tabla de posiciones</a>` : ''}${gl ? `<a href="/goleadores/${g.tabla || s}">Goleadores</a>` : ''}${g.link ? `<a href="${g.link[0]}">${esc(g.link[1])}</a>` : ''}</div>` : ''}
<a class="cta" href="/">Abrí Butaca: todos los partidos con hora y canal</a>`;
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [fq(`¿Dónde se ve ${g.t} en Argentina?`, `Se ve ${g.por || 'por ' + g.plan}.`), fq(`¿Qué hay que contratar para ver ${g.t}?`, g.nota)] };
  return html(page({ title: g.ti || `Cómo ver ${g.t} en Argentina: qué contratar y próximos partidos | Butaca`, desc: `${g.t.charAt(0).toUpperCase() + g.t.slice(1)} se ve en Argentina ${g.por || 'por ' + g.plan}. Qué plan contratar, qué más trae y los próximos partidos con hora.`, canonical: `${SITE}/como-ver/${s}`, body, ld }));
}
