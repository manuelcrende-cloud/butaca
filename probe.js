const H={headers:{'User-Agent':'Mozilla/5.0 (Butaca mirror)'}};const C='https://sports.core.api.espn.com/v2/sports/';
const g=async u=>{const r=await fetch(u.replace('http:','https:'),H);return r.ok?r.json():{err:r.status}};
(async()=>{
for(const [l,i] of [['atp',1],['wta',2]]){const j=await g(C+`tennis/leagues/${l}/rankings/${i}`);console.log('##RK',l,Object.keys(j),(j.ranks||[]).length,j.headline,JSON.stringify((j.ranks||[]).slice(0,2)));if(j.ranks){const a=await g(j.ranks[0].athlete.$ref);console.log('##ATH',JSON.stringify(a).slice(0,1500))}}
const t=C+'rugby/leagues/270559/seasons/2027/types/1/groups/1';console.log('##G',JSON.stringify(await g(t)).slice(0,900));const s=await g(t+'/standings');console.log('##S',JSON.stringify(s).slice(0,700));
for(const y of [2027,2026]){const s=await g(C+`rugby/leagues/270559/seasons/${y}/types/1/groups/1/standings/0`);console.log('##S0',y,(s.entries||s.standings||[]).length,JSON.stringify(s).slice(0,1500))}
})();
