import DAKAR from '../../data/dakar.json';
import { loadIndex, page, html, esc, fecha, hora, fechaZ, horaZ, ICO, SITE, MX, AR, WL, TOPA, vueOf } from '../_lib.js';
const mk = e => `${e.hs}-vs-${e.as}`;
function line(e, me) {
  const vs = me ? (e.hs === me ? e.a : e.h) : null;
  const tit = `<a class="lk" href="/donde-ver/${mk(e)}">${me ? `vs ${esc(vs)}${e.hs === me ? ' (local)' : ' (visitante)'}` : `${esc(e.h)} vs ${esc(e.a)}`}</a>`;
  const res = e.st === 'post' && e.sc ? ` <span class="r">${esc(e.h)} ${esc(e.sc[0])}-${esc(e.sc[1])} ${esc(e.a)}</span>${e.pen ? ` (${esc(e.pen[0])}-${esc(e.pen[1])} en penales)` : ''}` : '';
  const tv = tvOf(e);
  return `<li><div class="d">${esc(ff(e.t))} · ${e.st === 'in' ? '<b style="color:#d4343a">EN VIVO</b>' : esc(hh(e.t)) + ' h'} · ${esc(e.c)}</div><div>${ICO[e.s] || ''} ${tit}${res}</div>${tv && e.st !== 'post' ? `<div class="d">📺 ${esc(tv[0])}</div>` : ''}</li>`;
}
// Datos estructurados SportsEvent: solo si la fuente trae el estadio (sin estadio no se inventa: no se publica el markup)
function ldEvent(e, url) {
  if (!e.v) return null;
  return { '@type': 'SportsEvent', name: `${e.h} vs ${e.a}`, startDate: e.t, endDate: new Date(Date.parse(e.t) + 2 * 3600e3).toISOString(), sport: e.s === 'futbol' ? 'Soccer' : e.s === 'basquet' ? 'Basketball' : e.s === 'rugby' ? 'Rugby' : e.s === 'nfl' ? 'American football' : e.s,
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.v, address: e.vc || e.v },
    homeTeam: { '@type': 'SportsTeam', name: e.h }, awayTeam: { '@type': 'SportsTeam', name: e.a },
    performer: [{ '@type': 'SportsTeam', name: e.h }, { '@type': 'SportsTeam', name: e.a }],
    organizer: { '@type': 'SportsOrganization', name: e.c, url: `${SITE}/donde-ver/${e.cs}` },
    description: `${e.h} vs ${e.a} por ${e.c}, en ${e.v}${e.tv ? '. En Argentina se ve por ' + e.tv[0] : ''}${e.tm ? '; en México, por ' + e.tm[0] : ''}.`,
    image: [`${SITE}/icon-512.png`], url: url || `${SITE}/donde-ver/${e.hs}-vs-${e.as}` };
}
const ldGraph = list => { const g = list.map(x => ldEvent(x)).filter(Boolean); return g.length ? { '@context': 'https://schema.org', '@graph': g } : null; };
// País de quien entra (Cloudflare): Argentina ve solo su hora y canal, México solo los suyos; el resto (y Google) ve los dos
let CC = '';
const boxTZ = (t, tv, tm, tl) => {
  if (LTc()) return `<div class="mt" style="margin-top:10px"><div><div class="d">${esc(LTc()[0])}</div><b>${esc(hh(t))} h</b>${tl ? `<div class="tv">📺 ${esc(tl[0])}</div>` : '<div class="d">Canal a confirmar</div>'}</div></div>`;
  const ar = `<div><div class="d">Argentina</div><b>${esc(hora(t))} h</b>${tv ? `<div class="tv">📺 ${esc(tv[0])}</div>` : '<div class="d">Canal a confirmar</div>'}</div>`;
  const mx = `<div><div class="d">México</div><b>${esc(horaZ(t, MX))} h</b>${tm ? `<div class="tv">📺 ${esc(tm[0])}</div>` : '<div class="d">Canal a confirmar</div>'}</div>`;
  return `<div class="mt" style="margin-top:10px">${CC === 'AR' ? ar : CC === 'MX' ? mx : ar + mx}</div>`;
};
// Cómo se los busca en México y Latam ("a qué hora juegan los Vaqueros de Dallas"): solo en descripción y texto, el título queda en inglés
const NFL_ES = { 'dallas-cowboys': 'Vaqueros de Dallas', 'pittsburgh-steelers': 'Acereros de Pittsburgh', 'green-bay-packers': 'Empacadores de Green Bay', 'kansas-city-chiefs': 'Jefes de Kansas City', 'philadelphia-eagles': 'Águilas de Filadelfia', 'new-england-patriots': 'Patriotas de Nueva Inglaterra', 'miami-dolphins': 'Delfines de Miami', 'baltimore-ravens': 'Cuervos de Baltimore', 'chicago-bears': 'Osos de Chicago', 'detroit-lions': 'Leones de Detroit', 'minnesota-vikings': 'Vikingos de Minnesota', 'new-york-giants': 'Gigantes de Nueva York', 'new-orleans-saints': 'Santos de Nueva Orleans', 'atlanta-falcons': 'Halcones de Atlanta', 'seattle-seahawks': 'Halcones Marinos de Seattle', 'carolina-panthers': 'Panteras de Carolina', 'tampa-bay-buccaneers': 'Bucaneros de Tampa Bay', 'arizona-cardinals': 'Cardenales de Arizona', 'los-angeles-rams': 'Carneros de Los Ángeles', 'los-angeles-chargers': 'Cargadores de Los Ángeles', 'houston-texans': 'Texanos de Houston', 'indianapolis-colts': 'Potros de Indianápolis', 'jacksonville-jaguars': 'Jaguares de Jacksonville', 'tennessee-titans': 'Titanes de Tennessee', 'cincinnati-bengals': 'Bengalíes de Cincinnati', 'cleveland-browns': 'Cafés de Cleveland', 'washington-commanders': 'Comandantes de Washington' };
// Cómo escribe la gente el nombre en Google ("a q hora juega boca", "el city"): va en el título; el nombre completo queda en el h1 y el texto
const SHORT = { 'boca-juniors': 'Boca', 'river-plate': 'River', 'racing-club': 'Racing', 'velez-sarsfield': 'Vélez', 'estudiantes-de-la-plata': 'Estudiantes', 'newells-old-boys': "Newell's", 'manchester-city': 'el City', 'manchester-united': 'el United', 'paris-saint-germain': 'el PSG', 'atletico-de-madrid': 'el Atlético de Madrid', 'bayern-munich': 'el Bayern', 'internazionale': 'el Inter', 'ac-milan': 'el Milan', 'tottenham-hotspur': 'el Tottenham' };
const sh = (s, n) => SHORT[s] || n;
// Primera división argentina: mientras dure el receso, cuándo vuelve (calendario 2027 de la Liga Profesional, confirmado por 442, El Once y otros el 10-11/12/2026)
const ARGC = new Set(['torneo-clausura', 'torneo-apertura', 'liga-profesional', 'copa-argentina', 'trofeo-de-campeones']);
const APERTURA = Date.parse('2027-01-24T03:00:00Z'), SORTEO = Date.parse('2026-12-22T03:00:00Z');
let KN = {};
const lastRes = s => { const l = (KN.l || {})[s]; if (!l) return ''; return `<h2>Último partido</h2><ul class="m"><li><div class="d">${esc(ff(l[0]))} · ${esc(l[5])}</div><div>${esc(l[1])} <span class="r">${esc(l[3])}-${esc(l[4])}</span> ${esc(l[2])}${l[6] ? ` (${esc(l[6][0])}-${esc(l[6][1])} en penales)` : ''}</div></li></ul>`; };
// Fixture del Apertura (cuando ESPN lo carga tras el sorteo): fin de semana y rival, sin hora hasta que la Liga la confirme
let FX = {};
const finde = t => { const d = new Date(new Date(t).toLocaleString('en-US', { timeZone: AR })); d.setDate(d.getDate() + (7 - d.getDay()) % 7); return `${d.getDate()}/${d.getMonth() + 1}`; };
const fixture = s => { const l = FX[s]; if (!l || !l.length) return ''; return `<h2>Fixture del Torneo Apertura 2027</h2><ul class="m">${l.map(x => `<li><div class="d">Fin de semana del domingo ${esc(finde(x[0]))}</div><div>⚽ vs <a class="lk" href="/donde-ver/${x[2]}">${esc(x[1])}</a> ${x[3] ? '(local)' : '(visitante)'}</div></li>`).join('')}</ul><p class="d">El día y la hora de cada partido los confirma la Liga Profesional unas semanas antes.</p>`; };
// Sorteo 2027: rival de Copa Argentina de cada equipo y páginas con el fixture y los cruces completos
let A27 = null;
const copa27 = s => { const c = A27 && A27.ca.find(x => x[2] === s || x[3] === s); if (!c) return ''; const l = c[2] === s; return `<h2>Copa Argentina 2027</h2><p>32avos de final: vs ${lk27(l ? c[1] : c[0], l ? c[3] : c[2])}. Fecha, hora y sede a confirmar. <a href="/donde-ver/copa-argentina">Ver todos los cruces</a></p>`; };
const lk27 = (n, k) => (KN.t || {})[k] ? `<a class="lk" href="/donde-ver/${k}">${esc(n)}</a>` : esc(n);
function page27(s, now) {
  const ap = s === 'torneo-apertura', li = m => `<li><div>⚽ ${lk27(m[0], m[2])} vs ${lk27(m[1], m[3])}</div></li>`;
  const rs = A27.ap.map(([d, ms], i) => [d, i + 1, ms]).filter(x => Date.parse(x[0] + 'T15:00Z') > now - 2 * 864e5);
  const cta = '<a class="cta" href="/">Seguí a tu equipo en Butaca y recibí avisos</a>';
  const body = ap ? `<h1>Fixture del Torneo Apertura 2027: todos los partidos, fecha por fecha</h1><p class="sub">Arranca el fin de semana del domingo 24 de enero. El día, la hora y el canal de cada partido aparecen acá apenas se confirmen.</p>${rs.map(([d, n, ms]) => `<h2>Fecha ${n} · fin de semana del domingo ${esc(finde(d + 'T15:00Z'))}</h2><ul class="m">${ms.map(li).join('')}</ul>`).join('')}${cta}<h2>Más</h2><div class="chips"><a href="/donde-ver/copa-argentina">Copa Argentina 2027</a><a href="/como-ver/liga-profesional">Cómo ver el fútbol argentino</a></div>`
    : `<h1>Copa Argentina 2027: todos los cruces de 32avos de final</h1><p class="sub">Son 32 cruces a partido único. La abre Boca Juniors con Atenas de Río Cuarto, previsto para el miércoles 20 de enero; falta la confirmación oficial. Fechas, horarios y sedes, a confirmar.</p><ul class="m">${A27.ca.map(li).join('')}</ul>${cta}<h2>Más</h2><div class="chips"><a href="/donde-ver/torneo-apertura">Fixture del Apertura 2027</a></div>`;
  return html(page({ title: ap ? 'Fixture del Torneo Apertura 2027 completo, fecha por fecha | Butaca' : 'Copa Argentina 2027: todos los cruces de 32avos de final | Butaca', desc: ap ? 'Todos los partidos del Torneo Apertura 2027 de la Liga Profesional, fecha por fecha: clásicos, localías y cuándo arranca.' : 'Los 32 cruces de 32avos de final de la Copa Argentina 2027, con los rivales de Boca, River, Racing, Independiente y San Lorenzo.', canonical: `${SITE}/donde-ver/${s}`, body }));
}
const vuelve = (cs, now, s) => vuelve0(cs, now, s) + copa27(s);
const vueEq = (cs, now) => { const v = vueOf(cs, now); return v && v.eq ? `<h2>Cuándo vuelve</h2><p>${esc(v.x)}</p>` : ''; };
const vuelve0 = (cs, now, s) => vueEq(cs, now) || (FX[s] && FX[s].length ? fixture(s) : ARGC.has(cs) && now < APERTURA ? `<h2>Cuándo vuelve</h2><p>El Torneo Apertura 2027 arranca el fin de semana del domingo 24 de enero${now < SORTEO ? ' y el fixture se sortea el martes 22 de diciembre' : ''}. Apenas se confirmen el día y la hora de cada partido, aparecen acá con el canal.</p>` : '');
// Uruguay, Colombia, Chile y Perú: hora local y canal solo si está validado (si no, "Canal a confirmar")
const LT = { UY: ['Uruguay', 'America/Montevideo'], CO: ['Colombia', 'America/Bogota'], CL: ['Chile', 'America/Santiago'], PE: ['Perú', 'America/Lima'] };
const LTc = () => LT[CC];
const hh = t => LTc() ? horaZ(t, LTc()[1]) : hora(t);
const ff = t => LTc() ? fechaZ(t, LTc()[1]) : fecha(t);
const tvOf = e => LTc() ? e.tl : e.tv;
const zona = () => LTc() ? 'hora de ' + LTc()[0] : 'hora argentina';
const aka = s => NFL_ES[s] ? `<p class="sub">También conocidos como ${esc(NFL_ES[s])}.</p>` : '';
const akaD = s => NFL_ES[s] ? ` (${NFL_ES[s]})` : '';
export async function onRequest(ctx) {
  const r = await handle(ctx);
  if (!LTc() || !(r.headers.get('content-type') || '').includes('text/html')) return r;
  const t = (await r.text()).replace('Horarios en hora argentina. Canales para Argentina; pueden cambiar.', `Horarios en hora de ${LTc()[0]}. Los canales pueden cambiar.`).replace('Horarios de Argentina y México. Los canales pueden cambiar.', `Horarios en hora de ${LTc()[0]}. Los canales pueden cambiar.`);
  return new Response(t, { status: r.status, headers: r.headers });
}
async function handle({ params, request }) {
  CC = (request && request.cf && request.cf.country) || '';
  const s = Array.isArray(params.slug) ? params.slug.join('/') : (params.slug || '');
  let D; try { D = await loadIndex(); } catch (e) { return html(page({ title: 'Butaca', desc: '', canonical: SITE, body: '<p>Estamos actualizando los datos. Probá de nuevo en un minuto.</p><a class="cta" href="/">Abrir Butaca</a>' }), 30); }
  const ev = D.ev || [], now = Date.now(); KN = D.kn || {}; FX = D.fx || {}; A27 = D.ar27 || null;
  if (s === 'dakar') return new Response('', { status: 301, headers: { location: `${SITE}/donde-ver/rally-dakar` } });
  if (s === 'rally-dakar') return dakarPage(D, now);
  if (s === 'seleccion-argentina') return selPage(D, ev, now);
  const teams = new Map(), comps = new Map();
  for (const e of ev) { teams.set(e.hs, e.h); teams.set(e.as, e.a); comps.set(e.cs, e.c); }
  if (A27 && !comps.has(s) && (s === 'torneo-apertura' && now < Date.parse('2027-05-11') || s === 'copa-argentina' && A27.ca.length)) return page27(s, now);
  if (!s) {
    const bySp = {}; for (const [k, n] of teams) { const e = ev.find(x => x.hs === k || x.as === k); (bySp[e.c] = bySp[e.c] || []).push([k, n]); }
    const body = `<h1>¿A qué hora juega tu equipo o tu deportista y dónde verlo?</h1><p class="sub">Elegí el equipo o el torneo. Horarios en hora argentina y canales para Argentina.</p>
<h2>Selección</h2><div class="chips"><a href="/donde-ver/seleccion-argentina">Selección Argentina</a></div>
<h2>Torneos</h2><div class="chips"><a href="/donde-ver/rally-dakar">Rally Dakar 2027</a>${[...comps].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<a href="/donde-ver/${k}">${esc(n)}</a>`).join('')}</div>
${athHub(D.ath || {})}
${Object.entries(bySp).sort((a, b) => a[0].localeCompare(b[0])).map(([c, l]) => `<h2>${esc(c)}</h2><div class="chips">${l.sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<a href="/donde-ver/${k}">${esc(n)}</a>`).join('')}</div>`).join('')}
<a class="cta" href="/">Ver la agenda completa en Butaca</a>`;
    return html(page({ title: 'Dónde ver fútbol, rugby, NBA y más hoy | Butaca', desc: 'A qué hora juega tu equipo y por qué canal verlo en Argentina: fútbol argentino, Libertadores, Champions, Premier, NBA, rugby y más.', canonical: `${SITE}/donde-ver/`, body }));
  }
  const vm = s.match(/^(.+?)-vs-(.+)$/);
  if (vm && !teams.has(s) && !comps.has(s)) return matchPage(s, vm[1], vm[2], D, ev, teams, comps, now);
  const isTeam = teams.has(s), isComp = comps.has(s);
  if (!isTeam && !isComp && D.ath && D.ath[s]) return athPage(s, D.ath[s], D, ev, teams, now);
  const kn = D.kn || {};
  if (!isTeam && !isComp && !(kn.t && kn.t[s]) && kn.c && kn.c[s] && (WL.has(s))) return recPage(s, kn.c[s], D, now);
  if (!isTeam && !isComp && (kn.t && kn.t[s] || kn.c && kn.c[s] || kn.a && kn.a[s])) {
    const nm = kn.t && kn.t[s] ? kn.t[s][0] : kn.c && kn.c[s] ? kn.c[s] : kn.a[s], cs = kn.t && kn.t[s] ? kn.t[s][1] : null;
    const arg = ARGC.has(cs) && now < APERTURA;
    const body = `<h1>${arg ? `¿Cuándo vuelve a jugar ${esc(nm)}?` : `¿Cuándo juega ${esc(nm)} y dónde verlo?`}</h1>${aka(s)}<p class="sub">${esc(nm)} no tiene partidos en los próximos días. Apenas se confirme el próximo, lo vas a ver acá con el horario en ${zona()} y el canal.</p>${lastRes(s)}${vuelve(cs, now, s)}${ARGC.has(cs) ? '<h2>Qué contratar</h2><div class="chips"><a href="/como-ver/liga-profesional">Cómo ver el fútbol argentino</a><a href="/tabla/liga-profesional">Tabla de posiciones</a><a href="/goleadores/liga-profesional">Goleadores</a></div>' : ''}${cs && comps.has(cs) ? `<h2>Seguí el torneo</h2><div class="chips"><a href="/donde-ver/${cs}">${esc(comps.get(cs))}</a></div>` : ''}<a class="cta" href="/">Ver la agenda completa en Butaca</a>`;
    const MB = [['partidos-de-hoy','Partidos de hoy'],['boca-juniors','Boca Juniors'],['river-plate','River Plate'],['franco-colapinto','Franco Colapinto'],['lionel-messi','Lionel Messi'],['real-madrid','Real Madrid'],['barcelona','Barcelona'],['nba','NBA'],['nfl','NFL']].filter(x => x[0] !== s);
    const body2 = body.replace('<a class="cta"', `<h2>Mientras tanto</h2><div class="chips">${MB.map(([k, n]) => `<a href="/${k === 'partidos-de-hoy' ? k : 'donde-ver/' + k}">${esc(n)}</a>`).join('')}</div><a class="cta"`);
    const l = (KN.l || {})[s], lTxt = l ? ` Último partido: ${l[1]} ${l[3]}-${l[4]} ${l[2]}${l[6] ? ` (${l[6][0]}-${l[6][1]} en penales)` : ''}.` : '';
    const title = FX[s] && FX[s].length ? `Fixture de ${sh(s, nm)} en el Apertura 2027: rivales, fechas y dónde verlo | Butaca` : arg ? `¿Cuándo vuelve a jugar ${sh(s, nm)}? Apertura 2027, hora y dónde verlo | Butaca` : `¿Cuándo juega ${sh(s, nm)} y dónde verlo? | Butaca`;
    const desc = arg ? `${nm} vuelve en el Torneo Apertura 2027, que arranca el fin de semana del 24 de enero.${lTxt} Horario y canal apenas se confirmen.` : `Próximo partido de ${nm}${akaD(s)}: horario en ${zona()} y dónde verlo.${lTxt}`;
    const ix = cs ? WL.has(cs) : WL.has(s) || TOPA.has(s);
    return html(page({ title, desc, canonical: `${SITE}/donde-ver/${s}`, body: body2, robots: ix ? '' : 'noindex,follow' }));
  }
  if (!isTeam && !isComp) return new Response(page({ title: 'No encontramos ese equipo | Butaca', desc: '', canonical: `${SITE}/donde-ver/`, body: '<h1>No encontramos ese equipo o torneo</h1><p class="sub">Puede que no tenga partidos en los próximos días.</p><a class="cta" href="/donde-ver/">Ver todos los equipos</a>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  const name = isTeam ? teams.get(s) : comps.get(s);
  const mine = ev.filter(e => isTeam ? (e.hs === s || e.as === s) : e.cs === s);
  const up = mine.filter(e => e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3), past = mine.filter(e => e.st === 'post').slice(-3).reverse();
  const nx = up[0];
  // Título que responde la búsqueda tal cual la escribe la gente: "¿A qué hora juega Boca hoy? vs Racing: hora y dónde verlo"
  const rival = nx ? (nx.hs === s ? nx.a : nx.h) : '';
  const cuandoNx = nx && nx.st !== 'in' ? cuandoTxt(nx.t, now) : (nx ? 'hoy' : '');
  const h1Team = !nx && ARGC.has(mine[0] && mine[0].cs) && now < APERTURA ? `¿Cuándo vuelve a jugar ${name}?` : nx ? `¿A qué hora juega ${name} ${cuandoNx}? vs ${rival}: hora y dónde verlo` : `¿A qué hora juega ${name} y dónde verlo?`;
  const dk = t => new Date(t).toLocaleDateString('en-CA', { timeZone: AR });
  const hoyK = dk(now), hoyC = !isTeam ? up.filter(e => dk(e.t) === hoyK) : [];
  const fc = new Date(now).toLocaleDateString('es-AR', { timeZone: AR, day: 'numeric', month: 'numeric' });
  const tv1 = x => x ? x[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';
  const titleTeam = nx && nx.st !== 'in' ? `A qué hora juega ${sh(s, name)} el ${diaTxt(nx.t)} vs ${rival} y dónde verlo (${hora(nx.t)}${nx.tv ? ' · ' + tv1(nx.tv) : ''}) | Butaca` : `${h1Team} | Butaca`;
  const tcs = mine[0] && mine[0].cs, recA = isTeam && !nx && ARGC.has(tcs) && now < APERTURA;
  const title = recA && FX[s] && FX[s].length ? `Fixture de ${sh(s, name)} en el Apertura 2027: rivales, fechas y dónde verlo | Butaca` : recA ? `¿Cuándo vuelve a jugar ${sh(s, name)}? Apertura 2027, hora y dónde verlo | Butaca` : isTeam ? titleTeam : hoyC.length ? `${name} hoy (${fc}): partidos, horarios y dónde verlos en vivo | Butaca` : `${name}: próximos partidos, horarios y dónde verlos | Butaca`;
  const descC = !isTeam && hoyC.length ? `Hoy hay ${hoyC.length} ${hoyC.length === 1 ? 'partido' : 'partidos'} de ${name}: ${hoyC.slice(0, 3).map(e => `${e.h} vs ${e.a} ${hora(e.t)} h`).join(', ')} (hora argentina). Dónde verlos en vivo en Argentina y México.` : '';
  const lp = past[0], lpTxt = lp && lp.sc ? ` Último partido: ${lp.h} ${lp.sc[0]}-${lp.sc[1]} ${lp.a}${lp.pen ? ` (${lp.pen[0]}-${lp.pen[1]} en penales)` : ''}.` : '';
  const desc = recA ? `${name} vuelve en el Torneo Apertura 2027, que arranca el fin de semana del 24 de enero.${lpTxt} Horario y canal apenas se confirmen.` : descC ? descC : nx ? `${nx.h} vs ${nx.a} ${cuandoNx}: ${hora(nx.t)} h en Argentina${nx.tv ? ' (' + tv1(nx.tv) + ')' : ''} y ${horaZ(nx.t, MX)} h en México${nx.tm ? ' (' + tv1(nx.tm) + ')' : ''}. Próximos partidos de ${name}${akaD(s)} y dónde verlos.` : `Próximos partidos de ${name}${akaD(s)}, horarios y dónde verlos en Argentina y México.`;
  // Respuesta directa arriba de todo (lo que la gente busca, en una línea)
  const tvc = x => x && x[0] ? x[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';
  const ansComp = !isTeam && nx ? `<p class="sub" style="font-size:17px;color:#1b1e26">${hoyC.length ? `<b>Hoy hay ${hoyC.length} ${hoyC.length === 1 ? 'partido' : 'partidos'} de ${esc(name)}.</b> ${hoyC[0].st === 'in' ? 'En juego' : 'El primero'}: ${esc(hoyC[0].h)} vs ${esc(hoyC[0].a)}${hoyC[0].st === 'in' ? '' : ' a las ' + esc(hora(hoyC[0].t)) + ' h (hora argentina)'}${hoyC[0].tv ? ', por ' + esc(tvc(hoyC[0].tv)) : ''}.` : `<b>Próximo partido de ${esc(name)}:</b> ${esc(nx.h)} vs ${esc(nx.a)}, ${esc(cuandoTxt(nx.t, now))} a las ${esc(hora(nx.t))} h (hora argentina)${nx.tv ? ', por ' + esc(tvc(nx.tv)) : ''}.`}</p>` : '';
  const ans = LTc() && nx ? `<p class="sub" style="font-size:17px;color:#1b1e26"><b>${esc(isTeam ? name : nx.h + ' vs ' + nx.a)} ${nx.st === 'in' ? 'está jugando ahora' : 'juega ' + esc(cuandoNx || cuandoTxt(nx.t, now)) + ' a las ' + esc(hh(nx.t)) + ' h'}</b> (${zona()})${isTeam ? ' contra ' + esc(rival) : ''}${nx.tl ? ', por ' + esc(nx.tl[0]) : ''}.</p>` : !isTeam ? ansComp : isTeam && nx ? `<p class="sub" style="font-size:17px;color:#1b1e26"><b>${esc(name)} ${nx.st === 'in' ? 'está jugando ahora' : 'juega ' + esc(cuandoNx) + ' a las ' + esc(hora(nx.t)) + ' h'}</b> (hora argentina) contra ${esc(rival)}${nx.tv ? ', por ' + esc(tv1(nx.tv)) : ''}. En México: ${esc(horaZ(nx.t, MX))} h${nx.tm ? ' por ' + esc(tv1(nx.tm)) : ''}.</p>` : '';
  const related = isTeam ? [...new Set(mine.map(e => e.cs))].map(k => `<a href="/donde-ver/${k}">${esc(comps.get(k))}</a>`).join('') : [...new Set(mine.flatMap(e => [e.hs, e.as]))].slice(0, 40).map(k => `<a href="/donde-ver/${k}">${esc(teams.get(k))}</a>`).join('');
  const body = `<h1>${isTeam ? esc(h1Team) : hoyC.length ? `${esc(name)} hoy: partidos, horarios y dónde verlos` : `${esc(name)}: horarios y dónde ver los partidos`}</h1>
${ans}${isTeam ? aka(s) : ''}<p class="sub">Horarios en ${zona()} · actualizado ${esc(hh(D._at))} h</p>
${nx ? `<div class="next"><div class="d">${nx.st === 'in' ? '<b style="color:#d4343a">EN VIVO AHORA</b>' : 'Próximo partido'} · ${esc(nx.c)}</div><div class="when"><a class="lk" href="/donde-ver/${mk(nx)}">${esc(nx.h)} vs ${esc(nx.a)}</a></div><div>${esc(ff(nx.t))}</div>${boxTZ(nx.t, nx.tv, nx.tm, nx.tl)}</div>` : `<p>No hay partidos de ${esc(name)} confirmados en los próximos días.</p>${isTeam && !past.length ? lastRes(s) : ''}${isTeam ? vuelve(mine[0] && mine[0].cs, now, s) : ''}`}
${isTeam ? (up.length > 1 ? `<h2>Próximos partidos</h2><ul class="m">${up.slice(1, 12).map(e => line(e, s)).join('')}</ul>` : '') : (() => { const g = new Map(); for (const e of up.slice(1, 41)) { const k = dk(e.t); (g.get(k) || g.set(k, []).get(k)).push(e); } return [...g].map(([k, l]) => { const c = cuandoTxt(l[0].t, now); return `<h2>${esc(c.charAt(0).toUpperCase() + c.slice(1))}</h2><ul class="m">${l.map(e => line(e, null)).join('')}</ul>`; }).join(''); })()}
${past.length ? `<h2>Últimos resultados</h2><ul class="m">${past.map(e => line(e, isTeam ? s : null)).join('')}</ul>` : ''}
<a class="cta" href="/">${isTeam ? `Seguí a ${esc(name)} en Butaca y recibí avisos` : 'Ver toda la agenda en Butaca'}</a>
${related ? `<h2>${isTeam ? 'Torneos' : 'Equipos'}</h2><div class="chips">${related}</div>` : ''}
${(() => { const tb = D.tb || {}, ks = [...new Set(isTeam ? mine.map(e => ARGC.has(e.cs) ? 'liga-profesional' : e.cs) : [ARGC.has(s) ? 'liga-profesional' : s])].filter(k => tb[k]); return ks.length ? `<h2>Tabla de posiciones</h2><div class="chips">${ks.map(k => `<a href="/tabla/${k}">${esc(tb[k].n)}</a>`).join('')}</div>` : ''; })()}
${(() => { const GK = { 'premier-league': 1, 'champions-league': 1, 'copa-libertadores': 1, 'copa-sudamericana': 1, 'europa-league': 1, 'serie-a': 1, 'bundesliga': 1, nba: 1, nfl: 1, 'primera-nacional': 1 }; const ks = [...new Set((isTeam ? mine.map(e => e.cs) : [s]).map(k => ARGC.has(k) ? 'liga-profesional' : k))].filter(k => GK[k] || k === 'liga-profesional'); return ks.length ? `<h2>Qué contratar</h2><div class="chips">${ks.map(k => `<a href="/como-ver/${k}">Cómo ver ${esc(k === 'liga-profesional' ? 'el fútbol argentino' : (comps.get(k) || k))}</a>`).join('')}</div>` : ''; })()}
${faqBox(isTeam, name, nx, lp)}
<h2>Agenda</h2><div class="chips"><a href="/partidos-de-hoy">Partidos de hoy</a><a href="/partidos-de-manana">Partidos de mañana</a><a href="/tabla/">Tablas de posiciones</a><a href="/goleadores/">Goleadores</a></div>`;
  const ld = ldGraph(up.slice(0, 5));
  const ixH = isComp ? WL.has(s) : mine.some(e => WL.has(e.cs)) || !!(D.kn && D.kn.t && D.kn.t[s] && WL.has(D.kn.t[s][1]));
  return html(page({ title, desc, canonical: `${SITE}/donde-ver/${s}`, body, ld, robots: ixH ? '' : 'noindex,follow' }));
}

// Preguntas y respuestas con datos reales del partido (hora y canal de Argentina; si no hay dato, no se escribe esa respuesta)
function faqBox(isTeam, name, nx, lp) {
  const q = [], c = x => x && x[0] ? x[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';
  if (nx && nx.st !== 'in') {
    q.push([isTeam ? `¿A qué hora juega ${name}?` : `¿Cuál es el próximo partido de ${name}?`, `${nx.h} vs ${nx.a}, por ${nx.c}: ${fecha(nx.t)} a las ${hora(nx.t)} h (hora argentina)${nx.tm ? ` y ${horaZ(nx.t, MX)} h en México` : ''}.`]);
    if (c(nx.tv) || c(nx.tm)) q.push([`¿Dónde ver ${isTeam ? name : nx.h + ' vs ' + nx.a} en vivo?`, `${c(nx.tv) ? `En Argentina, por ${c(nx.tv)}.` : ''}${c(nx.tm) ? ` En México, por ${c(nx.tm)}.` : ''}`.trim()]);
  }
  if (lp && lp.sc) q.push([isTeam ? `¿Cómo le fue a ${name} en su último partido?` : `¿Cuál fue el último resultado de ${name}?`, `${lp.h} ${lp.sc[0]}-${lp.sc[1]} ${lp.a}${lp.pen ? ` (${lp.pen[0]}-${lp.pen[1]} en penales)` : ''}, por ${lp.c}, el ${fecha(lp.t)}.`]);
  if (!q.length) return '';
  return `<h2>Preguntas frecuentes</h2>${q.map(([a, b]) => `<h3 style="font-size:16px;margin:14px 0 2px">${esc(a)}</h3><p style="margin:0">${esc(b)}</p>`).join('')}`;
}
// Rally Dakar: respuesta directa, etapas con hora y argentinos. Datos en data/dakar.json
function dakarPage(D, now) {
  const S = DAKAR.stages, end = x => Date.parse(x.t) + x.h * 3600e3, nx = S.find(x => !x.res && end(x) > now), rec = x => x.de === x.a ? x.de : `${x.de} – ${x.a}`;
  const cc = LTc(), ar = !cc && CC !== 'MX', tv = 'Disney+ Premium', viv = nx && Date.parse(nx.t) <= now;
  const hz = t => CC === 'MX' ? horaZ(t, MX) : hh(t), fz = t => CC === 'MX' ? fechaZ(t, MX) : ff(t), zn = CC === 'MX' ? 'hora de México' : zona();
  const A = D.ath || {}, sl = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  const nm = n => A[sl(n)] ? `<a class="lk" href="/donde-ver/${sl(n)}">${esc(n)}</a>` : esc(n);
  const arg = c => DAKAR.arg.filter(r => r[2] === c).map(r => `<li><div class="d">N° ${r[1]} · ${esc(r[3])}${r[4] ? ' · ' + esc(r[4]) : ''}${r[5] ? ' · con ' + esc(r[5]) : ''}${r[6] ? ' · abandonó' : ''}</div><div>${nm(r[0])}</div></li>`).join('');
  const body = `<h1>Rally Dakar 2027: etapas, horarios y dónde verlo</h1>
<p class="sub" style="font-size:17px;color:#1b1e26">${nx ? `<b>${viv ? `Ahora se corre: ${esc(nx.n)}` : `${esc(nx.n)}: ${esc(fz(nx.t))} a las ${esc(hz(nx.t))} h`}</b> (${zn})${ar ? `. En Argentina se ve por ${tv}` : ''}.` : 'El Dakar 2027 terminó el sábado 23 de enero en Marrakech.'}</p>
<p class="sub">Se corre del 9 al 23 de enero de 2027 en Portugal y Marruecos: un prólogo y 12 etapas, con descanso el domingo 17 en Agadir. Hay ${DAKAR.arg.length} argentinos entre pilotos y navegantes.</p>
<h2>Etapas y horarios</h2><p class="d">Hora de largada de la primera moto, en ${zn}. Los horarios pueden cambiar.</p><ul class="m">${S.map(x => `<li><div class="d">${esc(fz(x.t))} · ${esc(hz(x.t))} h</div><div>🏁 <b>${esc(x.n)}</b> · ${esc(rec(x))} · ${x.km} km cronometrados</div>${x.res ? `<div class="d">${esc(x.res)}</div>` : ''}${(x.lines || []).map(l => `<div class="d">${esc(l)}</div>`).join('')}</li>`).join('')}</ul>
<h2>Argentinos en el Dakar 2027</h2>${['Motos', 'Autos', 'Challenger', 'Side by Side'].map(c => `<h2 style="font-size:16px">${c}</h2><ul class="m">${arg(c)}</ul>`).join('')}
<a class="cta" href="/">Seguí el Dakar en Butaca y recibí avisos</a>
<h2>Más</h2><div class="chips"><a href="/como-ver/disney-plus-premium">Qué trae Disney+ Premium</a><a href="/donde-ver/franco-colapinto">Franco Colapinto</a><a href="/partidos-de-hoy">Partidos de hoy</a></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'SportsEvent', name: 'Rally Dakar 2027', sport: 'Rally raid', startDate: '2027-01-09', endDate: '2027-01-23', eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: [{ '@type': 'Place', name: 'Portimão', address: 'Portimão, Portugal' }, { '@type': 'Place', name: 'Marrakech', address: 'Marrakech, Marruecos' }], description: 'Rally Dakar 2027, del 9 al 23 de enero en Portugal y Marruecos.', image: [`${SITE}/icon-512.png`], url: `${SITE}/donde-ver/rally-dakar` };
  return html(page({ title: 'Rally Dakar 2027: etapas, horarios, argentinos y dónde verlo | Butaca', desc: 'Dakar 2027, del 9 al 23 de enero: a qué hora larga cada etapa (hora argentina), dónde verlo en Argentina y los 20 argentinos que corren.', canonical: `${SITE}/donde-ver/rally-dakar`, body, ld }));
}

const GP = e => e.s === 'f1' ? `GP de ${e.h} · ${e.a}` : `${e.h} vs ${e.a}`;
const HR = e => e.ad ? 'horario a confirmar' : hora(e.t) + ' h';
function athHub(A) {
  const g = { 'Pilotos, tenistas y padelistas argentinos': [], 'Argentinos en el fútbol del exterior': [], 'Rugbiers argentinos en el exterior': [] };
  for (const k in A) { const a = A[k]; if (a.sp === 'f1' || a.sp === 'motor' || a.sp === 'tenis' || a.sp === 'padel') g['Pilotos, tenistas y padelistas argentinos'].push([k, a.n]); else if (a.ids.length) g[a.sp === 'rugby' ? 'Rugbiers argentinos en el exterior' : 'Argentinos en el fútbol del exterior'].push([k, a.n]); }
  return Object.entries(g).filter(x => x[1].length).map(([t, l]) => `<h2>${t}</h2><div class="chips">${l.sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<a href="/donde-ver/${k}">${esc(n)}</a>`).join('')}</div>`).join('');
}
function athPage(s, a, D, ev, teams, now) {
  const dk = a.sp === 'motor', corre = a.sp === 'f1' || dk;
  const team = a.ids.length ? a.ids.map(id => ev.find(e => e.id === id)).filter(Boolean) : [];
  const all = team.concat(a.x).sort((x, y) => x.t.localeCompare(y.t));
  const up = all.filter(e => e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3), past = all.filter(e => e.st === 'post').slice(-3).reverse();
  const nx = up[0];
  const ttl = (e) => e.s === 'motor' ? `${e.c} · ${e.h} (${e.a})` : e.s === 'f1' ? GP(e) : e.s === 'padel' ? `${e.h} · ${e.a}` : (e.hs || e.as) ? `${e.h} vs ${e.a}` : `${a.n} vs ${e.h === a.n ? e.a : e.h}`;
  const res = e => e.s === 'motor' ? (e.r ? ` <span class="r">${esc(e.r)}</span>` : '') : e.s === 'f1' ? (e.w ? ` <span class="r">Ganó ${esc(e.w)}</span>` : '') : e.sc ? ` <span class="r">${esc(e.h)} ${esc(e.sc[0])}-${esc(e.sc[1])} ${esc(e.a)}</span>` : e.w ? ` <span class="r">Ganó ${esc(e.w)}</span>` : '';
  const li = e => { const tv = tvOf(e); return `<li><div class="d">${esc(ff(e.t))} · ${e.st === 'in' ? '<b style="color:#d4343a">EN VIVO</b>' : e.ad ? 'horario a confirmar' : esc(hh(e.t)) + ' h'} · ${esc(e.c)}</div><div>${ICO[e.s] || ''} ${e.hs ? `<a class="lk" href="/donde-ver/${mk(e)}">${esc(ttl(e))}</a>` : esc(ttl(e))}${e.st === 'post' ? res(e) : ''}</div>${tv && e.st !== 'post' ? `<div class="d">📺 ${esc(tv[0])}</div>` : ''}</li>`; };
  const verb = corre ? 'corre' : 'juega';
  const clubK = a.club ? [...teams.keys()].find(k => teams.get(k) === a.club) : null;
  const sub = a.sp === 'futbol' || a.sp === 'rugby' ? `Juega en ${clubK ? `<a href="/donde-ver/${clubK}">${esc(a.club)}</a>` : esc(a.club)} · ` : dk ? `<a href="/donde-ver/rally-dakar">Rally Dakar</a> · ${esc(a.club)} · ` : corre ? `Fórmula 1 · ${esc(a.club)} · ` : a.sp === 'padel' ? 'Pádel · Premier Padel · ' : `Tenis · ${esc(a.club)} · `;
  const nxC = nx && !nx.ad && nx.st !== 'in' ? diaTxt(nx.t) : '';
  const nxTv = nx && nx.tv ? nx.tv[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';
  const title = nxC ? `A qué hora ${verb} ${a.n} el ${nxC} y dónde verlo (${hora(nx.t)}${nxTv ? ' · ' + nxTv : ''}) | Butaca` : corre ? `${a.n}: cuándo corre, hora y dónde ver su próxima carrera | Butaca` : `${a.n}: cuándo juega, hora y dónde ver su próximo partido | Butaca`;
  const desc = nx ? `${ttl(nx)}: ${fecha(nx.t)}${nx.ad ? '' : ' a las ' + hora(nx.t) + ' (hora argentina)'}${nx.tv ? ', por ' + nx.tv[0] : ''}. Horarios de ${a.n} y dónde verlo en Argentina.` : `Próximos ${corre ? 'grandes premios' : 'partidos'} de ${a.n}, horarios en hora argentina y dónde verlo.`;
  const body = `<h1>${esc(a.n)}: cuándo ${verb}, hora y dónde ver su ${corre ? 'próxima carrera' : 'próximo partido'}</h1>
<p class="sub">${sub}horarios en ${zona()} · actualizado ${esc(hh(D._at))} h</p>
${nx ? `<div class="next"><div class="d">${nx.st === 'in' ? '<b style="color:#d4343a">EN VIVO AHORA</b>' : dk ? 'Próxima etapa' : corre ? 'Próxima sesión' : 'Próximo partido'} · ${esc(nx.c)}</div><div class="when">${nx.hs ? `<a class="lk" href="/donde-ver/${mk(nx)}">${esc(ttl(nx))}</a>` : esc(ttl(nx))}</div><div>${esc(ff(nx.t))}</div>${nx.ad ? '<div class="d">Horario a confirmar</div>' : boxTZ(nx.t, nx.tv, nx.tm, nx.tl)}${nx.hs ? `<div class="d" style="margin-top:8px"><a href="/donde-ver/${mk(nx)}">Ver la página del partido ›</a></div>` : ''}</div>`
 : `<div class="next"><div class="when">Sin ${corre ? 'carreras confirmadas' : 'partidos confirmados'} en los próximos días</div><div class="d">Apenas se confirme el próximo, el horario y el canal aparecen acá.</div></div>${vueEq(a.club === 'Inter Miami CF' ? 'mls' : ((Object.values(KN.t || {}).find(x => x[0] === a.club)) || [])[1], now)}`}
${up.length > 1 ? `<h2>${corre ? (dk ? 'Próximas etapas' : 'Próximas sesiones') : 'Próximos partidos'}</h2><ul class="m">${up.slice(1, dk ? 14 : 12).map(li).join('')}</ul>` : ''}
${past.length ? `<h2>Últimos resultados</h2><ul class="m">${past.map(li).join('')}</ul>` : ''}
<a class="cta" href="/">Seguí a ${esc(a.n)} en Butaca y recibí avisos</a>
<h2>Más argentinos</h2><div class="chips">${Object.entries(D.ath).filter(([k, o]) => k !== s && o.sp === a.sp && (o.x.length || o.ids.length || o.sp === 'tenis' || o.sp === 'padel')).slice(0, 24).map(([k, o]) => `<a href="/donde-ver/${k}">${esc(o.n)}</a>`).join('')}</div>`;
  const ld = ldGraph(up.filter(x => x.hs).slice(0, 5));
  // Jugador: indexable si es piloto/tenista/padelista argentino o tiene partido en los próximos 7 días
  const ixA = TOPA.has(s) || corre || a.sp === 'tenis' || a.sp === 'padel' || up.some(e => Date.parse(e.t) < now + 7 * 864e5);
  return html(page({ title, desc, canonical: `${SITE}/donde-ver/${s}`, body, ld, robots: ixA ? '' : 'noindex,follow' }));
}

// Día fijo para títulos ("lunes 14"): Google guarda el título varios días, así que nunca "hoy" ni "mañana"
const diaTxt = t => { const a = new Date(new Date(t).toLocaleString('en-US', { timeZone: AR })); return `${DOW[a.getDay()]} ${a.getDate()}`; };
const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function cuandoTxt(t, now) {
  const d = x => new Date(new Date(x).toLocaleString('en-US', { timeZone: AR })); const a = d(t), b = d(now);
  const days = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5);
  if (days === 0) return 'hoy';
  if (days === 1) return `mañana ${DOW[a.getDay()]} ${a.getDate()}`;
  if (days > 1 && days < 7) return `este ${DOW[a.getDay()]} ${a.getDate()}`;
  return `el ${DOW[a.getDay()]} ${a.getDate()} de ${a.toLocaleDateString('es-AR', { month: 'long' })}`;
}
// Página por partido: "River Plate vs Independiente: a qué hora juegan y dónde verlo" (hora y canal de Argentina y México)
function matchPage(s, a, b, D, ev, teams, comps, now) {
  const pair = ev.filter(e => (e.hs === a && e.as === b) || (e.hs === b && e.as === a)).sort((x, y) => x.t.localeCompare(y.t));
  // Si hay ida y vuelta (o dos partidos seguidos en la NBA), cada URL muestra SU partido: local-vs-visitante en el orden de la URL. Antes mostraba el otro y Google veía la canónica apuntando a otra página
  const pick = l => l.filter(e => e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3)[0] || l.filter(e => e.st === 'post').pop();
  const up = pair.filter(e => e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3);
  const e = pick(pair.filter(x => x.hs === a && x.as === b)) || pick(pair);
  const kp = (D.kn && D.kn.p) || {};
  const reg = kp[`${a}-vs-${b}`] || kp[`${b}-vs-${a}`];
  // Partido viejo que ya no está en los datos: en vez de 404, redirección permanente a la página del equipo (Google pasa la fuerza de esa URL al equipo)
  if (!e && !reg) { const kt = (D.kn && D.kn.t) || {}; const to = teams.has(a) || kt[a] ? a : teams.has(b) || kt[b] ? b : null; if (to) return Response.redirect(`${SITE}/donde-ver/${to}`, 301); }
  if (!e && !reg) return new Response(page({ title: 'No encontramos ese partido | Butaca', desc: '', canonical: `${SITE}/donde-ver/`, body: '<h1>No encontramos ese partido</h1><p class="sub">Puede que no esté en los próximos días.</p><a class="cta" href="/donde-ver/">Ver todos los equipos</a>' }), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  const H = e ? e.h : reg[0], A = e ? e.a : reg[1], hs = e ? e.hs : reg[2], as = e ? e.as : reg[3], cs = e ? e.cs : reg[4];
  const canon = `${SITE}/donde-ver/${hs}-vs-${as}`;
  const live = e && e.st === 'in', done = e && e.st === 'post';
  // Título que responde la búsqueda: "River vs Independiente hoy: hora, canal y dónde ver" (o "este sábado 12" / "el sábado 12 de diciembre")
  const cuando = e && !done ? cuandoTxt(e.t, now) : '';
  const head = done ? `${H} vs ${A}: resultado, hora y dónde ver` : e ? `${H} vs ${A} ${cuando}: hora, canal y dónde ver` : `${H} vs ${A}: hora, canal y dónde ver`;
  // Título del buscador con la respuesta a la vista (hora y canal de Argentina): sube el porcentaje de clics
  const tvA = e && e.tv ? e.tv[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';
  const title = e && !done && !live ? `${H} vs ${A}, ${diaTxt(e.t)}: hora y dónde verlo (${hora(e.t)}${tvA ? ' · ' + tvA : ''}) | Butaca` : `${head} | Butaca`;
  const ch = (t) => t ? ` (${t[0].replace(/\s*\(.*?\)\s*/g, ' ').trim()})` : '';
  const desc = e && !done ? `${H} vs ${A} ${cuando}: ${hora(e.t)} h en Argentina${ch(e.tv)} y ${horaZ(e.t, MX)} h en México${ch(e.tm)}, por ${e.c}.` : done && e.sc ? `${H} ${e.sc[0]}-${e.sc[1]} ${A}${e.pen ? ` (${e.pen[0]}-${e.pen[1]} en penales)` : ''} (${e.c}, ${fecha(e.t)}). Resultado, y horario y dónde ver el próximo cruce en Argentina y México.` : `${H} vs ${A}: horario y dónde ver el próximo partido en Argentina y México.`;
  const box = !e ? `<div class="next"><div class="when">Sin partido confirmado en los próximos días</div><div class="d">Apenas se confirme, el horario y el canal aparecen acá.</div></div>`
   : `<div class="next"><div class="d">${live ? '<b style="color:#d4343a">EN VIVO AHORA</b>' : done ? 'Último partido' : 'Próximo partido'} · ${esc(e.c)}${e.stg ? ' · ' + esc(e.stg) : ''}</div>
<div class="when">${esc(H)} vs ${esc(A)}${done && e.sc ? ` <span class="r">${esc(e.sc[0])}-${esc(e.sc[1])}</span>${e.pen ? ` <span class="d">(${esc(e.pen[0])}-${esc(e.pen[1])} en penales)</span>` : ''}` : ''}</div><div>${esc(ff(e.t))}</div>
${done ? '' : boxTZ(e.t, e.tv, e.tm, e.tl)}</div>`;
  const more = pair.filter(x => x !== e && x.st !== 'post').slice(0, 4);
  const body = `<h1>${esc(head)}</h1>
<p class="sub">${LTc() ? 'Hora de ' + esc(LTc()[0]) : CC === 'MX' ? 'Hora de México' : CC === 'AR' ? 'Hora argentina' : 'Horario de Argentina y México'} · actualizado ${esc(LTc() ? hh(D._at) : CC === 'MX' ? horaZ(D._at, MX) : hora(D._at))} h</p>
${box}
${more.length ? `<h2>Próximos cruces</h2><ul class="m">${more.map(x => line(x, null)).join('')}</ul>` : ''}
${e && !done ? `<a class="cta" style="background:#25d366;color:#fff" href="https://wa.me/?text=${encodeURIComponent(`${ICO[e.s] || '⚽'} ${H} vs ${A} — ${cuando} ${CC === 'MX' ? horaZ(e.t, MX) + ' h (hora de México)' + (e.tm ? ' por ' + e.tm[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '') : hora(e.t) + ' h (hora argentina)' + (e.tv ? ' por ' + e.tv[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : '')}. Todo en butacadeportes.com\n${canon}`)}" target="_blank" rel="noopener">📲 Compartir por WhatsApp</a>` : ''}
<a class="cta" href="/partidos-de-hoy">Todos los partidos de hoy y dónde verlos</a>
<h2>Más de estos equipos</h2><div class="chips"><a href="/donde-ver/${hs}">${esc(H)}</a><a href="/donde-ver/${as}">${esc(A)}</a>${cs && comps.has(cs) ? `<a href="/donde-ver/${cs}">${esc(comps.get(cs))}</a>` : ''}<a href="/partidos-de-hoy">Partidos de hoy</a></div>`;
  const le = e && !done ? ldEvent(e, canon) : null; const ld = le ? { '@context': 'https://schema.org', ...le } : null;
  // Partido: indexable solo si es de un torneo fuerte y no terminó hace más de un día
  const ixP = WL.has(cs) && !(done && now - Date.parse(e.t) > 864e5);
  return html(page({ title, desc, canonical: canon, body, ld, robots: ixP ? '' : 'noindex,follow', foot: 'Horarios de Argentina y México. Los canales pueden cambiar.' }));
}

// Selección Argentina: página fija ("a qué hora juega Argentina"). Próximo partido desde los datos; si no hay, el último resultado y la próxima fecha FIFA
// (fines de marzo de 2027, rivales a confirmar: El Once, La Derecha Diario y La Capital MdP, 17-18/11/2026)
function selPage(D, ev, now) {
  const isArg = e => e.s === 'futbol' && (e.h === 'Argentina' || e.a === 'Argentina');
  const up = ev.filter(e => isArg(e) && e.st !== 'post' && Date.parse(e.t) > now - 3 * 3600e3).sort((x, y) => x.t.localeCompare(y.t));
  const nx = up[0], l = (KN.l || {})['argentina'];
  const lastOk = l && /Amistosos|Eliminatorias|Copa Am|Mundial|Finalissima/i.test(l[5]) ? l : null;
  const box = nx ? `<div class="next"><div class="d">${nx.st === 'in' ? '<b style="color:#d4343a">EN VIVO AHORA</b>' : 'Próximo partido'} · ${esc(nx.c)}</div><div class="when"><a class="lk" href="/donde-ver/${mk(nx)}">${esc(nx.h)} vs ${esc(nx.a)}</a></div><div>${esc(ff(nx.t))}</div>${boxTZ(nx.t, nx.tv, nx.tm, nx.tl)}</div>`
    : `<div class="next"><div class="d">Próximo partido</div><div class="when">${now < Date.parse('2027-03-20T03:00:00Z') ? 'Fecha FIFA de fines de marzo de 2027' : 'A confirmar'}</div><div class="d">La AFA todavía no confirmó rivales, sedes ni horarios. Apenas se anuncien, aparecen acá con la hora y el canal.</div></div>`;
  const lastH = lastOk ? `<h2>Último partido</h2><ul class="m"><li><div class="d">${esc(ff(lastOk[0]))} · ${esc(lastOk[5])}</div><div>${esc(lastOk[1])} <span class="r">${esc(lastOk[3])}-${esc(lastOk[4])}</span> ${esc(lastOk[2])}</div></li></ul>` : '';
  const more = up.slice(1, 6);
  const title = nx && nx.st !== 'in' ? `A qué hora juega Argentina el ${diaTxt(nx.t)} vs ${nx.h === 'Argentina' ? nx.a : nx.h} y dónde verlo (${hora(nx.t)}${nx.tv ? ' · ' + nx.tv[0].replace(/\s*\(.*?\)\s*/g, ' ').trim() : ''}) | Butaca` : '¿Cuándo juega la Selección Argentina? Próximo partido, hora y dónde verlo | Butaca';
  const desc = nx ? `${nx.h} vs ${nx.a}: ${fecha(nx.t)} a las ${hora(nx.t)} (hora argentina)${nx.tv ? ', por ' + nx.tv[0] : ''}. Próximos partidos de la Selección Argentina y dónde verlos.` : `La Selección Argentina vuelve a jugar en la fecha FIFA de fines de marzo de 2027.${lastOk ? ` Último partido: ${lastOk[1]} ${lastOk[3]}-${lastOk[4]} ${lastOk[2]}.` : ''} Horario y canal apenas se confirmen.`;
  const body = `<h1>¿Cuándo juega la Selección Argentina?</h1><p class="sub">Próximo partido, hora y dónde verlo · horarios en ${zona()}</p>
${box}
${more.length ? `<h2>Próximos partidos</h2><ul class="m">${more.map(e => line(e, null)).join('')}</ul>` : ''}
${lastH}
<a class="cta" href="/">Seguí a la Selección en Butaca y recibí avisos</a>
<h2>Más</h2><div class="chips"><a href="/donde-ver/lionel-messi">Lionel Messi</a><a href="/partidos-de-hoy">Partidos de hoy</a><a href="/donde-ver/">Todos los equipos</a></div>`;
  const ld = nx ? ldGraph([nx]) : null;
  return html(page({ title, desc, canonical: `${SITE}/donde-ver/seleccion-argentina`, body, ld }));
}
// Torneo fuerte en receso: cuándo vuelve, tabla, goleadores y cómo verlo (antes quedaba una página casi vacía)
function recPage(s, nm, D, now) {
  const ar = ARGC.has(s), dk0 = ar ? 'liga-profesional' : s, v = vueOf(s, now), T = (D.tb || {})[dk0], G = (D.gl || {})[dk0];
  const el = v ? v.a : /^(Torneo|Trofeo|Brasil)/.test(nm) ? 'el' : 'la', El = el[0].toUpperCase() + el.slice(1);
  const txt = v ? v.x : ar && now < APERTURA ? 'La Primera División vuelve con el Torneo Apertura 2027, que arranca el fin de semana del domingo 24 de enero.' : '';
  const ld = { 'champions-league': 1, 'europa-league': 1, 'bundesliga': 1, 'primera-nacional': 1, 'liga-profesional': 1, 'premier-league': 1, 'serie-a': 1, 'copa-libertadores': 1, 'copa-sudamericana': 1, nba: 1, nfl: 1 };
  const kt = (D.kn || {}).t || {}, tl = (n, k) => kt[k] && kt[k][0] === n ? `<a class="lk" href="/donde-ver/${k}">${esc(n)}</a>` : esc(n);
  const box = '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden"><table style="width:100%;border-collapse:collapse;font-size:15px">';
  const th = c => `<thead><tr style="color:#5b6270;font-size:12px"><th></th><th style="text-align:left;padding:8px 4px">${c[0]}</th><th>${c[1]}</th><th style="padding-right:12px">${c[2]}</th></tr></thead>`;
  const tr = (a, b, c, d) => `<tr style="border-top:1px solid #eef0f3;text-align:center"><td style="padding:9px 6px;color:#5b6270;width:26px">${a}</td><td style="text-align:left">${b}</td><td>${c}</td><td style="padding-right:12px"><b>${d}</b></td></tr>`;
  const tab = T ? `<h2>${v && v.fin ? v.fin : ar ? 'Tabla del Torneo Clausura 2026' : 'Tabla de posiciones'}</h2>${T.g.map(g => `${T.g.length > 1 && g.n ? `<p class="d" style="margin:12px 0 6px">${esc(g.n)}</p>` : ''}${box}${th(['Equipo', 'PJ', 'Pts'])}<tbody>${g.rows.slice(0, 5).map(r => tr(r[0], tl(r[1], r[2]), r[3], r[9])).join('')}</tbody></table></div>`).join('')}<p><a href="/tabla/${dk0}">Ver la tabla completa</a></p>` : '';
  const gol = G && G.r && G.r.length ? `<h2>${v && v.fg ? v.fg : ar ? 'Goleadores del Torneo Clausura 2026' : 'Goleadores'}</h2>${box}${th(['Jugador', 'PJ', 'Goles'])}<tbody>${G.r.slice(0, 5).map((r, i) => tr(i + 1, `${esc(r[0])} <span class="d">${esc(r[2])}</span>`, r[5], r[4])).join('')}</tbody></table></div><p><a href="/goleadores/${dk0}">Ver todos los goleadores</a></p>` : '';
  const ver = ld[dk0] ? `<h2>Dónde verlo</h2><div class="chips"><a href="/como-ver/${dk0}">Cómo ver ${ar ? 'el fútbol argentino' : `${el} ${esc(nm)}`} en Argentina</a></div>` : '';
  const mas = ar ? '<h2>Lo que viene</h2><div class="chips"><a href="/donde-ver/torneo-apertura">Fixture del Apertura 2027</a><a href="/donde-ver/copa-argentina">Cruces de la Copa Argentina 2027</a></div>' : '';
  const q = ar && txt ? '¿Cuándo vuelve el fútbol argentino?' : `¿Cuándo vuelve ${el} ${nm}?`;
  const body = `<h1>${esc(q)}</h1>${txt ? `<div class="next"><div class="when" style="font-size:18px">${esc(txt)}</div><div class="d" style="margin-top:6px">El horario y el canal de cada partido aparecen acá unos días antes.</div></div>` : `<p class="sub">${El} ${esc(nm)} no tiene partidos en los próximos días. Apenas se confirme el próximo, aparece acá con horario y canal.</p>`}${mas}${tab}${gol}${ver}<a class="cta" href="/">Seguí a tu equipo en Butaca y recibí avisos</a><h2>Mientras tanto</h2><div class="chips"><a href="/partidos-de-hoy">Partidos de hoy</a><a href="/partidos-de-manana">Partidos de mañana</a><a href="/donde-ver/premier-league">Premier League</a><a href="/donde-ver/nba">NBA</a><a href="/donde-ver/nfl">NFL</a></div>`;
  const title = `${q}${v ? ` ${v.c[0].toUpperCase() + v.c.slice(1)}` : ''} ${v ? '·' : ''} Fecha${T ? ', tabla' : ''} y dónde verlo | Butaca`.replace(/\s+/g, ' ');
  return html(page({ title, desc: `${txt || `Próximos partidos de ${el} ${nm}.`} ${T && G ? 'Tabla de posiciones, goleadores y dónde verlo en Argentina.' : 'Horarios y dónde verlo en Argentina.'}`, canonical: `${SITE}/donde-ver/${s === 'trofeo-de-campeones' ? 'torneo-clausura' : s}`, body }));
}
