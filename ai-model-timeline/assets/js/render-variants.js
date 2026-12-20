'use strict';
const COLORS={'OpenAI':'#13c78b','Anthropic':'#ff9852','Google DeepMind':'#4e9cff','xAI':'#bc63ff','Meta':'#42bcff','Mistral':'#ffba47','DeepSeek':'#6795ff','Microsoft AI / MAI':'#bd78f8','Moonshot AI / Kimi':'#42dfdb','Z.ai':'#e9be63'};
const LABS=Object.keys(COLORS);
const logo=typeof renderProviderLogo==='function'?renderProviderLogo:(typeof require==='function'?require('./provider-logos.js'):()=> '');

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const safeUrl=s=>typeof s==='string'&&/^https:\/\/[^\s"'<>]+$/.test(s)?s:null;
const qtr=s=>Math.ceil(Number(s.slice(5,7))/3);
const entries=(models,milestones)=>[
 ...models.map(m=>({id:m.id,platform:m.platform,name:m.model,date:m.release_date,url:m.source_url,kind:'model',access:m.access})),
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
function render(items,opt={}){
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
if(typeof module!=='undefined'&&module.exports)module.exports={entries,highlights,render};
else if(typeof window!=='undefined')window.timelineVariants={entries,highlights,render};
