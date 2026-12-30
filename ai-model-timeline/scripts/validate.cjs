#!/usr/bin/env node
'use strict';
const {fs,path,root,readJSON,sha256,gitBlobSha,baseline,validateModels,validateMilestones,completeGraphicEnabled,graphicSVG}=require('./release-utils.cjs');
const data=readJSON(path.join(root,'data/models.json'));
const manifest=readJSON(path.join(root,'archive/manifest.json'));
validateModels(data.models);
const milestones=readJSON(path.join(root,'data/milestones.json')).milestones;
validateMilestones(data.models,milestones);
if(data.project_version!==manifest.project_version)throw Error('Project version and manifest disagree');
if(data.graphic_version!==manifest.latest_graphic_version||manifest.latest!==data.graphic_version)throw Error('Graphic version and manifest disagree');
const {release,archive,snapshot}=baseline(manifest,data);
if(release.created!==data.graphic_created)throw Error('Graphic creation date mismatch');
const original=fs.readFileSync(archive,'utf8');
const archived=readJSON(snapshot);
const fromSnapshot=graphicSVG(archived.models,release.version,release.created,archived.milestones);
if(sha256(original)!==sha256(fromSnapshot))throw Error('Latest archived SVG does not match its data snapshot with the current renderer');
if(release.graphic_git_blob_sha&&release.graphic_git_blob_sha!==gitBlobSha(original))throw Error('Archived SVG Git blob SHA mismatch; expected '+release.graphic_git_blob_sha+' got '+gitBlobSha(original));
if(release.graphic_sha256&&release.graphic_sha256!==sha256(original))throw Error('Archived SVG SHA-256 mismatch');
const permalink=path.join(root,'latest.svg');
if(!fs.existsSync(permalink))throw Error('Missing latest.svg permanent URL image');
if(sha256(fs.readFileSync(permalink,'utf8'))!==sha256(original))throw Error('latest.svg does not match the newest published graphic in archive/manifest.json');
const live=graphicSVG(data.models,release.version,release.created,milestones);
if(sha256(live)!==sha256(original))throw Error('Graphic-affecting changes detected. Run scripts/new-release.cjs to generate a new graphic version.');
const count=(original.match(/ rx="9" width="\d+"/g)||[]).length;
if(count!==archived.models.length||count!==data.models.length)throw Error('SVG capsule count differs from live and archived data');
for(const m of data.models)if(!original.includes(m.model.replaceAll('&','&amp;').replaceAll('<','&lt;')))throw Error('Missing graphic model: '+m.model);
if(completeGraphicEnabled(release.version)){
 const marks=[...original.matchAll(/class="milestone-marker" data-milestone-id="([^"]+)"/g)].map(m=>m[1]);
 if(release.milestones!==milestones.length||marks.length!==milestones.length||new Set(marks).size!==marks.length||milestones.some(m=>!marks.includes(m.id)))throw Error('Permanent full SVG milestone inventory mismatch');
 if(milestones.length!==archived.milestones.length)throw Error('Snapshot milestone count mismatch');
 if((original.match(/class="model-link"/g)||[]).length!==count+marks.length)throw Error('Missing permanent SVG source links');
}
console.log('PASS project v'+data.project_version+', graphic v'+release.version+' ('+release.created+'), '+count+' matching models; SVG sha256 '+sha256(original).slice(0,16)+'...');
