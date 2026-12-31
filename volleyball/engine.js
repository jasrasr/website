/*
File Name: volleyball/engine.js
Author: Jason Lamb (with help from ChatGPT)
Description: Standings and forecast calculations
Revision: 1.0.0
Created Date: 2026-12-31
Modified Date: 2026-12-31
Changelog: Rev 1.0.0 - Initial public website mirror.
*/
// League calculations are independent of the UI. No historical season inputs.
export const BASE_ELO=1500;
export const K=24;
export const rate=(w,l)=>w+l?w/(w+l):null;
export const probability=(a,b)=>1/(1+10**((b-a)/400));
export const bestOfFive=p=>p**3*(1+3*(1-p)+6*(1-p)**2);
export const nightDistribution=p=>[0,1,2,3,4].map(w=>[1,4,6,4,1][w]*p**w*(1-p)**(4-w));
const fail=m=>{throw new Error(m)};
const scoreGames=m=>m.games??[];
export function validate(s){
 if(s.schemaVersion!==1||!Array.isArray(s.teams)||!Array.isArray(s.matches)||!Array.isArray(s.divisions))fail('Unsupported season file');
 const ids=new Set(s.teams.map(t=>t.id)), divs=new Set(s.divisions.map(d=>d.id)), matchIds=new Set();
 if(ids.size!==s.teams.length||divs.size!==s.divisions.length)fail('Duplicate team or division');
 for(const t of s.teams)if(!Number.isInteger(t.id)||!t.name||!divs.has(t.division))fail('Invalid team');
 for(const d of s.divisions){const n=s.teams.filter(t=>t.division===d.id).length;if(!Number.isInteger(d.playoffSpots)||d.playoffSpots<0||d.playoffSpots>n)fail('Invalid playoff spots')}
 for(const m of s.matches){
  if(!m.id||matchIds.has(m.id))fail('Duplicate or missing fixture ID');matchIds.add(m.id);
  if(!ids.has(m.home)||!ids.has(m.away)||m.home===m.away)fail('Invalid teams');
  if(s.teams.find(t=>t.id===m.home).division!==s.teams.find(t=>t.id===m.away).division)fail('Cross-division fixture not supported until rules confirmed');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(m.date)||Number.isNaN(Date.parse(m.date)))fail('Invalid fixture date');
  if(!['regular','semifinal','final'].includes(m.phase)||!['scheduled','completed','postponed','cancelled'].includes(m.status))fail('Invalid fixture phase/status');
  if(m.status!=='completed'&&scoreGames(m).length)fail('Only completed fixtures may have results');
  const games=scoreGames(m);let w=0,l=0;
  if(m.status==='completed'){
   if(m.phase==='regular'&&games.length!==4)fail('Regular nights require exactly 4 games');
   for(const g of games){if(w===3||l===3){if(m.phase!=='regular')fail('Playoff series must stop after three wins')}
    if(!Array.isArray(g)||g.length!==2||!g.every(x=>Number.isInteger(x)&&x>=0)||g[0]===g[1])fail('Games need two nonnegative, unequal integer scores');
    if(g[0]>g[1])w++;else l++;
   }
   if(m.phase!=='regular'&&Math.max(w,l)!==3)fail('Completed playoff series requires 3 wins');
  }
 }
 return s;
}
export function standings(s){
 const rows=new Map(s.teams.map(t=>[t.id,{...t,w:0,l:0,pf:0,pa:0,nights:0,elo:BASE_ELO,postW:0,postL:0}]));
 const ms=s.matches.filter(m=>m.status==='completed').sort((a,b)=>a.date.localeCompare(b.date)||String(a.time??'').localeCompare(String(b.time??''))||String(a.id).localeCompare(String(b.id)));
 for(const m of ms){
  const a=rows.get(m.home),b=rows.get(m.away);if(!a||!b)continue;
  let wins=0;const games=scoreGames(m);
  for(const [x,y] of games){
   const w=+(x>y);wins+=w;
   if(m.phase==='regular'){a.w+=w;a.l+=1-w;b.w+=1-w;b.l+=w;a.pf+=x;a.pa+=y;b.pf+=y;b.pa+=x;}
   else{a.postW+=w;a.postL+=1-w;b.postW+=1-w;b.postL+=w;}
  }
  if(m.phase==='regular'){a.nights++;b.nights++;}
  // One batch update per night; scale down correlated repeated games.
  const change=K*(wins/games.length-probability(a.elo,b.elo));a.elo+=change;b.elo-=change;
 }
 return [...rows.values()].map(r=>({...r,gp:r.w+r.l,pct:rate(r.w,r.l),diff:r.pf-r.pa}));
}
export function rank(rows){
 const sorted=[...rows].sort((a,b)=>(b.pct??-1)-(a.pct??-1)||a.id-b.id);
 return sorted.map((r,i)=>({...r,rank:r.pct===null?null:1+sorted.filter(x=>x.pct!==null&&x.pct>r.pct).length}));
}
function rng(seed){let x=seed>>>0;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}
export function forecast(s,division,{iterations=10000,seed=2027}={}){
 if(!Number.isInteger(iterations)||iterations<1)fail('Iterations must be positive');
 const rows=standings(s).filter(t=>t.division===division);
 const spots=s.divisions.find(d=>d.id===division)?.playoffSpots??0;
 const counts=Object.fromEntries(rows.map(t=>[t.id,Array(rows.length).fill(0)]));
 const pending=s.matches.filter(m=>m.phase==='regular'&&['scheduled','postponed'].includes(m.status)&&counts[m.home]&&counts[m.away]);
 const played=rows.some(t=>t.gp);
 if(!s.rules.scheduleComplete){
  if(played)return {mode:'unavailable',reason:'Complete remaining schedule required for reliable placement forecasts.',teams:[],iterations:0};
  return {mode:'baseline',iterations:0,teams:rows.map(t=>({id:t.id,placements:Array(rows.length).fill(1/rows.length),playoff:spots/rows.length,expected:(rows.length+1)/2}))};
 }
 const random=rng(seed);
 for(let n=0;n<iterations;n++){
  const sim=Object.fromEntries(rows.map(t=>[t.id,{w:t.w,l:t.l,elo:t.elo,tie:random(),id:t.id}]));
  for(const m of pending){const a=sim[m.home],b=sim[m.away],p=probability(a.elo,b.elo);
   // Shared nightly form creates modest positive dependence across four games.
   const nightly=Math.max(0,Math.min(1,p+(random()-.5)*.22));
   for(let g=0;g<4;g++){if(random()<nightly){a.w++;b.l++}else{b.w++;a.l++}}
  }
  const order=Object.values(sim).sort((a,b)=>(rate(b.w,b.l)??-1)-(rate(a.w,a.l)??-1)||a.tie-b.tie);
  order.forEach((t,i)=>counts[t.id][i]++);
 }
 return {mode:'simulation',iterations,teams:rows.map(t=>{const placements=counts[t.id].map(x=>x/iterations);return {id:t.id,placements,playoff:placements.slice(0,spots).reduce((a,b)=>a+b,0),expected:placements.reduce((a,p,i)=>a+p*(i+1),0)}})};
}
export function remaining(s,id){return s.matches.filter(m=>m.phase==='regular'&&['scheduled','postponed'].includes(m.status)&&(m.home===id||m.away===id)).length*4;}
export function bounds(s,r){if(!s.rules.scheduleComplete)return null;const n=remaining(s,r.id);return {min:rate(r.w,r.l+n),max:rate(r.w+n,r.l),remaining:n}}
export function snapshot(s,date){return {date,divisions:s.divisions.map(d=>({id:d.id,standings:rank(standings(s).filter(t=>t.division===d.id)),forecast:forecast(s,d.id)}))}}
