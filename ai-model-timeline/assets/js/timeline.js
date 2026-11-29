/* AI Model Timeline: independent project and graphic versions */
const safe=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dl=(blob,name)=>{const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);};
(async()=>{try{
const r=await fetch('data/models.json',{cache:'no-store'});if(!r.ok)throw new Error('Data unavailable');const d=await r.json();const ms=[...d.models].sort((a,b)=>a.release_date.localeCompare(b.release_date)||a.platform.localeCompare(b.platform)||a.model.localeCompare(b.model));
const table=document.querySelector('#modelRows');
const tableEl=table.closest('table');
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
let sort={key:'release_date',direction:'asc'};
const hiddenPlatforms=new Set();
const filteredModels=()=>ms.filter(m=>!hiddenPlatforms.has(m.platform));
const validSourceUrl=url=>typeof url==='string'&&/^https:\/\//i.test(url);
const sourceDescription=m=>m.source_scope==='model_announcement'?'Release announcement':m.source_scope==='official_model_repository'?'Model repository':'Provider documentation';
const sortedRows=()=>filteredModels().sort((a,b)=>{
 const av=String(a[sort.key]??''),bv=String(b[sort.key]??'');
 // ISO-style YYYY-MM and YYYY-MM-DD sort in proper chronological order.
 const primary=sort.key==='release_date'?av.localeCompare(bv):collator.compare(av,bv);
 const tie=a.release_date.localeCompare(b.release_date)||collator.compare(a.platform,b.platform)||collator.compare(a.model,b.model);
 return (sort.direction==='asc'?1:-1)*primary||tie;
});
const drawRows=()=>{
 table.innerHTML=sortedRows().map(m=>'<tr><td>'+safe(m.release_date)+'</td><td>'+safe(m.platform)+'</td><td>'+(validSourceUrl(m.source_url)?'<a class="model-source-link" target="_blank" rel="noopener noreferrer" href="'+safe(m.source_url)+'" title="Open '+safe(sourceDescription(m))+'">'+safe(m.model)+' <span aria-hidden="true">↗</span></a>':safe(m.model))+'</td><td>'+safe(m.status)+'</td><td>'+safe(m.access)+'</td><td>'+(validSourceUrl(m.source_url)?'<a target="_blank" rel="noopener noreferrer" href="'+safe(m.source_url)+'" title="'+safe(m.source_url)+'">'+safe(sourceDescription(m))+'</a>':'Source unavailable')+'</td></tr>').join('');
 tableEl.querySelectorAll('thead th').forEach(th=>{
  const btn=th.querySelector('.sort-header'),active=btn?.dataset.sort===sort.key;
  th.setAttribute('aria-sort',active?(sort.direction==='asc'?'ascending':'descending'):'none');
  const arrow=btn?.querySelector('.sort-arrow');if(arrow)arrow.textContent=active?(sort.direction==='asc'?'▲':'▼'):'↕';
 });
};
tableEl.querySelectorAll('.sort-header').forEach(btn=>btn.addEventListener('click',()=>{
 const key=btn.dataset.sort;
 sort={key,direction:sort.key===key&&sort.direction==='asc'?'desc':'asc'};
 drawRows();
}));
drawRows();
const graphicVersion=d.graphic_version||d.project_version;
const graphicDate=d.graphic_created||d.updated;
const timeline=document.querySelector('#timeline');
const yearControls=document.querySelector('#timelineYears');
const platformControls=document.querySelector('#timelinePlatforms');
const currentDownloads=[['svg',document.querySelector('#svgBtn')],['png',document.querySelector('#pngBtn')]];
const collapsedYears=new Set();
const graphicMeta={version:graphicVersion,created:graphicDate};
const labelMetrics=document.createElement('canvas').getContext('2d');
if(labelMetrics)labelMetrics.font='bold 12.5px Arial, Helvetica, sans-serif';
const measureLabel=labelMetrics ? label=>labelMetrics.measureText(label).width : undefined;
const drawTimeline=()=>{
 const allCollapsed=collapsedYears.size>0 && collapsedYears.size===yearControls.childElementCount;
 const visible=filteredModels();
 const allPlatformsHidden=visible.length===0;
 const noGraphic=allCollapsed||allPlatformsHidden;
 timeline.innerHTML=noGraphic
  ? '<p class="empty">'+(allPlatformsHidden?'All platforms are hidden. Select a platform to show its models.':'All years are collapsed. Select a year to expand it.')+'</p>'
  : renderTimelineSvg(ms,graphicMeta,collapsedYears,measureLabel,hiddenPlatforms,true);
 document.querySelector('#count').textContent=visible.length+' of '+ms.length+' named model milestones shown';
 for(const [,button] of currentDownloads)button.disabled=noGraphic||button.hasAttribute('aria-busy');
};
const platforms=[...new Set(ms.map(m=>m.platform))].sort((a,b)=>collator.compare(a,b));
for(const platform of platforms){
 const button=document.createElement('button');
 button.type='button';
 button.textContent='Hide '+platform;
 button.setAttribute('aria-pressed','true');
 button.setAttribute('aria-controls','timeline modelRows');
 button.addEventListener('click',()=>{
  if(hiddenPlatforms.has(platform))hiddenPlatforms.delete(platform);
  else hiddenPlatforms.add(platform);
  const visible=!hiddenPlatforms.has(platform);
  button.setAttribute('aria-pressed',String(visible));
  button.textContent=(visible?'Hide ':'Show ')+platform;
  drawRows();drawTimeline();
 });
 platformControls.append(button);
}
drawTimeline();
for(const label of timeline.querySelectorAll('.yr')){
 const year=Number(label.textContent);
 const button=document.createElement('button');
 button.type='button';
 button.textContent='Hide '+year;
 button.setAttribute('aria-controls','timeline');
 button.setAttribute('aria-expanded','true');
 button.addEventListener('click',()=>{
  const expanded=collapsedYears.delete(year);
  if(!expanded)collapsedYears.add(year);
  button.setAttribute('aria-expanded',String(expanded));
  button.textContent=(expanded?'Hide ':'Show ')+year;
  drawTimeline();
 });
 yearControls.append(button);
}

for(const [format,button] of currentDownloads)button.onclick=()=>{
 const svg=timeline.querySelector('svg');
 if(!svg)return;
 const source=new XMLSerializer().serializeToString(svg);
 const base='ai-model-timeline-current-v'+d.project_version+'-'+d.updated;
 downloadGraphic(()=>source,base,format,button,()=>Boolean(timeline.querySelector('svg')));
};
}catch(err){document.querySelector('#timeline').textContent='Unable to load release data: '+err.message;}})();
fetch('archive/manifest.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
const history=document.querySelector('#history');if(!history)return;
const safeText=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
history.innerHTML=(data.releases||[]).map(r=>'<article class="history-item"><strong>Graphic v'+safeText(r.version)+'</strong> · '+safeText(r.created)+' · '+safeText(r.models)+' models<p>'+safeText(r.reason)+'</p><div class="history-actions"><button type="button" class="archive-download" data-version="'+safeText(r.version)+'" data-format="svg">Download SVG</button><button type="button" class="archive-download" data-version="'+safeText(r.version)+'" data-format="png">Download PNG</button><a href="'+encodeURI(r.dataset)+'">JSON snapshot</a></div></article>').join('');
history.addEventListener('click',event=>{const button=event.target.closest('.archive-download');if(!button)return;const release=(data.releases||[]).find(r=>r.version===button.dataset.version);if(release)downloadGraphic(()=>getArchiveSvg(release),'ai-model-timeline-v'+release.version+'-'+release.created,button.dataset.format,button);});
}).catch(()=>{});

