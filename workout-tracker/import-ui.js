/* File Name: import-ui.js
Author: Jason Lamb (with help from ChatGPT)
Description: Private JSON export and explicit preview/confirmation workflow.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutImportUI=(()=>{
 let account=null,csrf='',documentText=null,preview=null,busy=false,send=null,refresh=null,epoch=0;
 const el=id=>document.getElementById(id);
 const labels={workouts:'Exercise records',membership:'Membership settings',visits:'Visits',planner:'Planner and history',dashboard:'Preferences and measurements'};
 function message(text){el('importStatus').textContent=text;}
 function render(){
  el('importPreview').disabled=!account||busy;
  el('importFile').disabled=busy;el('importMode').disabled=busy;
  el('importCommitForm').hidden=!preview?.can_commit;
  const word=el('importMode').value.toUpperCase();
  el('importConfirmLabel').textContent='Type '+word+' to confirm';
  el('importCommit').disabled=busy||!preview?.can_commit||el('importConfirmation').value!==word;
  for(const id of ['jsonExportForm','importRecoveryForm']){
   const form=el(id);form.elements.csrf.value=csrf;form.elements.account_scope.value=account||'';form.querySelector('button').disabled=!account||busy;
  }
 }
 function clear(){epoch++;documentText=null;preview=null;el('importConfirmation').value='';el('importResults').replaceChildren();el('importResults').hidden=true;render();}
 function load(data){
  const next=data.account_scope||null;csrf=data.csrf||'';
  if(next!==account){account=next;busy=false;el('importFile').value='';el('importRecoveryForm').elements.backup_id.value='';clear();message('');}
  render();
 }
 function show(result,mode){
  const region=el('importResults');region.replaceChildren();region.hidden=false;
  const lead=document.createElement('p');lead.textContent=mode==='replace'?
   'Replace removes existing records not in supplied sections and overwrites conflicting IDs. Omitted sections remain unchanged. A recovery JSON is saved first.':
   'Merge adds new IDs, ignores identical records and blocks all changes if any conflict exists. Different planner, membership or dashboard settings are conflicts.';
  region.append(lead);
  for(const [key,c] of Object.entries(result.summary)){
   const row=document.createElement('p');row.className='footnote';row.textContent=(labels[key]||key)+': '+c.existing+' existing · '+c.new+' new · '+c.duplicates+' identical · '+c.conflicts+' conflicting · '+c.removed+' removed · '+c.final+' after import';
   region.append(row);
   if(c.conflict_ids.length){const detail=document.createElement('p');detail.className='footnote';detail.textContent='Conflicting IDs (up to 20): '+c.conflict_ids.join(', ');region.append(detail);}
  }
  message(result.can_commit?'Review the preview before confirming. No data has changed.':'Merge blocked by conflicts. Export existing data before choosing a deliberate replace. No data has changed.');
 }
 async function getPreview(event){
  event.preventDefault();if(busy||!account)return;
  clear();const ticket=epoch,scope=account;busy=true;render();message('Validating backup…');
  try{
   const file=el('importFile').files[0];if(!file||file.size>8388608)throw Error('Choose a JSON backup up to 8 MiB.');
   const raw=await file.text(),mode=el('importMode').value;
   if(ticket!==epoch||scope!==account)return;
   const result=await send('preview_import',{document:raw,mode},scope);
   if(ticket!==epoch||scope!==account)return;
   documentText=raw;preview=result;show(result,mode);
  }catch(e){if(ticket===epoch&&scope===account)message(e.message);}
  finally{if(ticket===epoch&&scope===account){busy=false;render();}}
 }
 async function commit(event){
  event.preventDefault();if(busy||!account||!preview?.can_commit)return;
  const mode=el('importMode').value,word=mode.toUpperCase();if(el('importConfirmation').value!==word)return;
  const ticket=epoch,scope=account;busy=true;render();message('Restoring your account…');
  try{
   const result=await send('commit_import',{document:documentText,mode,preview_token:preview.token,confirmation:word},scope);
   if(ticket!==epoch||scope!==account)return;
   if(result.backup_id)el('importRecoveryForm').elements.backup_id.value=result.backup_id;
   busy=false;clear();el('importFile').value='';
   message(result.unchanged?'Nothing changed: all supplied data is identical.':'Import completed. Download the private recovery JSON if you need to reverse it.');
   await refresh();
  }catch(e){if(ticket===epoch&&scope===account){busy=false;clear();message(e.message+' Preview again before retrying.');}}
  finally{if(scope===account){busy=false;render();}}
 }
 function init(post,reload){
  send=post;refresh=reload;
  el('importForm').addEventListener('submit',getPreview);el('importCommitForm').addEventListener('submit',commit);
  for(const id of ['importFile','importMode'])el(id).addEventListener('change',()=>{clear();message('');});
  el('importConfirmation').addEventListener('input',render);
  render();
 }
 return {init,load};
})();
