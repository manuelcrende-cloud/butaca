// Revisa que "dónde verlo" tenga un solo canal en los mercados núcleo (AR, sur, MX). Sale con error si encuentra problemas.
// Lee los canales de data/canales.json (ya no están escritos dentro de index.html).
const W = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'canales.json'), 'utf8')).WATCH;
// Ligas repartidas por partido en México: se cargan en TV_MX cada fecha (no cuentan como error)
const POR_PARTIDO = new Set(['Premier League|MX', 'Champions League|MX', 'Europa League|MX', 'Conference League|MX']);
const bad = [];
for (const [c, o] of Object.entries(W)) for (const k of ['AR', 'sur', 'MX', 'all']) { const v = o[k]; if (Array.isArray(v) && !POR_PARTIDO.has(c + '|' + k) && /( · | \/ |según| o |A confirmar)/i.test(v[0])) bad.push(`${c} [${k}]: ${v[0]}`); }
if (bad.length) { console.log('Dónde verlo con más de un canal:\n' + bad.join('\n')); process.exit(1); }
console.log('Dónde verlo: OK');
