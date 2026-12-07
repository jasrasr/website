/* Debt Payoff 1.2.0 — local SVG chart, no external dependencies. */
(() => {
'use strict';
const data=JSON.parse(document.getElementById('dp-chart-data').textContent);
const $=id=>document.getElementById(id), controls=['dp-past','dp-future','dp-scale','dp-from','dp-through','dp-total','dp-hide-paid'];
const colors=['#2563eb','#dc2626','#15803d','#9333ea','#b45309','#0891b2','#be185d','#475569','#4f46e5','#0f766e'];
const checks=new Map(); const palette=new Map();
const settingsKey='dp-chart-1.2-'+data.scope;
let saved={}; try{saved=JSON.parse(localStorage.getItem(settingsKey)||'{}')||{}}catch{}
const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
data.accounts.forEach((a,i)=>{
 const color=colors[i%colors.length]; palette.set(a.id,color);
 const label=document.createElement('label'), cb=document.createElement('input'), dot=document.createElement('span');
 cb.type='checkbox';cb.checked=!Array.isArray(saved.selected)||saved.selected.includes(a.id); checks.set(a.id,cb);
 dot.style.backgroundColor=color;dot.className='dp-dot';label.append(cb,dot,document.createTextNode(a.name));$('dp-legend').append(label);
 cb.addEventListener('change',render);
});
controls.forEach(id=>{const el=$(id);if(id in saved){if(el.type==='checkbox')el.checked=!!saved[id];else el.value=saved[id];}el.addEventListener('change',render)});
$('dp-all').onclick=()=>{checks.forEach(c=>c.checked=true);render()};$('dp-none').onclick=()=>{checks.forEach(c=>c.checked=false);render()};
const stamp=s=>Date.parse(s+'T00:00:00Z'), today=stamp(data.today);
const shift=(months)=>{const d=new Date(today);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);return d.getTime()};
const dateString=n=>new Date(n).toISOString().slice(0,10);
function make(tag,attrs={},text){const el=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));if(text!==undefined)el.textContent=text;return el;}
function render(){
 const pref={selected:[...checks].filter(([,c])=>c.checked).map(([id])=>id)};controls.forEach(id=>pref[id]=$(id).type==='checkbox'?$(id).checked:$(id).value);try{localStorage.setItem(settingsKey,JSON.stringify(pref))}catch{}
 const selected=data.accounts.filter(a=>checks.get(a.id).checked&&(!$('dp-hide-paid').checked||a.balance>0));
 const chart=$('dp-chart');chart.replaceChildren();$('dp-chart-readout').textContent='Tap a recorded or projected point.';
 if(!selected.length){chart.textContent='Select an account to display.';return;}
 const past=selected.flatMap(a=>a.history.map(p=>stamp(p.date))), future=selected.flatMap(a=>a.points.map(p=>stamp(p.date)));
 let start=$('dp-from').value?stamp($('dp-from').value):$('dp-past').value==='all'?Math.min(today,...past):shift(-Number($('dp-past').value));
 let end=$('dp-through').value?stamp($('dp-through').value):$('dp-future').value==='all'?Math.max(today+86400000,...future):shift(Number($('dp-future').value));
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start){chart.textContent='Choose a valid date range.';return;}
 const percent=$('dp-scale').value==='percent';const curves=[];
 const hist=a=>a.history.map(p=>({t:stamp(p.date),b:Number(p.balance)})).sort((a,b)=>a.t-b.t);
 const forecast=a=>[{t:today,b:a.balance},...a.points.map(p=>({t:stamp(p.date),b:p.balance}))];
 const convert=(points,base)=>points.map(p=>({...p,v:percent?(base>0?p.b/base*100:null):p.b})).filter(p=>p.v!==null);
 selected.forEach(a=>curves.push({name:a.name,color:palette.get(a.id),past:convert(hist(a),a.balance),future:convert(forecast(a),a.balance)}));
 if($('dp-total').checked){
  const dates=[...new Set(past)].sort((a,b)=>a-b);
  const combined=dates.flatMap(t=>{const values=selected.map(a=>hist(a).filter(p=>p.t<=t).at(-1));return values.every(Boolean)?[{t,b:values.reduce((s,p)=>s+p.b,0)}]:[]});
  const fd=[...new Set([today,...future])].sort((a,b)=>a-b);const projected=fd.map(t=>({t,b:selected.reduce((s,a)=>s+(forecast(a).filter(p=>p.t<=t).at(-1)?.b??0),0)}));
  const base=selected.reduce((s,a)=>s+a.balance,0);curves.push({name:'Combined selected debt',color:'#111827',past:convert(combined,base),future:convert(projected,base),total:true});
 }
 // Include points straddling the window for continuous clipped lines.
 const visible=points=>points.filter((p,i)=>p.t>=start&&p.t<=end || p.t<start&&points[i+1]?.t>=start || p.t>end&&points[i-1]?.t<=end);
 const max=Math.max(1,...curves.flatMap(c=>[...visible(c.past),...visible(c.future)].map(p=>p.v)));
 const w=820,h=320,l=90,r=18,top=25,bottom=42;
 const X=t=>l+(t-start)/(end-start)*(w-l-r),Y=v=>h-bottom-v/max*(h-top-bottom);
 const svg=make('svg',{viewBox:'0 0 '+w+' '+h,width:'100%',role:'img','aria-label':'Actual and projected debt balances'});
 const defs=make('defs'),clip=make('clipPath',{id:'dp-clip'});clip.append(make('rect',{x:l,y:top,width:w-l-r,height:h-top-bottom}));defs.append(clip);svg.append(defs);
 for(let i=0;i<=4;i++){const v=max*i/4,y=Y(v);svg.append(make('line',{x1:l,y1:y,x2:w-r,y2:y,stroke:'#d9dfe8'}),make('text',{x:l-8,y:y+4,'text-anchor':'end','font-size':12,fill:'#475569'},percent?v.toFixed(0)+'%':money.format(v).replace(/\.00$/,'')));}
 for(let i=0;i<=4;i++){const t=start+(end-start)*i/4;svg.append(make('text',{x:X(t),y:h-12,'text-anchor':i===0?'start':i===4?'end':'middle','font-size':12,fill:'#475569'},dateString(t)));}
 if(today>=start&&today<=end){svg.append(make('line',{x1:X(today),y1:top,x2:X(today),y2:h-bottom,stroke:'#64748b','stroke-dasharray':'4 4'}),make('text',{x:X(today),y:15,'text-anchor':'middle','font-size':12},'Today'));}
 const plot=make('g',{'clip-path':'url(#dp-clip)'});
 curves.forEach(c=>['past','future'].forEach(kind=>{const pts=visible(c[kind]);if(!pts.length)return;
  plot.append(make('path',{d:pts.map((p,i)=>(i?'L':'M')+X(p.t)+' '+Y(p.v)).join(' '),fill:'none',stroke:c.color,'stroke-width':c.total?3:2,'stroke-dasharray':kind==='future'?'6 4':'none'}));
  pts.filter(p=>p.t>=start&&p.t<=end).forEach(p=>{const dot=make('circle',{cx:X(p.t),cy:Y(p.v),r:3,fill:c.color,tabindex:0});const desc=c.name+' · '+dateString(p.t)+' · '+money.format(p.b)+' · '+(kind==='past'?'Recorded / carried forward':'Projected');dot.append(make('title',{},desc));dot.addEventListener('click',()=>$('dp-chart-readout').textContent=desc);dot.addEventListener('focus',()=>$('dp-chart-readout').textContent=desc);plot.append(dot);});
 }));svg.append(plot);chart.append(svg);
}
render();
})();
