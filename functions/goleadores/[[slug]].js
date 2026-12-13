import { loadIndex, page, html, esc, hora, SITE } from '../_lib.js';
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
  const nm = `${G.n}${G.s ? (/^Torneo/.test(G.s) ? ': ' : ' ') + G.s : ''}`;
  // Argentinos con página propia: link a "a qué hora juega" (lo más útil para el que busca)
  const who = r => ath[r[1]] && ath[r[1]].club === r[2] ? `<a class="lk" href="/donde-ver/${r[1]}"><b>${esc(r[0])}</b> 🇦🇷</a>` : `<b>${esc(r[0])}</b>`;
  const team = r => kt[r[3]] ? `<a class="lk" href="/donde-ver/${r[3]}">${esc(r[2])}</a>` : esc(r[2]);
  let pos = 0, prev = null;
  const rows = G.r.map((r, i) => { if (r[4] !== prev) { pos = i + 1; prev = r[4]; } return `<tr style="border-top:1px solid #eef0f3"><td style="padding:9px 8px;color:#5b6270;width:24px;text-align:center">${pos}</td><td style="padding:9px 4px">${who(r)}<div class="d">${team(r)}</div></td><td style="text-align:center;color:#5b6270">${r[5] != null ? r[5] : ''}</td><td style="text-align:center;padding-right:12px;font-size:18px"><b>${r[4]}</b></td></tr>`; }).join('');
  const top = G.r.slice(0, 3);
  const la = /^(Liga|Copa|Premier|Champions|Serie|Bundesliga|Ligue|Primeira)/.test(G.n) ? 'la ' : G.n === 'Brasileirão' ? 'el ' : '';
  const title = /^Torneo/.test(G.s) ? `Goleadores del ${G.s} de la ${G.n}: tabla actualizada | Butaca` : `Goleadores de ${la}${nm}: tabla actualizada | Butaca`.replace('de el ', 'del ');
  const desc = `Tabla de goleadores ${/^Torneo/.test(G.s) ? `del ${G.s} de la ${G.n}` : `de ${nm}`}: ${top.map(r => `${r[0]}, ${r[2]}, ${r[4]} ${r[4] === 1 ? 'gol' : 'goles'}`).join('; ')}. Actualizada todos los días.`;
  const body = `<h1>Goleadores: ${esc(nm)}</h1><p class="sub">Actualizada ${esc(hora(D._at))} h (hora argentina) · PJ partidos jugados</p>
<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden"><table style="width:100%;border-collapse:collapse;font-size:15px"><thead><tr style="color:#5b6270;font-size:12px"><th></th><th style="text-align:left;padding:8px 4px">Jugador</th><th>PJ</th><th style="padding-right:12px">Goles</th></tr></thead><tbody>${rows}</tbody></table></div>
<a class="cta" href="${(D.tb || {})[s] ? '/tabla/' + s : '/tabla/'}">Ver la tabla de posiciones</a>
<h2>Otros goleadores</h2><div class="chips">${Object.entries(GL).filter(([k]) => k !== s).map(([k, g]) => `<a href="/goleadores/${k}">${esc(g.n)}</a>`).join('')}</div>`;
  return html(page({ title, desc, canonical: `${SITE}/goleadores/${s}`, body, foot: 'Datos de ESPN, actualizados todos los días.' }));
}
