#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const write=process.argv.includes('--write');
const {Resvg}=write?require('@resvg/resvg-js'):{Resvg:null};
const {entries,render,availabilityEnabled}=require('../assets/js/render-variants.js');
const json=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const version=process.argv.find(x=>x.startsWith('--version='))?.slice(10)||json('data/models.json').project_version;
const date=process.argv.find(x=>x.startsWith('--date='))?.slice(7)||json('data/models.json').updated;
if(!/^\d+\.\d+\.\d+$/.test(version)||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid release version/date');
const d=json('data/models.json'),m=json('data/milestones.json'),all=entries(d.models,m.milestones);
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const years=[...new Set(all.map(x=>x.date.slice(0,4)))].sort(),providers=[...new Set(all.map(x=>x.platform))].sort();
const scopes=[...years.map(value=>({kind:'year',value,slug:value,items:all.filter(x=>x.date.startsWith(value))})),...providers.map(value=>({kind:'provider',value,slug:slug(value),items:all.filter(x=>x.platform===value)}))];
if(new Set(scopes.map(x=>x.kind+'/'+x.slug)).size!==scopes.length)throw Error('Duplicate slice slug');
const manifestPath=path.join(root,'data/slice-manifest.json');
let manifest=fs.existsSync(manifestPath)?json('data/slice-manifest.json'):null;
if(!manifest&&!write)throw Error('No slice manifest published');
if(!manifest)manifest={schema_version:1,generated:date,version,slices:[]};
const prior=new Map(manifest.slices.map(x=>[x.kind+'/'+x.slug,x]));
const result=[];let changed=false;
for(const scope of scopes){
 const {kind,value,items}=scope,key=kind+'/'+scope.slug,old=prior.get(key),mode=kind;
 const oldVersion=old?.version||version;
 const previewVersion=/^(?:[3-9]|[1-9][0-9])\.|^2\.(?:[89]|[1-9][0-9])\./.test(version)&&!(/^(?:[3-9]|[1-9][0-9])\.|^2\.(?:[89]|[1-9][0-9])\./.test(oldVersion))?version:oldVersion;
 const candidate=render(items,{mode,label:value,version:previewVersion,showAvailability:availabilityEnabled(version)});
 const before=old&&fs.existsSync(path.join(root,old.latest))?fs.readFileSync(path.join(root,old.latest),'utf8'):null;
 const different=candidate!==before;
 if(different&&!write)throw Error('Stale image '+key+'; run build-slices.cjs --write');
 let entry=old;
 if(different){
   const base='slices/'+key,filename='ai-model-timeline-'+kind+'-'+scope.slug+'-v'+version+'-'+date;
   const archive=base+'/archive/v'+version+'/'+filename+'.svg',archive_png=archive.replace(/\.svg$/,'.png');
   if(fs.existsSync(path.join(root,archive))||fs.existsSync(path.join(root,archive_png)))throw Error('Refusing archive overwrite '+archive);
   const svg=render(items,{mode,label:value,version}),size=svg.match(/width="(\d+)" height="(\d+)"/);
   if(!size)throw Error('Invalid SVG '+key);
   entry={kind,value,slug:scope.slug,version,date,models:items.filter(x=>x.kind==='model').length,milestones:items.filter(x=>x.kind==='milestone').length,width:+size[1],height:+size[2],latest:base+'/latest.svg',latest_png:base+'/latest.png',archive,archive_png};
   fs.mkdirSync(path.dirname(path.join(root,archive)),{recursive:true});
   fs.writeFileSync(path.join(root,archive),svg,'utf8');
   fs.writeFileSync(path.join(root,entry.latest),svg,'utf8');
   const png=new Resvg(svg,{fitTo:{mode:'original'}}).render().asPng();
   fs.writeFileSync(path.join(root,archive_png),png);
   fs.writeFileSync(path.join(root,entry.latest_png),png);
   changed=true;
 }
 if(!entry)throw Error('Missing published '+key);
 if(!fs.existsSync(path.join(root,entry.archive)))throw Error('Missing archive '+key);
 const svgA=fs.readFileSync(path.join(root,entry.archive),'utf8'),svgB=fs.readFileSync(path.join(root,entry.latest),'utf8');
 if(svgA!==svgB)throw Error('SVG alias differs from archive '+key);
 const a=path.join(root,entry.archive_png),b=path.join(root,entry.latest_png);
 if(!fs.existsSync(a)||!fs.existsSync(b))throw Error('Missing PNG '+key);
 const png=fs.readFileSync(a);
 if(!png.equals(fs.readFileSync(b)))throw Error('PNG alias differs '+key);
 if(png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||png.readUInt32BE(16)!==entry.width||png.readUInt32BE(20)!==entry.height)throw Error('PNG invalid '+key);
 if(entry.models!==items.filter(x=>x.kind==='model').length||entry.milestones!==items.filter(x=>x.kind==='milestone').length)throw Error('Count mismatch '+key);
 result.push(entry);
 console.log('PASS '+key+' '+entry.models+' models, '+entry.milestones+' milestones; '+entry.width+'×'+entry.height);
}
if(!write&&manifest.slices.length!==result.length)throw Error('Manifest scope inventory mismatch');
if(write){manifest.slices=result;if(changed){manifest.generated=date;manifest.version=version;}fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');}
