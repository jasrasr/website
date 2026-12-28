'use strict';
const COLORS={'OpenAI':'#13c78b','Anthropic':'#ff9852','Google DeepMind':'#4e9cff','xAI':'#bc63ff','Meta':'#42bcff','Mistral':'#ffba47','DeepSeek':'#6795ff','Microsoft AI / MAI':'#bd78f8','Moonshot AI / Kimi':'#42dfdb','Z.ai':'#e9be63'};
const LABS=Object.keys(COLORS);
const logo=typeof renderProviderLogo==='function'?renderProviderLogo:(typeof require==='function'?require('./provider-logos.js'):()=> '');

const availabilityHelpers=typeof require==='function'?require('./render-core.js'):{modelAvailabilityDescription:typeof modelAvailabilityDescription==='function'?modelAvailabilityDescription:()=>'',availabilityGraphicEnabled:typeof availabilityGraphicEnabled==='function'?availabilityGraphicEnabled:()=>false};
const observation=item=>item?.kind==='model'?availabilityHelpers.modelAvailabilityDescription(item):'';
const availabilityEnabled=availabilityHelpers.availabilityGraphicEnabled;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const safeUrl=s=>typeof s==='string'&&/^https:\/\/[^\s"'<>]+$/.test(s)?s:null;
const qtr=s=>Math.ceil(Number(s.slice(5,7))/3);
const entries=(models,milestones)=>[
 ...models.map(m=>({id:m.id,platform:m.platform,name:m.model,date:m.release_date,url:m.source_url,kind:'model',access:m.access,availability_observation:m.availability_observation})),
 ...milestones.map(m=>({id:m.id,platform:m.platform,name:m.title,date:m.date,url:m.url,kind:'milestone'}))
].sort((a,b)=>a.date.localeCompare(b.date)||a.platform.localeCompare(b.platform)||a.name.localeCompare(b.name));
function highlights(all,selected){
 const ids=new Set(selected.model_ids),ms=new Set(selected.milestone_ids);
 if(ids.size!==selected.model_ids.length||ms.size!==selected.milestone_ids.length)throw Error('Duplicate highlight IDs');
 for(const id of ids)if(!all.some(x=>x.id===id&&x.kind==='model'))throw Error('Unknown model highlight: '+id);
 for(const id of ms)if(!all.some(x=>x.id===id&&x.kind==='milestone'))throw Error('Unknown milestone highlight: '+id);
 return all.filter(x=>x.kind==='milestone'?ms.has(x.id):ids.has(x.id));
}
const trim=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
function star(x,y){
 return Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?7:17;return (x+Math.cos(a)*r).toFixed(1)+','+(y+Math.sin(a)*r).toFixed(1)}).join(' ');
}
function legacyRender(items,opt={}){
 const isHighlights=opt.mode==='highlights',isProvider=opt.mode==='provider',isYear=opt.mode==='year',columns=isHighlights||isProvider?2:4,quarterWidth=isHighlights||isProvider?485:715;
 const showProviderLogos=/^\d+\.\d+\.\d+$/.test(opt.version||'')&&(Number((opt.version||'0').split('.')[0])>2||(Number((opt.version||'0').split('.')[0])===2&&Number((opt.version||'0').split('.')[1])>=5));
 const boxWidth=quarterWidth/columns,left=215,W=left+4*quarterWidth+35,head=124;
 const years=[...new Set(items.map(e=>e.date.slice(0,4)))].sort();
 const blocks=years.map(year=>{
  const labs=LABS.filter(l=>items.some(e=>e.platform===l&&e.date.startsWith(year)));
  const rows=labs.map(l=>{
   const qs=[1,2,3,4].map(q=>items.filter(e=>e.platform===l&&e.date.startsWith(year)&&qtr(e.date)===q));
   return {name:l,qs,height:Math.max(67,...qs.map(x=>Math.ceil(x.length/columns)*53+8))};
  });
  return {year,rows,height:82+rows.reduce((n,r)=>n+r.height,0)+22};
 });
 const H=head+blocks.reduce((n,x)=>n+x.height,0)+42;
 const modelCount=items.filter(e=>e.kind==='model').length;
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="AI timeline '+(isHighlights?'highlights':'stacked by year')+'">',
 '<rect width="'+W+'" height="'+H+'" fill="#091321"/>',
 '<style>text{font-family:Arial,Helvetica,sans-serif;fill:#f2f7ff}.head{font-size:27px;font-weight:700}.sub{font-size:14px;fill:#b7c9dc}.year{font-size:23px;font-weight:700}.lab{font-size:15px;font-weight:700}.q{font-size:15px;font-weight:700}.name{font-size:12px;font-weight:700}.date{font-size:11px;fill:#c5d6eb}a:hover rect.pill,a:focus rect.pill{stroke-width:3;fill-opacity:.45}a:hover polygon.star,a:focus polygon.star{stroke:#fff;stroke-width:3}</style>',
 '<text class="head" x="22" y="40">'+(isProvider?'AI Timeline — '+esc(opt.label||'Provider'):(isYear?'AI Timeline — '+esc(opt.label||'Year'):(isHighlights?'AI Timeline — Major Highlights':'AI Timeline — Complete Year-Stacked Reference')))+'</text>',
 '<text class="sub" x="23" y="66">'+modelCount+' model releases · '+(items.length-modelCount)+' platform milestones · generated v'+esc(opt.version||'preview')+'</text>',
 '<rect x="24" y="83" width="13" height="13" rx="4" fill="#4e9cff"/><text class="sub" x="45" y="95">Model release</text>',
 '<polygon points="'+star(220,89)+'" fill="#efae32" stroke="#ffe4a4"/><text class="sub" x="243" y="95">Platform milestone</text>'];
 let y=head;
 for(const block of blocks){
  out.push('<rect x="10" y="'+y+'" width="'+(W-20)+'" height="'+(block.height-8)+'" rx="12" fill="#122035" stroke="#324b68"/>');
  out.push('<text class="year" x="25" y="'+(y+33)+'">'+block.year+'</text>');
  for(let q=1;q<=4;q++){const x=left+(q-1)*quarterWidth;
   out.push('<rect x="'+x+'" y="'+(y+9)+'" width="'+(quarterWidth-7)+'" height="34" rx="6" fill="#233953"/><text class="q" x="'+(x+quarterWidth/2-3)+'" y="'+(y+31)+'" text-anchor="middle">Q'+q+'</text>');
  }
  y+=51;
  for(const row of block.rows){
   const color=COLORS[row.name],h=row.height;
   out.push((showProviderLogos?logo(row.name,20,y+3,21):'')+'<text class="lab" x="'+(showProviderLogos?47:23)+'" y="'+(y+22)+'">'+esc(row.name)+'</text>');
   out.push('<line x1="'+left+'" x2="'+(W-28)+'" y1="'+(y+h-3)+'" y2="'+(y+h-3)+'" stroke="'+color+'" stroke-opacity=".27"/>');
   for(let q=1;q<=4;q++){
    row.qs[q-1].forEach((item,i)=>{
     const x=left+(q-1)*quarterWidth+(i%columns)*boxWidth+6,yy=y+Math.floor(i/columns)*53+2,mx=x+boxWidth/2-6;
     const milestone=item.kind==='milestone',date=esc(item.date),name=esc(item.name);
     let shape;
     if(milestone)shape='<polygon class="star" points="'+star(x+17,yy+17)+'" fill="#efae32" stroke="#ffe4a4" stroke-width="1.5"/><text class="name" x="'+(x+37)+'" y="'+(yy+19)+'">'+esc(trim(item.name,Math.max(10,Math.floor((boxWidth-44)/7))))+'</text>';
     else shape='<rect class="pill" x="'+x+'" y="'+yy+'" width="'+(boxWidth-12)+'" height="30" rx="8" fill="'+color+'" fill-opacity=".2" stroke="'+color+'" stroke-width="1.5" '+(['restricted','mixed'].includes(item.access)?'stroke-dasharray="4 3"':'')+'/><text class="name" text-anchor="middle" x="'+mx+'" y="'+(yy+19)+'">'+esc(trim(item.name,Math.floor((boxWidth-17)/7)))+'</text>';
     const markup=shape+'<text class="date" x="'+mx+'" y="'+(yy+44)+'" text-anchor="middle">'+date+'</text>';
     const u=safeUrl(item.url);
     out.push(u?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer" aria-label="Official source for '+name+'"><title>'+name+' · '+date+'</title>'+markup+'</a>':'<g><title>'+name+' · '+date+'</title>'+markup+'</g>');
    });
   }
   y+=h;
  }
  y+=block.height-(51+block.rows.reduce((n,r)=>n+r.height,0));
 }
 out.push('<text class="sub" x="24" y="'+(H-19)+'">Same canonical dataset · bounded width · per-quarter wrapping · month-only date precision retained</text></svg>');
 return out.join('');
}

