import { loadIndex, page, html, esc, fechaZ, horaZ, diaZ, ICO, SITE, MX, AR } from '../_lib.js';
// "Partidos de hoy" (Argentina) y "Partidos de hoy en México": la búsqueda diaria más grande del rubro.
const P = {
  '': { tz: AR, pais: 'Argentina', gent: 'argentina', tvk: 'tv', url: '/partidos-de-hoy', otro: ['/partidos-de-hoy/mexico', '🇲🇽 Ver en hora de México'] },
  manana: { tz: AR, pais: 'Argentina', gent: 'argentina', tvk: 'tv', url: '/partidos-de-manana', off: 1, otro: ['/partidos-de-hoy', 'Ver los partidos de hoy'] },
  mexico: { tz: MX, pais: 'México', gent: 'de México', tvk: 'tm', url: '/partidos-de-hoy/mexico', otro: ['/partidos-de-hoy', '🇦🇷 Ver en hora argentina'] }
};
const PRI = ['Copa Libertadores', 'Copa Sudamericana', 'Torneo Clausura', 'Torneo Apertura', 'Liga Profesional', 'Champions League', 'Liga MX', 'Premier League', 'LaLiga', 'Serie A', 'Copa Argentina', 'Europa League', 'Bundesliga', 'Ligue 1', 'Primera Nacional', 'NBA', 'NFL'];
const rank = c => { const i = PRI.indexOf(c); return i < 0 ? 99 : i; };
export async function onRequest({ params }) {
  const k = (Array.isArray(params.pais) ? params.pais.join('/') : (params.pais || '')).replace(/\/$/, '');
  const C = P[k]; if (!C) return new Response('', { status: 404 });
  let D; try { D = await loadIndex(); } catch (e) { return html(page({ title: 'Butaca', desc: '', canonical: SITE + C.url, body: '<p>Estamos actualizando los datos. Probá de nuevo en un minuto.</p><a class="cta" href="/">Abrir Butaca</a>' }), 30); }
  const now0 = Date.now(), now = now0 + (C.off || 0) * 864e5, hoy = diaZ(now, C.tz), man = diaZ(now + 864e5, C.tz);
  const ev = (D.ev || []).filter(e => !e.ad);
  const del = d => ev.filter(e => diaZ(e.t, C.tz) === d);
  const grp = list => { const m = new Map(); for (const e of list.sort((x, y) => x.t.localeCompare(y.t))) { if (!m.has(e.c)) m.set(e.c, []); m.get(e.c).push(e); } return [...m].sort((x, y) => rank(x[0]) - rank(y[0]) || x[1][0].t.localeCompare(y[1][0].t)); };
  const li = e => { const tv = e[C.tvk]; return `<li><div class="d">${e.st === 'in' ? '<b style="color:#d4343a">EN VIVO</b>' : esc(horaZ(e.t, C.tz)) + ' h'}${tv && e.st !== 'post' ? ' · 📺 ' + esc(tv[0]) : ''}</div><div>${ICO[e.s] || ''} <a class="lk" href="/donde-ver/${e.hs}-vs-${e.as}">${esc(e.h)} vs ${esc(e.a)}</a>${e.st === 'post' && e.sc ? ` <span class="r">${esc(e.sc[0])}-${esc(e.sc[1])}</span>` : ''}</div></li>`; };
  const sec = (list, h) => grp(list).map(([c, l]) => `<h2>${esc(c)}</h2><ul class="m">${l.map(li).join('')}</ul>`).join('') || `<p>${h}</p>`;
  const H = del(hoy), M = del(man);
  const W = C.off ? 'mañana' : 'hoy';
  const top = grp(H.filter(e => e.st !== 'post')).slice(0, 3).map(x => x[1][0]);
  const f = fechaZ(now, C.tz);
  const title = `Partidos de ${W} ${f}: horarios y dónde verlos${k === 'mexico' ? ' en México' : ''} | Butaca`;
  const desc = `${H.length} partidos ${W}, ${f}${top.length ? ': ' + top.map(e => `${e.h} vs ${e.a} ${horaZ(e.t, C.tz)}`).join(', ') : ''}. Horarios en hora ${C.gent} y en qué canal o plataforma ver cada uno.`;
  const body = `<h1>Partidos de ${W}: horarios y dónde verlos${k === 'mexico' ? ' en México' : ''}</h1>
<p class="sub">${esc(f.charAt(0).toUpperCase() + f.slice(1))} · hora ${esc(C.gent)} · ${H.length} partidos · <a href="${C.otro[0]}">${C.otro[1]}</a></p>
${sec(H, `${C.off ? 'Mañana' : 'Hoy'} no hay partidos de las ligas que seguimos.`)}
<a class="cta" href="/">Abrí Butaca: todos los deportes, avisos y tus equipos</a>
${M.length && !C.off ? `<h2 style="margin-top:30px">Mañana · <a href="/partidos-de-manana">ver todos</a></h2>${grp(M).slice(0, 4).map(([c, l]) => `<h2 style="font-size:16px">${esc(c)}</h2><ul class="m">${l.slice(0, 6).map(li).join('')}</ul>`).join('')}` : ''}`;
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListElement: H.slice(0, 30).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/donde-ver/${e.hs}-vs-${e.as}`, name: `${e.h} vs ${e.a}` })) };
  return html(page({ title, desc, canonical: SITE + C.url, body, ld, foot: `Horarios en hora ${C.gent}. Los canales pueden cambiar.` }), 300);
}
