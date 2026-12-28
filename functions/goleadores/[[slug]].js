import { loadIndex, page, html, esc, hora, SITE, AKA, crumbs, vueOf } from '../_lib.js';
// Goleadores ("goleadores de la premier", "tabla de goleadores liga profesional"): datos de ESPN, actualizados todos los días
export async function onRequest({ params }) {
  const s = (Array.isArray(params.slug) ? params.slug.join('/') : (params.slug || '')).replace(/\/$/, '');
  let D; try { D = await loadIndex(); } catch (e) { return html(page({ title: 'Butaca', desc: '', canonical: SITE + '/goleadores/', body: '<p>Estamos actualizando los datos. Probá de nuevo en un minuto.</p><a class="cta" href="/">Abrir Butaca</a>' }), 30); }
  const GL = D.gl || {}, ath = D.ath || {}, kt = (D.kn && D.kn.t) || {};
  if (!s) {
    const body = `<h1>Tablas de goleadores</h1><p class="sub">Los máximos goleadores de cada torneo, actualizados todos los días.</p><div class="chips">${Object.entries(GL).map(([k, g]) => `<a href="/goleadores/${k}">${esc(g.n)}</a>`).join('')}</div><a class="cta" href="/tabla/">Ver las tablas de posiciones</a>`;
    return html(page({ title: 'Goleadores: Liga Profesional, Premier, LaLiga, Champions y más | Butaca', desc: 'Tablas de goleadores actualizadas del fútbol argentino, la Premier League, LaLiga, Serie A, Liga MX, Champions, Libertadores y más.', canonical: `${SITE}/goleadores/`, body }));
  }
  const G = GL[s];
  if (!G) return new Response(page({ title: 'No encontramos esos goleadores | Butaca', desc: '', canonical: `${SITE}/goleadores/`, body: '<h1>No encontramos ese torneo</h1><a class="cta" href="/goleadores/">Ver todos los goleadores</a>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  // Argentinos con página propia: link a "a qué hora juega" (lo más útil para el que busca)
  const who = r => ath[r[1]] && ath[r[1]].club === r[2] ? `<a class="lk" href="/donde-ver/${r[1]}"><b>${esc(r[0])}</b> 🇦🇷</a>` : `<b>${esc(r[0])}</b>`;
  const team = r => kt[r[3]] ? `<a class="lk" href="/donde-ver/${r[3]}">${esc(r[2])}</a>` : esc(r[2]);
  let pos = 0, prev = null;
  const rows = G.r.map((r, i) => { if (r[4] !== prev) { pos = i + 1; prev = r[4]; } return `<tr style="border-top:1px solid #eef0f3"><td style="padding:9px 8px;color:#5b6270;width:24px;text-align:center">${pos}</td><td style="padding:9px 4px">${who(r)}<div class="d">${team(r)}</div></td><td style="text-align:center;color:#5b6270">${r[5] != null ? r[5] : ''}</td><td style="text-align:center;padding-right:12px;font-size:18px"><b>${r[4]}</b></td></tr>`; }).join('');
  const top = G.r.slice(0, 3);
  const la = /^(Liga|Copa|Premier|Champions|Serie|Bundesliga|Ligue|Primeira)/.test(G.n) ? 'la ' : G.n === 'Brasileirão' ? 'el ' : '';
  const deLa = `${la}${G.n}`, del = x => `de ${x}`.replace(/^de el /, 'del ');
  const aka = AKA[s], v = vueOf(s, Date.now());
  const goles = n => `${n} ${n === 1 ? 'gol' : 'goles'}`, pj = r => r[5] != null ? ` en ${r[5]} ${r[5] === 1 ? 'partido' : 'partidos'}` : '';
  const lista = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0];
  // En el receso la tabla es la del torneo que terminó: se dice cuál es (ej. Liga MX: Apertura 2026)
  const torneo = v && v.fg ? v.fg.replace(/^Goleadores del /, '') : null;
  const cual = torneo ? (torneo.includes(G.n) ? `del ${torneo}` : `del ${torneo} de ${deLa}`) : /^Torneo/.test(G.s) ? `del ${G.s} de ${deLa}` : `${del(deLa)}${G.s ? ' ' + G.s : ''}`;
  // Respuesta directa arriba de todo: quién es el goleador
  const lid = G.r.filter(r => r[4] === G.r[0][4]), sig = G.r.slice(lid.length, lid.length + 2);
  const quien = lid.length === 1 ? `El goleador ${cual} es ${lid[0][0]} (${lid[0][2]}), con ${goles(lid[0][4])}${pj(lid[0])}.` : `Los goleadores ${cual} son ${lista(lid.map(r => `${r[0]} (${r[2]})`))}, con ${goles(lid[0][4])} cada uno.`;
  const sigTxt = sig.length ? ` ${sig.length > 1 ? 'Lo siguen' : 'Lo sigue'} ${lista(sig.map(r => `${r[0]} (${r[2]}, ${goles(r[4])})`))}.`.replace(' Lo ', lid.length > 1 ? ' Los ' : ' Lo ') : '';
  // Argentino mejor ubicado (solo ligas del exterior: en la local casi todos lo son)
  const arg = s === 'liga-profesional' ? null : G.r.find(r => ath[r[1]] && ath[r[1]].sp === 'futbol' && ath[r[1]].club === r[2]);
  const faq = [[`¿Quién es el goleador ${cual}?`, quien + sigTxt]];
  if (arg) faq.push([`¿Qué argentino tiene más goles ${cual.replace(/^de el /, 'del ')}?`, `${arg[0]} (${arg[2]}), con ${goles(arg[4])}${pj(arg)}.`]);
  if (v) faq.push([`¿Cuándo vuelve ${deLa}?`, v.x]);
  const h1 = s === 'liga-mx' ? `Tabla de goleo de la Liga MX${torneo ? ': ' + torneo : G.s ? ' ' + G.s : ''}` : `Goleadores ${cual}`;
  const title = s === 'liga-mx' ? `Tabla de goleo Liga MX ${torneo || G.s}: goleadores | Butaca` : s === 'champions-league' ? `Goleadores de la Champions League ${G.s} (Liga de Campeones) | Butaca` : `Tabla de goleadores ${cual}${aka && !/^Torneo/.test(G.s) && s !== 'liga-profesional' ? ` (${aka})` : ''} | Butaca`;
  const desc = `${quien}${sigTxt} Tabla completa, actualizada todos los días.`;
  const body = `<h1>${esc(h1)}</h1><p class="sub">${aka ? esc(aka[0].toUpperCase() + aka.slice(1)) + ' · ' : ''}Actualizada ${esc(hora(D._at))} h (hora argentina) · PJ partidos jugados</p>
<p>${esc(quien + sigTxt)}</p>
<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden"><table style="width:100%;border-collapse:collapse;font-size:15px"><thead><tr style="color:#5b6270;font-size:12px"><th></th><th style="text-align:left;padding:8px 4px">Jugador</th><th>PJ</th><th style="padding-right:12px">Goles</th></tr></thead><tbody>${rows}</tbody></table></div>
<a class="cta" href="${(D.tb || {})[s] ? '/tabla/' + s : '/tabla/'}">Ver la tabla de posiciones</a>
<h2>Preguntas frecuentes</h2>${faq.map(([q, a]) => `<h3 style="font-size:15px;margin:14px 0 2px">${esc(q)}</h3><p style="margin:0">${esc(a)}</p>`).join('')}
<h2>Otros goleadores</h2><div class="chips">${Object.entries(GL).filter(([k]) => k !== s).map(([k, g]) => `<a href="/goleadores/${k}">${esc(g.n)}</a>`).join('')}</div>`;
  const ld = crumbs([['Goleadores', `${SITE}/goleadores/`], [G.n, `${SITE}/goleadores/${s}`]]);
  return html(page({ title, desc, canonical: `${SITE}/goleadores/${s}`, body, ld, foot: 'Actualizado todos los días.' }));
}
