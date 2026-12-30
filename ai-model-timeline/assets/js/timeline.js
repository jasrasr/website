/* AI Model Timeline: independent project and graphic versions */
const safe=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dl=(blob,name)=>{const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);};
(async()=>{try{
const [modelResponse,milestoneResponse]=await Promise.all([fetch('data/models.json',{cache:'no-store'}),fetch('data/milestones.json',{cache:'no-store'})]);if(!modelResponse.ok||!milestoneResponse.ok)throw new Error('Data unavailable');const d=await modelResponse.json();const milestoneData=await milestoneResponse.json();renderTimelineSummary(document.querySelector('#overallStatus'),summarizeTimeline(d.models,milestoneData.milestones||[]));const ms=[...d.models,...(milestoneData.milestones||[]).map(m=>({id:m.id,platform:m.platform,model:m.title,release_date:m.date,status:'milestone',access:'public',source_url:m.url,date_precision:'day',source_scope:'platform_milestone',description:m.description,isMilestone:true}))].sort((a,b)=>a.release_date.localeCompare(b.release_date)||a.platform.localeCompare(b.platform)||a.model.localeCompare(b.model));
// A concise, visible summary of the dated account/plan evidence (also readable on touch screens).
const observedAvailability=[...new Set(d.models.filter(m=>modelAvailabilityDescription(m)).map(m=>{
 const a=m.availability_observation;return a.channel+(a.plan?' '+a.plan:'')+(a.mode?' — '+a.mode:'')+' ('+a.checked_on+')';
}))].sort();
const availabilitySummary=document.querySelector('#availabilitySummary');
if(availabilitySummary&&observedAvailability.length)availabilitySummary.textContent='Recorded confirmations: '+observedAvailability.join('; ')+'.';
const table=document.querySelector('#modelRows');
const tableEl=table.closest('table');
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
let sort={key:'release_date',direction:'asc'};
const hiddenPlatforms=new Set();
const collapsedYears=new Set();
const filteredModels=()=>ms.filter(m=>!hiddenPlatforms.has(m.platform)&&!collapsedYears.has(Number(m.release_date.slice(0,4))));
const validSourceUrl=url=>typeof url==='string'&&/^https:\/\//i.test(url);
const sourceDescription=m=>m.source_scope==='model_announcement'?'Release announcement':m.source_scope==='official_model_repository'?'Model repository':m.source_scope==='platform_milestone'?'Platform milestone':'Provider documentation';
const sortedRows=()=>filteredModels().sort((a,b)=>{
 const av=String(a[sort.key]??''),bv=String(b[sort.key]??'');
 // ISO-style YYYY-MM and YYYY-MM-DD sort in proper chronological order.
 const primary=sort.key==='release_date'?av.localeCompare(bv):collator.compare(av,bv);
 const tie=a.release_date.localeCompare(b.release_date)||collator.compare(a.platform,b.platform)||collator.compare(a.model,b.model);
 return (sort.direction==='asc'?1:-1)*primary||tie;
});
const drawRows=()=>{
 const rows=sortedRows();
 table.innerHTML=rows.length?rows.map(m=>{
  const availability=modelAvailabilityDescription(m);
  const availabilityMark=availability?'<sup class="availability-mark" title="'+safe(availability)+'"><span aria-hidden="true">*</span><span class="availability-sr-only">'+safe(availability)+'</span></sup>':'';
  const name=(m.isMilestone?'★ ':'')+safe(m.model)+availabilityMark;
  const source=validSourceUrl(m.source_url)?'<a class="model-source-link" target="_blank" rel="noopener noreferrer" href="'+safe(m.source_url)+'" title="Open '+safe(sourceDescription(m))+'">'+name+' <span aria-hidden="true">↗</span></a>':name;
  const access=m.access==='restricted'||m.access==='mixed'?'<span class="access-label" title="Access: '+safe(m.access)+'">'+safe(m.access)+'</span>':'';
  return '<tr><td>'+safe(m.release_date)+'</td><td>'+safe(m.platform)+'</td><td>'+source+access+'</td></tr>';
 }).join(''):'<tr><td colspan="3" class="empty">No models match the selected years and platforms.</td></tr>';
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
const graphicMeta={version:graphicVersion,created:graphicDate};
const drawTimeline=()=>{
 const allCollapsed=collapsedYears.size>0 && collapsedYears.size===yearControls.childElementCount;
 const visible=filteredModels();
 const allPlatformsHidden=hiddenPlatforms.size===platforms.length;
 const noGraphic=allCollapsed||allPlatformsHidden||visible.length===0;
 timeline.innerHTML=noGraphic
  ? '<p class="empty">'+(allPlatformsHidden?'All platforms are hidden. Select a platform to show its models.':'All years are collapsed. Select a year to expand it.')+'</p>'
  : renderTimelineSvg(ms,graphicMeta,collapsedYears,undefined,hiddenPlatforms,true,true);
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
  drawRows();drawTimeline();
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
}catch(err){const summary=document.querySelector('#overallStatus');if(summary?.getAttribute('aria-busy')==='true'){summary.setAttribute('aria-busy','false');document.querySelector('#summaryError').hidden=false;}document.querySelector('#timeline').textContent='Unable to load release data: '+err.message;}})();
fetch('archive/manifest.json',{cache:'no-store'}).then(response=>{
 if(!response.ok)throw Error('Archive list unavailable');
 return response.json();
}).then(data=>{
 const select=document.querySelector('#historyVersion'),format=document.querySelector('#historyFormat');
 const button=document.querySelector('#historyDownload'),details=document.querySelector('#historyDetails');
  const releases=(data.releases||[]).filter(r=>/^\d+\.\d+\.\d+$/.test(r.version)&&r.graphic&&r.dataset);
 if(!releases.length){details.textContent='No archived versions available.';return;}
 for(const release of releases){
  const option=document.createElement('option');
  option.value=release.version;
  option.textContent='v'+release.version+' · '+release.created+' · '+release.models+' models';
  select.append(option);
 }
 const chosen=()=>releases.find(r=>r.version===select.value);
 const permalink=document.querySelector('#historyPermalink');
 const showDetails=()=>{const release=chosen();details.textContent=release?release.reason:'';
  if(release&&/^archive\/v\d+\.\d+\.\d+\/ai-model-timeline-v\d+\.\d+\.\d+-\d{4}-\d{2}-\d{2}\.svg$/.test(release.graphic)){
   permalink.href=release.graphic;permalink.hidden=false;
  }else{permalink.removeAttribute('href');permalink.hidden=true;}
 };
 select.addEventListener('change',showDetails);
 showDetails();
 button.disabled=false;
 button.addEventListener('click',()=>{
  const release=chosen();if(!release)return;
  const choice=format.value;
  if(choice==='json'){
   downloadFile(release.dataset,'models-v'+release.version+'-'+release.created+'.json','application/json',button);
  }else{
   downloadGraphic(()=>getArchiveSvg(release),'ai-model-timeline-v'+release.version+'-'+release.created,choice,button);
  }
 });
}).catch(error=>{
 document.querySelector('#historyDetails').textContent='Unable to load historical versions: '+error.message;
});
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
async function downloadFile(file,name,mime,button){
 if(!/^archive\/v\d+\.\d+\.\d+\/models-v\d+\.\d+\.\d+-\d{4}-\d{2}-\d{2}\.json$/.test(file)){
  alert('Invalid archive file');return;
 }
 const prior=button.textContent;button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='Preparing JSON…';
 try{
  const response=await fetch(file,{cache:'no-store'});
  if(!response.ok)throw Error('Archived snapshot unavailable');
  dl(new Blob([await response.text()],{type:mime}),name);
 }catch(error){alert('Download failed: '+error.message);}
 finally{button.textContent=prior;button.disabled=false;button.removeAttribute('aria-busy');}
}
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
