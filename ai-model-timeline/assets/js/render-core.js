// A dated availability observation is separate from the original release and access tier.
const modelAvailabilityDescription=m=>{
  const a=m?.availability_observation;
  if(m?.isMilestone||a?.status!=='available'||typeof a.checked_on!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(a.checked_on)||typeof a.channel!=='string'||!a.channel.trim()||!['account','provider'].includes(a.scope))return '';
  const plan=typeof a.plan==='string'&&a.plan.trim()?a.plan+' plan; ':'';
  const mode=typeof a.mode==='string'&&a.mode.trim()?a.mode+'; ':'';
  return 'Last confirmed available: '+a.checked_on+' via '+a.channel+' ('+plan+mode+(a.scope==='account'?'account-specific observation':'provider-reported availability')+').';
};
// Published graphics before v2.10.1 deliberately omit availability marks.
const availabilityGraphicEnabled=version=>{
  const [major,minor,patch]=String(version||'').split('.').map(Number);
  return /^\d+\.\d+\.\d+$/.test(version||'')&&(major>2||(major===2&&(minor>10||(minor===10&&patch>=1))));
};
// From v2.10.2, permanent full-width graphics include milestones and source links.
const completeGraphicEnabled=version=>{
  const [major,minor,patch]=String(version||'').split('.').map(Number);
  return /^\d+\.\d+\.\d+$/.test(version||'')&&(major>2||(major===2&&(minor>10||(minor===10&&patch>=2))));
};
// The browser and release scripts must use exactly the same timeline entries.
const timelineEntries=(models,milestones=[])=>[...models,...milestones.map(m=>({
  id:m.id,platform:m.platform,model:m.title,release_date:m.date,status:'milestone',
  access:'public',source_url:m.url,date_precision:'day',source_scope:'platform_milestone',
  description:m.description,isMilestone:true
}))].sort((a,b)=>a.release_date.localeCompare(b.release_date)||a.platform.localeCompare(b.platform)||a.model.localeCompare(b.model));
const renderTimelineSvg=function renderSvg(models, meta={version:'1.0.0',created:'2026-11-23'}, collapsedYears=new Set(), _measureLabel, hiddenPlatforms=new Set(), linkModels=false,showAvailability=availabilityGraphicEnabled(meta.version)){
  const palette={"OpenAI":"#12c889","Anthropic":"#ff9852","Google DeepMind":"#4e9cff","xAI":"#bc63ff","Meta":"#42bcff","Mistral":"#ffba47","DeepSeek":"#6795ff","Microsoft AI / MAI":"#bd78f8","Moonshot AI / Kimi":"#42dfdb","Z.ai":"#e9be63"};
  // Legacy archived graphics remain identical; logos first publish with graphic v2.5.0.
  const showProviderLogos=/^\d+\.\d+\.\d+$/.test(meta.version||'')&&(Number((meta.version||'0').split('.')[0])>2||(Number((meta.version||'0').split('.')[0])===2&&Number((meta.version||'0').split('.')[1])>=5));
  const logo=typeof renderProviderLogo==='function'?renderProviderLogo:(typeof require==='function'?require('./provider-logos.js'):()=> '');
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
  const labs=Object.keys(palette).filter(platform=>!hiddenPlatforms.has(platform)&&(platform!=='Z.ai'||models.some(m=>m.platform==='Z.ai')));
  const lastYear=Math.max(2026,...models.map(m=>Number(m.release_date.slice(0,4))));
  const ys=Array.from({length:lastYear-2023+1},(_,i)=>2023+i).filter(year=>!collapsedYears.has(year));
  const qKeys=ys.flatMap(y=>[1,2,3,4].map(q=>`${y}-Q${q}`));
  const quarter=m=>`${m.release_date.slice(0,4)}-Q${Math.floor((Number(m.release_date.slice(5,7))-1)/3)+1}`;
  const groups=Object.fromEntries(labs.map(lab=>[lab,Object.fromEntries(qKeys.map(q=>[
    q,models.filter(m=>m.platform===lab&&quarter(m)===q).sort((a,b)=>a.release_date.localeCompare(b.release_date)||a.model.localeCompare(b.model))
  ]))]));
  // Reserve space for the star and gap before sizing each milestone.
  const milestoneInset=25;
  const milestoneLabels=new Map();
  // Arial Bold advances for printable ASCII in 2048 units per em.
  // Use the same metrics in browsers and headless image generation.
  const advances=[
    569,682,971,1139,1139,1821,1479,487,682,682,797,1196,569,682,569,569,
    1139,1139,1139,1139,1139,1139,1139,1139,1139,1139,682,682,1196,1196,1196,1251,
    1997,1479,1479,1479,1479,1366,1251,1593,1479,569,1139,1479,1251,1706,1479,1593,
    1366,1593,1479,1366,1251,1479,1366,1933,1366,1366,1251,682,569,682,1196,1139,
    682,1139,1251,1139,1251,1139,682,1251,1251,569,569,1139,569,1821,1251,1251,
    1251,1251,797,1139,682,1251,1139,1593,1139,1139,1024,797,573,797,1196
  ];
  const measure=text=>Array.from(text).reduce((sum,ch)=>sum+(advances[ch.codePointAt(0)-32]??2048),0)*12.5/2048;
  function labelWidth(m){
    if(!m?.isMilestone)return measure(m?.model??'')+(showAvailability&&modelAvailabilityDescription(m)?measure(' *')+4:0);
    const width=text=>measure(text)*11/12.5;
    let lines=[m.model], widest=width(m.model);
    if(widest+milestoneInset>78){
      const words=m.model.split(/\s+/);
      for(let i=1;i<words.length;i++){
        const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
        const size=Math.max(...pair.map(width));
        if(size<widest){lines=pair;widest=size;}
      }
    }
    milestoneLabels.set(m,lines);
    return milestoneInset+widest;
  }
  const slots=new Map();
  const widths={};
  for(const q of qKeys){
    widths[q]=101;
    for(const lab of labs){
      let offset=5;
      for(const m of groups[lab][q]){
        // Keep enough room for a full date under even the shortest label.
        const width=Math.ceil(Math.max(78,labelWidth(m))+12);
        slots.set(m,{offset,width});
        offset+=width+6;
      }
      widths[q]=Math.max(widths[q],offset);
    }
  }
  const starts={};let xx=208;for(const q of qKeys){starts[q]=xx;xx+=widths[q];}
  const W=xx+34,rowH=100,top=150,H=top+labs.length*rowH+86;
  const complete=completeGraphicEnabled(meta.version);
  const shown=models.filter(m=>labs.includes(m.platform)&&ys.includes(Number(m.release_date.slice(0,4))));
  const milestoneCount=shown.filter(m=>m.isMilestone).length;
  const viewH=H+(showAvailability?16:0);
  const star=(cx,cy,r)=>Array.from({length:10},(_,i)=>{const angle=-Math.PI/2+i*Math.PI/5, radius=i%2?r:r*.45;return `${cx+Math.cos(angle)*radius},${cy+Math.sin(angle)*radius}`;}).join(' ');
  const line=[];
  line.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${viewH}" viewBox="0 0 ${W} ${viewH}" role="img" aria-label="AI model release timeline, 2023 through ${lastYear}"><rect width="${W}" height="${viewH}" fill="#091321"/><style>text{font-family:Arial,Helvetica,sans-serif;fill:#f5f8fd}.h{font-size:31px;font-weight:700}.sub{font-size:16px;fill:#a5b7cd}.lab{font-size:17px;font-weight:700}.yr{font-size:20px;font-weight:700}.qt{font-size:13px;fill:#eaf4ff}.model{font-size:12.5px;font-weight:700}.date{font-size:12px;fill:#c6d2df}.leg{font-size:12.5px;fill:#cbd9e8}</style>`);
  line.push(`<text x="24" y="43" class="h">Frontier AI Model Release Timeline</text><text x="25" y="69" class="sub">${complete?(shown.length-milestoneCount)+' model releases • '+milestoneCount+' platform milestones':'Single-source verified model inventory'} • 2023–${lastYear} • v${esc(meta.version)} • ${esc(meta.created)}</text>`);
  const yearColors={"2023":"#1364c7","2024":"#067d63","2025":"#b76b20","2026":"#5935ae"};
  for(const y of ys){const xs=starts[`${y}-Q1`], total=[1,2,3,4].reduce((a,q)=>a+widths[`${y}-Q${q}`],0);line.push(`<rect x="${xs}" y="86" width="${total}" height="34" fill="${yearColors[y]||'#245b76'}"/><text class="yr" x="${xs+total/2}" y="109" text-anchor="middle">${y}</text>`);}
  for(const q of qKeys){const xs=starts[q];line.push(`<line x1="${xs}" y1="120" x2="${xs}" y2="${H-45}" stroke="#294158" stroke-width="1"/><text x="${xs+widths[q]/2}" y="138" text-anchor="middle" class="qt">${q.slice(-2)}</text>`);}
  line.push(`<line x1="${W-34}" y1="120" x2="${W-34}" y2="${H-45}" stroke="#294158"/>`);
  labs.forEach((lab,i)=>{const y=top+i*rowH, c=palette[lab];line.push(`${showProviderLogos?logo(lab,12,y+5,22):''}<text x="${showProviderLogos?40:14}" y="${y+27}" class="lab">${esc(lab)}</text><line x1="205" y1="${y+58}" x2="${W-34}" y2="${y+58}" stroke="${c}" opacity=".6" stroke-width="2"/>`);
    for(const q of qKeys){
      groups[lab][q].forEach(m=>{const slot=slots.get(m),x=starts[q]+slot.offset,pillW=slot.width,py=y+13; const dash=m.access==="restricted"||m.access==="mixed"?'stroke-dasharray="5 3"':'';
        const title=milestoneLabels.get(m)?.map((text,k,lines)=>`<text x="${x+milestoneInset}" y="${py+(lines.length===1?24:17+13*k)}" font-size="11" font-weight="700">${esc(text)}</text>`).join('');
        const availability=showAvailability?modelAvailabilityDescription(m):'';
        const availableMark=availability?'<tspan class="availability-mark" font-size="13" font-weight="700" baseline-shift="super" fill="#79e4a1">'+(linkModels?'':'<title>'+esc(availability)+'</title>')+' *</tspan>':'';
        const pill=m.isMilestone?`<polygon class="milestone-marker" data-milestone-id="${esc(m.id)}" points="${star(x+11,py+20,8)}" fill="#efae32" stroke="#ffe4a4" stroke-width="1.4"/>${title}<text x="${x+pillW/2}" y="${py+76}" text-anchor="middle" class="date">${esc(m.release_date)}</text>`:`<rect x="${x}" y="${py}" rx="9" width="${pillW}" height="39" fill="${c}" fill-opacity=".2" stroke="${c}" stroke-width="1.7" ${dash}/><text x="${x+pillW/2}" y="${py+24}" text-anchor="middle" class="model">${esc(m.model)}${availableMark}</text><text x="${x+pillW/2}" y="${py+76}" text-anchor="middle" class="date">${esc(m.release_date)}</text>`;
        const url=String(m.source_url||'');
        line.push(linkModels&&/^https:\/\//i.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Source for ${esc(m.model)}${availability?'; '+esc(availability):''}" class="model-link">${availability?'<title>'+esc(availability)+'</title>':''}${pill}</a>`:pill);
      });
    }
  });
    line.push(`<text x="24" y="${H-35}" class="leg">Solid = documented public release    Dashed = restricted or mixed access${complete?'    ★ = platform milestone':''}<tspan x="24" dy="16">Month-only dates are intentionally not assigned an invented day.</tspan>${showAvailability?'<tspan x="24" dy="16">* = last confirmed available (account/plan-specific); no * = not confirmed.</tspan>':''}</text></svg>`);
  return line.join("");
};
if(typeof module!=='undefined'&&module.exports){module.exports=renderTimelineSvg;module.exports.modelAvailabilityDescription=modelAvailabilityDescription;module.exports.availabilityGraphicEnabled=availabilityGraphicEnabled;module.exports.completeGraphicEnabled=completeGraphicEnabled;module.exports.timelineEntries=timelineEntries;}
else if(typeof window!=='undefined'){window.renderTimelineSvg=renderTimelineSvg;}