// Adaptive layouts are enabled from graphic v2.8.0 onward. Earlier archives
// retain the original fixed-width renderer and remain reproducible.
function adaptiveEnabled(version){
 const parts=String(version||'').split('.').map(Number);
 return parts.length===3&&parts.every(Number.isFinite)&&(parts[0]>2||(parts[0]===2&&parts[1]>=8));
}
function labelWidth(item,showAvailability=false){
 // Predict Arial Bold glyph advances. Dates need their own minimum footprint.
 // Keep generous padding rather than visually truncating model identifiers.
 let units=0;
 for(const ch of item.name){
  if('ilI1.,:;!| '.includes(ch))units+=3.8;
  else if('MW@#%&'.includes(ch))units+=10.7;
  else if(/[A-Z0-9]/.test(ch))units+=8.2;
  else units+=7.1;
 }
 if(showAvailability&&observation(item))units+=12;
 const minimum=item.date.length===10?88:74;
 return Math.max(minimum,Math.ceil(units)+(item.kind==='milestone'?51:20));
}
function pack(items,width,measureLabel=labelWidth){
 const placements=[],max=width-12,gap=7,step=54;
 let x=0,line=0;
 for(const item of items){
  const itemWidth=measureLabel(item);
  if(itemWidth>max)throw Error('Item label needs more width than its quarter: '+item.name);
  if(x>0&&x+gap+itemWidth>max){line++;x=0;}
  else if(x>0)x+=gap;
  placements.push({item,x,width:itemWidth,line});
  x+=itemWidth;
 }
 return {placements,height:Math.max(67,(line+1)*step+8)};
}
function adaptiveRender(items,opt={}){
 const mode=opt.mode||'compact',isHighlights=mode==='highlights',isProvider=mode==='provider',isYear=mode==='year';
 const showAvailability=(opt.showAvailability??availabilityEnabled(opt.version))&&items.some(i=>observation(i));
 const measureLabel=item=>labelWidth(item,showAvailability);
 const years=[...new Set(items.map(i=>i.date.slice(0,4)))].sort();
 const rowsByYear=years.map(year=>{
  const labs=LABS.filter(l=>items.some(e=>e.date.startsWith(year)&&e.platform===l));
  const labsData=labs.map(name=>({name,qs:[1,2,3,4].map(q=>items.filter(e=>e.date.startsWith(year)&&e.platform===name&&qtr(e.date)===q))}));
  // Each year independently sizes its quarters. Blank/low-density periods
  // never inherit the dimensions of a crowded quarter or another year.
  const widths=[0,1,2,3].map(i=>{
   const groups=labsData.map(r=>r.qs[i]),minimum=Math.max(106,...groups.flatMap(g=>g.map(measureLabel)).map(v=>v+12));
   const densest=Math.max(0,...groups.map(g=>g.reduce((sum,e)=>sum+measureLabel(e)+7,0)));
   // Only dense quarters are allowed to approach the cap.
   return Math.max(minimum,Math.min(570,densest+12));
  });
  const rows=labsData.map(r=>{
   const qs=r.qs.map((g,i)=>pack(g,widths[i],measureLabel));
   return {name:r.name,qs,height:Math.max(...qs.map(q=>q.height))};
  });
  return {year,widths,rows,height:82+rows.reduce((total,r)=>total+r.height,0)+22};
 });
 const left=215,header=124,maxQuarterTotal=Math.max(0,...rowsByYear.map(y=>y.widths.reduce((a,b)=>a+b,0)));
 const W=left+maxQuarterTotal+32,H=header+rowsByYear.reduce((a,b)=>a+b.height,0)+45;
 const modelCount=items.filter(e=>e.kind==='model').length,marks=items.length-modelCount;
 const title=isProvider?'AI Timeline — '+(opt.label||'Provider'):isYear?'AI Timeline — '+(opt.label||'Year'):isHighlights?'AI Timeline — Major Highlights':'AI Timeline — Complete Year-Stacked Reference';
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(title)+'">',
 '<rect width="'+W+'" height="'+H+'" fill="#091321"/>',
 '<style>text{font-family:Arial,Helvetica,sans-serif;fill:#f2f7ff}.head{font-size:27px;font-weight:700}.sub{font-size:14px;fill:#b7c9dc}.year{font-size:23px;font-weight:700}.lab{font-size:15px;font-weight:700}.q{font-size:15px;font-weight:700}.name{font-size:12px;font-weight:700}.date{font-size:11px;fill:#c5d6eb}a:hover rect.pill,a:focus rect.pill{stroke-width:3;fill-opacity:.45}a:hover polygon.star,a:focus polygon.star{stroke:#fff;stroke-width:3}</style>',
 '<text class="head" x="22" y="40">'+esc(title)+'</text>',
 '<text class="sub" x="23" y="66">'+modelCount+' model releases · '+marks+' platform milestones · generated v'+esc(opt.version||'preview')+'</text>',
 '<rect x="24" y="83" width="13" height="13" rx="4" fill="#4e9cff"/><text class="sub" x="45" y="95">Model release</text>',
 '<polygon points="'+star(220,89)+'" fill="#efae32" stroke="#ffe4a4"/><text class="sub" x="243" y="95">Platform milestone</text>'];
 if(showAvailability)out.push('<text class="sub" x="24" y="113"><tspan fill="#79e4a1" font-weight="700">*</tspan> Last confirmed available (account/plan-specific) · no mark = unconfirmed</text>');
 const logosVisible=true;
 let y=header;
 for(const block of rowsByYear){
  out.push('<rect x="10" y="'+y+'" width="'+(W-20)+'" height="'+(block.height-8)+'" rx="12" fill="#122035" stroke="#324b68"/>');
  out.push('<text class="year" x="25" y="'+(y+33)+'">'+esc(block.year)+'</text>');
  let start=left;
  for(let i=0;i<4;i++){
   const w=block.widths[i];
   out.push('<rect x="'+start+'" y="'+(y+9)+'" width="'+(w-5)+'" height="34" rx="6" fill="#233953"/>');
   out.push('<text class="q" x="'+(start+(w-5)/2)+'" y="'+(y+31)+'" text-anchor="middle">Q'+(i+1)+'</text>');
   start+=w;
  }
  y+=51;
  for(const row of block.rows){
   const c=COLORS[row.name];
   out.push((logosVisible?logo(row.name,20,y+3,21):'')+'<text class="lab" x="47" y="'+(y+22)+'">'+esc(row.name)+'</text>');
   out.push('<line x1="'+left+'" x2="'+(W-27)+'" y1="'+(y+row.height-3)+'" y2="'+(y+row.height-3)+'" stroke="'+c+'" stroke-opacity=".27"/>');
   let quarterX=left;
   for(let q=0;q<4;q++){
    for(const placed of row.qs[q].placements){
     const item=placed.item,x=quarterX+6+placed.x,yy=y+placed.line*54+2,w=placed.width,milestone=item.kind==='milestone';
     const date=esc(item.date),name=esc(item.name);
     const availability=showAvailability?observation(item):'';
     const availableMark=availability?'<tspan class="availability-mark" font-size="13" font-weight="700" baseline-shift="super" fill="#79e4a1"> *</tspan>':'';
     const art=milestone
       ?'<polygon class="star" points="'+star(x+15,yy+16)+'" fill="#efae32" stroke="#ffe4a4" stroke-width="1.5"/><text class="name" x="'+(x+37)+'" y="'+(yy+19)+'">'+name+'</text>'
       :'<rect class="pill" x="'+x+'" y="'+yy+'" width="'+w+'" height="30" rx="8" fill="'+c+'" fill-opacity=".2" stroke="'+c+'" stroke-width="1.5" '+(['restricted','mixed'].includes(item.access)?'stroke-dasharray="4 3"':'')+'/>'+'<text class="name" x="'+(x+w/2)+'" y="'+(yy+19)+'" text-anchor="middle">'+name+availableMark+'</text>';
     const body=art+'<text class="date" x="'+(x+w/2)+'" y="'+(yy+44)+'" text-anchor="middle">'+date+'</text>';
     const src=safeUrl(item.url);
     out.push(src?'<a href="'+esc(src)+'" target="_blank" rel="noopener noreferrer" aria-label="Official source for '+name+(availability?'; '+esc(availability):'')+'"><title>'+name+' · '+date+(availability?' · '+esc(availability):'')+'</title>'+body+'</a>':'<g><title>'+name+' · '+date+(availability?' · '+esc(availability):'')+'</title>'+body+'</g>');
    }
    quarterX+=block.widths[q];
   }
   y+=row.height;
  }
  y+=block.height-(51+block.rows.reduce((n,r)=>n+r.height,0));
 }
 out.push('<text class="sub" x="24" y="'+(H-19)+'">Independent capsule widths · quarter-specific packing · clickable official sources · original date precision</text></svg>');
 return out.join('');
}
function render(items,opt={}){
 return adaptiveEnabled(opt.version)?adaptiveRender(items,opt):legacyRender(items,opt);
}

if(typeof module!=='undefined'&&module.exports)module.exports={entries,highlights,render,availabilityEnabled};
else if(typeof window!=='undefined')window.timelineVariants={entries,highlights,render};
