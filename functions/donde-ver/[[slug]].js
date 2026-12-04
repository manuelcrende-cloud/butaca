import { loadIndex, page, html, esc, fecha, hora, ICO, SITE } from '../_lib.js';
function line(e, me) {
  const vs = me ? (e.hs === me ? e.a : e.h) : null;
  const tit = me ? `${e.hs === me ? 'vs' : 'vs'} ${esc(vs)}${e.hs === me ? ' (local)' : ' (visitante)'}` : `${esc(e.h)} vs ${esc(e.a)}`;
  const res = e.st === 'post' && e.sc ? ` <span class="r">${esc(e.h)} ${esc(e.sc[0])}-${esc(e.sc[1])} ${esc(e.a)}</span>` : '';
  return `<li><div class="d">${esc(fecha(e.t))} · ${e.st === 'in' ? '<b style="color:#d4343a">EN VIVO</b>' : esc(hora(e.t)) + ' h'} · ${esc(e.c)}</div><div>${ICO[e.s] || ''} ${tit}${res}</div>${e.tv && e.st !== 'post' ? `<div class="d">📺 ${esc(e.tv[0])}</div>` : ''}</li>`;
}
function ldEvent(e) {
  return { '@type': 'SportsEvent', name: `${e.h} vs ${e.a}`, startDate: e.t, sport: e.s === 'futbol' ? 'Soccer' : e.s, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', location: { '@type': 'VirtualLocation', url: SITE }, homeTeam: { '@type': 'SportsTeam', name: e.h }, awayTeam: { '@type': 'SportsTeam', name: e.a }, superEvent: { '@type': 'SportsEvent', name: e.c } };
}
export async function onRequest({ params }) {
  const s = Array.isArray(params.slug) ? params.slug.join('/') : (params.slug || '');
  let D; try { D = await loadIndex(); } catch (e) { return html(page({ title: 'Butaca', desc: '', canonical: SITE, body: '<p>Estamos actualizando los datos. Probá de nuevo en un minuto.</p><a class="cta" href="/">Abrir Butaca</a>' }), 30); }
  const ev = D.ev || [], now = Date.now();
  const teams = new Map(), comps = new Map();
  for (const e of ev) { teams.set(e.hs, e.h); teams.set(e.as, e.a); comps.set(e.cs, e.c); }
  if (!s) {
    const bySp = {}; for (const [k, n] of teams) { const e = ev.find(x => x.hs === k || x.as === k); (bySp[e.c] = bySp[e.c] || []).push([k, n]); }
    const body = `<h1>¿A qué hora juega tu equipo y dónde verlo?</h1><p class="sub">Elegí el equipo o el torneo. Horarios en hora argentina y canales para Argentina.</p>
<h2>Torneos</h2><div class="chips">${[...comps].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<a href="/donde-ver/${k}">${esc(n)}</a>`).join('')}</div>
${Object.entries(bySp).sort((a, b) => a[0].localeCompare(b[0])).map(([c, l]) => `<h2>${esc(c)}</h2><div class="chips">${l.sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<a href="/donde-ver/${k}">${esc(n)}</a>`).join('')}</div>`).join('')}
<a class="cta" href="/">Ver la agenda completa en Butaca</a>`;
    return html(page({ title: 'Dónde ver fútbol, rugby, NBA y más hoy | Butaca', desc: 'A qué hora juega tu equipo y por qué canal verlo en Argentina: fútbol argentino, Libertadores, Champions, Premier, NBA, rugby y más.', canonical: `${SITE}/donde-ver/`, body }));
  }
  const isTeam = teams.has(s), isComp = comps.has(s);
  if (!isTeam && !isComp) return new Response(page({ title: 'No encontramos ese equipo | Butaca', desc: '', canonical: `${SITE}/donde-ver/`, body: '<h1>No encontramos ese equipo o torneo</h1><p class="sub">Puede que no tenga partidos en los próximos días.</p><a class="cta" href="/donde-ver/">Ver todos los equipos</a>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  const name = isTeam ? teams.get(s) : comps.get(s);
  const mine = ev.filter(e => isTeam ? (e.hs === s || e.as === s) : e.cs === s);
  const up = mine.filter(e => e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3), past = mine.filter(e => e.st === 'post').slice(-3).reverse();
  const nx = up[0];
  const title = isTeam ? `¿A qué hora juega ${name} y dónde verlo? | Butaca` : `${name}: partidos, horarios y dónde verlos | Butaca`;
  const desc = nx ? `${nx.h} vs ${nx.a}: ${fecha(nx.t)} a las ${hora(nx.t)} (hora argentina)${nx.tv ? ', por ' + nx.tv[0] : ''}. Próximos partidos de ${name} y dónde verlos.` : `Próximos partidos de ${name}, horarios y dónde verlos en Argentina.`;
  const related = isTeam ? [...new Set(mine.map(e => e.cs))].map(k => `<a href="/donde-ver/${k}">${esc(comps.get(k))}</a>`).join('') : [...new Set(mine.flatMap(e => [e.hs, e.as]))].slice(0, 40).map(k => `<a href="/donde-ver/${k}">${esc(teams.get(k))}</a>`).join('');
  const body = `<h1>${isTeam ? `¿A qué hora juega ${esc(name)} y dónde verlo?` : `${esc(name)}: horarios y dónde ver los partidos`}</h1>
<p class="sub">Horarios en hora argentina · actualizado ${esc(hora(D._at))} h</p>
${nx ? `<div class="next"><div class="d">${nx.st === 'in' ? '<b style="color:#d4343a">EN VIVO AHORA</b>' : 'Próximo partido'} · ${esc(nx.c)}</div><div class="when">${esc(nx.h)} vs ${esc(nx.a)}</div><div>${esc(fecha(nx.t))} · ${esc(hora(nx.t))} h</div>${nx.tv ? `<div class="tv">📺 ${esc(nx.tv[0])}</div>` : ''}${nx.tv && nx.tv[1] && nx.tv[1] !== 'A confirmar' ? `<div class="d" style="margin-top:6px">Repetición: ${esc(nx.tv[1])}</div>` : ''}</div>` : `<p>No hay partidos de ${esc(name)} confirmados en los próximos días.</p>`}
${up.length > 1 ? `<h2>Próximos partidos</h2><ul class="m">${up.slice(1, 12).map(e => line(e, isTeam ? s : null)).join('')}</ul>` : ''}
${past.length ? `<h2>Últimos resultados</h2><ul class="m">${past.map(e => line(e, isTeam ? s : null)).join('')}</ul>` : ''}
<a class="cta" style="background:#25d366;color:#fff" href="https://whatsapp.com/channel/0029VbEDKeW9RZATMnDKZT1C">💬 Recibí la agenda diaria por WhatsApp</a>
<a class="cta" href="/">${isTeam ? `Seguí a ${esc(name)} en Butaca y recibí avisos` : 'Ver toda la agenda en Butaca'}</a>
${related ? `<h2>${isTeam ? 'Torneos' : 'Equipos'}</h2><div class="chips">${related}</div>` : ''}`;
  const ld = up.length ? { '@context': 'https://schema.org', '@graph': up.slice(0, 5).map(ldEvent) } : null;
  return html(page({ title, desc, canonical: `${SITE}/donde-ver/${s}`, body, ld }));
}
