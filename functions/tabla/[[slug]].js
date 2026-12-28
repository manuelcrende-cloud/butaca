import { loadIndex, page, html, esc, hora, SITE, AKA, crumbs, vueOf } from '../_lib.js';
// Tablas de posiciones ("tabla de posiciones premier league", "tabla liga profesional"): se busca todos los días
const ARGC = new Set(['torneo-clausura', 'torneo-apertura', 'liga-profesional']);
export async function onRequest({ params }) {
  const s = (Array.isArray(params.slug) ? params.slug.join('/') : (params.slug || '')).replace(/\/$/, '');
  let D; try { D = await loadIndex(); } catch (e) { return html(page({ title: 'Butaca', desc: '', canonical: SITE + '/tabla/', body: '<p>Estamos actualizando los datos. Probá de nuevo en un minuto.</p><a class="cta" href="/">Abrir Butaca</a>' }), 30); }
  const TB = D.tb || {}, kt = (D.kn && D.kn.t) || {};
  if (!s) {
    const body = `<h1>Tablas de posiciones</h1><p class="sub">Fútbol argentino, ligas de Europa, Liga MX y más. Actualizadas todos los días.</p><div class="chips">${Object.entries(TB).map(([k, t]) => `<a href="/tabla/${k}">${esc(t.n)}</a>`).join('')}</div><a class="cta" href="/">Ver la agenda de hoy en Butaca</a>`;
    return html(page({ title: 'Tablas de posiciones: Liga Profesional, Premier, LaLiga, Liga MX y más | Butaca', desc: 'Tablas de posiciones actualizadas del fútbol argentino, la Premier League, LaLiga, Serie A, Liga MX, Champions League y más.', canonical: `${SITE}/tabla/`, body }));
  }
  const T = TB[s];
  if (!T) return new Response(page({ title: 'No encontramos esa tabla | Butaca', desc: '', canonical: `${SITE}/tabla/`, body: '<h1>No encontramos esa tabla</h1><a class="cta" href="/tabla/">Ver todas las tablas</a>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  // Link al equipo solo si su página es de este torneo (evita mandar al Liverpool de Uruguay a la página del de Inglaterra)
  const own = sl => kt[sl] && (kt[sl][1] === s || (s === 'liga-profesional' && ARGC.has(kt[sl][1])) || (s === 'champions-league'));
  const team = r => own(r[2]) ? `<a class="lk" href="/donde-ver/${r[2]}">${esc(r[1])}</a>` : esc(r[1]);
  const tbl = g => `${g.n ? `<h2>${esc(g.n)}</h2>` : ''}<div style="overflow-x:auto;background:#fff;border:1px solid #e5e7eb;border-radius:14px"><table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr style="color:#5b6270;font-size:12px;text-align:center"><th style="padding:8px 6px;text-align:left" colspan="2">Equipo</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>DG</th><th style="padding-right:10px">Pts</th></tr></thead><tbody>${g.rows.map(r => `<tr style="border-top:1px solid #eef0f3;text-align:center"><td style="padding:8px 6px;color:#5b6270;width:22px">${r[0]}</td><td style="text-align:left;white-space:nowrap">${team(r)}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td>${r[7]}</td><td>${r[8]}</td><td>${r[7] - r[8] > 0 ? '+' : ''}${r[7] - r[8]}</td><td style="padding-right:10px"><b>${r[9]}</b></td></tr>`).join('')}</tbody></table></div>`;
  const top = T.g.length === 1 ? T.g[0].rows.slice(0, 3) : T.g.map(g => g.rows[0]);
  const nm = `${T.n}${T.s ? (/^Torneo/.test(T.s) ? ': ' : ' ') + T.s : ''}`;
  // En el receso, la tabla es la del torneo que terminó (ej. Liga MX: Apertura 2026)
  const v = vueOf(s, Date.now()), torneo = v && v.fg ? v.fg.replace(/^Goleadores del /, '') : null, aka = AKA[s];
  const art = /^LaLiga/.test(T.n) ? '' : /^Brasileirão/.test(T.n) ? 'el ' : 'la ';
  const cual = torneo ? (torneo.includes(T.n) ? `del ${torneo}` : `del ${torneo} de ${art}${T.n}`) : `de ${art}${nm}`.replace(/^de el /, 'del ');
  const title = s === 'liga-mx' ? `Tabla general Liga MX ${torneo || T.s}: posiciones | Butaca` : s === 'champions-league' ? `Posiciones de la Champions League ${T.s} (Liga de Campeones) | Butaca` : `Tabla de posiciones ${cual}${aka && !/^Torneo/.test(T.s) && s !== 'liga-profesional' ? ` (${aka})` : ''} | Butaca`;
  const pts = r => `${r[9]} ${r[9] === 1 ? 'punto' : 'puntos'} en ${r[3]} ${r[3] === 1 ? 'partido' : 'partidos'}`;
  const resumen = T.g.length === 1
    ? `${top[0][1]} está primero en la tabla ${cual}, con ${pts(top[0])}.${top[1] ? ` Segundo está ${top[1][1]} (${top[1][9]})` : ''}${top[2] ? ` y tercero ${top[2][1]} (${top[2][9]}).` : top[1] ? '.' : ''}`
    : T.g.map(g => `${g.n ? g.n + ': ' : ''}${g.rows[0][1]} primero, con ${pts(g.rows[0])}.`).join(' ');
  const desc = `${resumen} Posiciones completas, actualizadas todos los días.`;
  const body = `<h1>${s === 'liga-mx' ? 'Tabla general' : 'Tabla de posiciones'}: ${esc(torneo ? (torneo.includes(T.n) ? torneo : `${T.n} ${torneo}`) : nm)}</h1><p class="sub">${aka ? esc(aka[0].toUpperCase() + aka.slice(1)) + ' · ' : ''}Actualizada ${esc(hora(D._at))} h (hora argentina) · PJ jugados · DG diferencia de gol</p>
<p>${esc(resumen)}</p>${v ? `<p>${esc(v.x)}</p>` : ''}
${T.g.map(tbl).join('')}
<a class="cta" href="/donde-ver/${s === 'liga-profesional' ? '' : s}">${s === 'liga-profesional' ? 'Ver equipos y dónde ver sus partidos' : `Próximos partidos de ${esc(T.n)} y dónde verlos`}</a>
${(D.gl || {})[s] ? `<h2>Goleadores</h2><div class="chips"><a href="/goleadores/${s}">Goleadores de ${esc(T.n)}</a></div>` : ''}
<h2>Otras tablas</h2><div class="chips">${Object.entries(TB).filter(([k]) => k !== s).map(([k, t]) => `<a href="/tabla/${k}">${esc(t.n)}</a>`).join('')}</div>`;
  const ld = crumbs([['Tablas de posiciones', `${SITE}/tabla/`], [T.n, `${SITE}/tabla/${s}`]]);
  return html(page({ title, desc, canonical: `${SITE}/tabla/${s}`, body, ld, foot: 'Actualizado todos los días.' }));
}
