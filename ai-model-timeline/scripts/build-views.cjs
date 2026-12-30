#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {entries,highlights,render,availabilityEnabled}=require('../assets/js/render-variants.js');
const file=p=>path.join(root,p);
const json=p=>JSON.parse(fs.readFileSync(file(p),'utf8'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const write=process.argv.includes('--write');
const version=process.argv.find(x=>x.startsWith('--version='))?.slice(10)||json('data/models.json').project_version;
const date=process.argv.find(x=>x.startsWith('--date='))?.slice(7)||json('data/models.json').updated;
if(!/^\d+\.\d+\.\d+$/.test(version)||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid version or date');
const data=json('data/models.json'),milestones=json('data/milestones.json'),selection=json('data/highlights.json'),manifest=json('data/view-manifest.json');
const all=entries(data.models,milestones.milestones),curated=highlights(all,selection);
if(all.length!==data.models.length+milestones.milestones.length)throw Error('Combined event count mismatch');
if(!manifest.views?.compact||!manifest.views?.highlights)throw Error('View manifest missing');
const outputs={compact:all,highlights:curated};
let changed=manifest.source_model_count!==data.models.length||manifest.source_milestone_count!==milestones.milestones.length;
if(changed&&!write)throw Error('Source count metadata mismatch: run node scripts/build-views.cjs --write');
if(write){manifest.source_model_count=data.models.length;manifest.source_milestone_count=milestones.milestones.length;}
function png(svg){
 const {Resvg}=require('@resvg/resvg-js');
 return new Resvg(svg,{fitTo:{mode:'original'}}).render().asPng();
}
for(const [mode,events] of Object.entries(outputs)){
 const current=manifest.views[mode],currentSource=file(current.latest);
 const expectedOld=fs.existsSync(currentSource)?fs.readFileSync(currentSource,'utf8'):null;
 if(expectedOld===null)throw Error('Missing '+current.latest);
 const previewVersion=/^(?:[3-9]|[1-9][0-9])\.|^2\.(?:[89]|[1-9][0-9])\./.test(version)&&!(/^(?:[3-9]|[1-9][0-9])\.|^2\.(?:[89]|[1-9][0-9])\./.test(current.version))?version:current.version;
 const candidate=render(events,{mode,version:previewVersion,showAvailability:availabilityEnabled(version)});
 const different=(write&&process.argv.includes('--force-variants'))||candidate!==expectedOld;
 if(different&&!write)throw Error(mode+' latest SVG stale: run node scripts/build-views.cjs --write');
 let active=current,svg=expectedOld;
 if(different){
  const archive=mode+'/archive/v'+version+'/ai-model-timeline-'+mode+'-v'+version+'-'+date+'.svg';
  const archivePng=archive.replace(/\.svg$/,'.png');
  if(fs.existsSync(file(archive))||fs.existsSync(file(archivePng)))throw Error('Refusing to overwrite historical '+archive);
  active={version,date,models:events.filter(e=>e.kind==='model').length,milestones:events.filter(e=>e.kind==='milestone').length,width:Number(candidate.match(/width="(\d+)"/)[1]),height:Number(candidate.match(/height="(\d+)"/)[1]),archive,archive_png:archivePng,latest:mode+'/latest.svg',latest_png:mode+'/latest.png'};
  fs.mkdirSync(path.dirname(file(archive)),{recursive:true});
  const releasedSvg=render(events,{mode,version});
  fs.writeFileSync(file(archive),releasedSvg);
  fs.writeFileSync(file(active.latest),releasedSvg);
  svg=releasedSvg;
  manifest.views[mode]=active;
  changed=true;
 } else {
  const archived=fs.readFileSync(file(active.archive),'utf8');
  if(archived!==expectedOld)throw Error('Archive/alias mismatch '+mode);
  if(events.filter(e=>e.kind==='model').length!==active.models||events.filter(e=>e.kind==='milestone').length!==active.milestones)throw Error('Count metadata mismatch '+mode);
 }
 if(!active.archive_png){active.archive_png=active.archive.replace(/\.svg$/,'.png');changed=true;}
 const versionedPng=active.archive_png||active.archive.replace(/\.svg$/,'.png');
 const pngPaths=[active.latest_png,versionedPng];
 if(write){
  if(!fs.existsSync(file(versionedPng))||!fs.existsSync(file(active.latest_png))||different){
   const bytes=png(svg);
   fs.mkdirSync(path.dirname(file(versionedPng)),{recursive:true});
   if(!fs.existsSync(file(versionedPng)))fs.writeFileSync(file(versionedPng),bytes);
   fs.writeFileSync(file(active.latest_png),bytes);
  }
 } else {
  // The SVG is sufficient for a static image reference; PNG is checked when published.
  for(const p of pngPaths)if(fs.existsSync(file(p))&&fs.readFileSync(file(p)).subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Invalid PNG '+p);
 }
 if(fs.existsSync(file(versionedPng))&&fs.existsSync(file(active.latest_png))&&sha(fs.readFileSync(file(versionedPng)))!==sha(fs.readFileSync(file(active.latest_png))))throw Error('PNG alias/archive mismatch '+mode);
 console.log('PASS '+mode+' '+active.models+' models, '+active.milestones+' milestones, '+active.width+'x'+active.height+' v'+active.version);
}
if(write&&changed){
 manifest.generated=date;manifest.version=version;
 fs.writeFileSync(file('data/view-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
}