/**
 * Download the immutable SVG bytes from archive/; PNG is converted from
 * those archived SVG bytes only. Neither operation writes to the repository.
 */
const getArchiveSvg=async release=>{
 if(!/^archive\/v\d+\.\d+\.\d+\/ai-model-timeline-v\d+\.\d+\.\d+-\d{4}-\d{2}-\d{2}\.svg$/.test(release.graphic))throw Error('Invalid archive path');
 const response=await fetch(release.graphic,{cache:'no-store'});
 if(!response.ok)throw Error('Archived graphic could not be loaded');
 return response.text();
};
async function downloadGraphic(loadSource,base,format,button,isAvailable=()=>true){
 const prior=button.textContent;
 button.disabled=true;
 button.setAttribute('aria-busy','true');
 button.textContent='Preparing '+format.toUpperCase()+'…';
 try{
  const source=await loadSource();
  if(format==='svg'){
   dl(new Blob([source],{type:'image/svg+xml;charset=utf-8'}),base+'.svg');
  }else if(format==='png'){
   const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));
   try{
    const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Cannot render SVG'));img.src=url;});
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('PNG rendering unavailable');
    ctx.drawImage(image,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('PNG conversion failed');
    dl(blob,base+'.png');
   }finally{URL.revokeObjectURL(url);}
  }else throw Error('Unsupported download format');
 }catch(error){alert('Download failed: '+error.message);}
 finally{
  button.removeAttribute('aria-busy');
  button.disabled=!isAvailable();
  button.textContent=prior;
 }
}
