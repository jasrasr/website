/* File Name: ai-ui.js
Author: Jason Lamb (with help from ChatGPT)
Description: Explicit AI settings, model discovery/testing, shared-key approvals and usage.
Revision: 1.1.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutAiUI=(()=>{
 const el=id=>document.getElementById(id),names={openai:'OpenAI',anthropic:'Anthropic',gemini:'Google Gemini'};
 let state=null,scope=null,post=null,busy=false,modelRows=[],cursor=null,listedProvider=null,coachPreview=null,accountEpoch=0;
 const label=s=>s?names[s]||s:'Unknown';
 const stamp=t=>Number.isFinite(t)?new Date(t*1000).toLocaleString():'';
 function context(){return state?.available&&state.selection?{revision:state.revision,selection:{...state.selection},consent:true}:null;}
 function info(){return state?.selection?label(state.selection.provider)+' · '+state.selection.model+' ('+state.selection.mode+' key)':null;}
 function status(message,error=false){el('aiStatus').textContent=message;el('aiStatus').classList.toggle('error',error);}
 function btn(text,action,disabled=false){const b=document.createElement('button');b.type='button';b.className='secondary-action';b.textContent=text;b.disabled=disabled||busy;b.addEventListener('click',action);return b;}
 function note(text){const p=document.createElement('p');p.className='footnote';p.textContent=text;return p;}
 function updateParser(){
  const b=el('aiParseBtn'),text=el('aiHint');if(!b||!text)return;
  b.dataset.enabled=state?.available?'yes':'';b.disabled=!state?.available||busy;
  text.textContent=state?.available?'Explicit retry sends only your workout description and local date to '+info()+'. Review all suggestions before saving.':'Local parsing and coaching remain free. AI is disabled until you explicitly select an available provider and model.';
 }
 function clearPreview(){coachPreview=null;el('aiCoachData').hidden=true;el('aiCoachData').textContent='';el('aiCoachSend').disabled=true;}
 function renderModels(){
  const select=el('aiDiscoveredModels');select.replaceChildren();
  const empty=document.createElement('option');empty.value='';empty.textContent=modelRows.length?'Choose a discovered model':'No models listed yet';select.append(empty);
  for(const m of [...modelRows].sort((a,b)=>(a.estimated_usd??Infinity)-(b.estimated_usd??Infinity)||a.id.localeCompare(b.id))){const option=document.createElement('option');option.value=m.id;option.textContent=m.id+(m.cost_label?' · '+m.cost_label:'');select.append(option);}
  select.disabled=busy||modelRows.length===0;
  el('aiMoreModels').hidden=!cursor;el('aiMoreModels').disabled=busy;
 }
 function render(){
  const panel=el('aiPanel');if(!panel)return;
  panel.hidden=!scope||!state;
  if(!state)return;
  const secure=state.https===true,p=el('aiProvider').value||'openai',item=state.providers?.[p]||{};
  el('aiSelection').textContent=state.available?'Enabled · '+info():state.selection?'Unavailable · '+info():'Disabled · local tools still work';
  el('aiCredential').textContent=item.configured?'Saved key ending '+item.last_four+(item.last_validation?' · '+item.last_validation.status+(item.last_validation.model?' '+item.last_validation.model:'')+' '+stamp(item.last_validation.at):' · not validated'):'No personal key saved for '+label(p);
  el('aiMasterWarning').textContent=!secure?'Open the tracker over HTTPS before editing AI settings.':!state.encrypted_storage_available?'Personal key encryption is unavailable. A server operator must configure the master key and Sodium.':'Keys are encrypted on the server; a configured key alone never enables AI.';
  el('aiKey').disabled=busy||!secure||!state.encrypted_storage_available;
  el('aiSaveKey').disabled=busy||!secure||!state.encrypted_storage_available;
  el('aiRemoveKey').disabled=busy||!secure||!item.configured;
  el('aiListModels').disabled=busy||!secure||!item.configured||!state.encrypted_storage_available;
  el('aiSelectPersonal').disabled=busy||!secure||!item.configured||!state.encrypted_storage_available;
  el('aiDisable').disabled=busy||!secure||!state.selection;
  el('aiTest').disabled=busy||!secure||!state.available;
  el('aiCoachPreview').disabled=busy||!secure||!state.available;
  el('aiCoachSend').disabled=busy||!secure||!state.available||!coachPreview;
  el('aiCoachQuestion').disabled=busy;
  el('aiProvider').disabled=busy;
  el('aiModel').disabled=busy;
  renderModels();updateParser();
  const area=el('aiSharedBody');area.replaceChildren();
  const shared=state.configured_shared,grant=state.shared_grant,current=grant?.current===true;
  area.append(note(shared?'Configured shared model: '+label(shared.provider)+' · '+shared.model+'. Request individual approval; the administrator may revoke access.':'No administrator-funded shared model is currently enabled.'));
  if(grant)area.append(note('Your request: '+grant.status+(current?'':' (previous configuration; no longer valid)')));
  if(shared&&(!grant||!current||grant.status==='revoked'))area.append(btn('Request shared AI access',()=>run('ai_shared',{action:'request',revision:grant?.revision??0,provider:shared.provider,model:shared.model}),!secure));
  if(grant&&grant.status!=='revoked')area.append(btn('Withdraw shared access',()=>{if(confirm('Withdraw your shared AI request or approval?'))run('ai_shared',{action:'withdraw',revision:grant.revision});},!secure));
  if(shared&&current&&grant.status==='approved')area.append(btn('Select approved shared model',()=>run('ai_settings',{action:'select_shared',revision:state.revision,provider:shared.provider,model:shared.model}),!secure));
  const admin=el('aiAdminPanel');admin.hidden=!state.admin;
  const approvals=el('aiApprovalRows');approvals.replaceChildren();
  if(state.admin){
   for(const req of state.approval_requests||[]){
    const box=document.createElement('div');box.className='ai-approval';
    box.append(note(req.label+' · '+label(req.provider)+' '+req.model+' · '+req.status+(req.current?'':' (old configuration)')));
    if(req.current&&req.status==='pending')box.append(btn('Approve shared AI',()=>{if(confirm('Approve this account to use the shared model within its request limits?'))run('ai_shared',{action:'approve',id:req.id,revision:req.revision});},!secure));
    if(req.status!=='revoked')box.append(btn('Revoke access',()=>{if(confirm('Revoke this account’s shared access for future requests?'))run('ai_shared',{action:'revoke',id:req.id,revision:req.revision});},!secure));
    if(req.events?.length)box.append(note(req.events.slice(-3).map(e=>e.action+' '+stamp(e.at)).join(' · ')));
    approvals.append(box);
   }
   if(!approvals.children.length)approvals.append(note('No requests yet.'));
  }
  const logs=el('aiUsageRows');logs.replaceChildren();
  for(const row of state.usage||[])logs.append(note(stamp(row.at)+' · '+label(row.provider)+' '+(row.model||'')+' · '+row.kind+' · '+row.status+(row.input_tokens!=null||row.output_tokens!=null?' · '+(row.input_tokens??'?')+' in / '+(row.output_tokens??'?')+' out tokens':'')));
  if(!logs.children.length)logs.append(note('No recorded AI attempts.'));
 }
 function load(data){
  if(!el('aiPanel'))return;
  const next=data.account_scope||null,changed=scope!==next;
  if(changed){
   scope=next;++accountEpoch;busy=false;state=null;clearPreview();el('aiCoachQuestion').value='';el('aiCoachAnswer').hidden=true;el('aiCoachAnswer').textContent='';modelRows=[];cursor=null;listedProvider=null;el('aiKey').value='';el('aiModel').value='';el('aiProvider').value='openai';status('');
  }
  const previous=state;state=data.demo_mode?null:data.ai||null;
  if(previous?.revision!==state?.revision)clearPreview();
  if(changed&&state?.selection){el('aiProvider').value=state.selection.provider;el('aiModel').value=state.selection.model;}
  render();
 }
 async function run(route,input){
  if(busy||!scope||!state||!post)return;
  const account=scope,epoch=accountEpoch;busy=true;render();status('Working…');
  try{
   const result=await post(route,input,account);if(account!==scope||epoch!==accountEpoch)return;
   if(result.ai){if(state.revision!==result.ai.revision)clearPreview();state=result.ai;}
   if(route==='ai_coach_preview'){coachPreview={...input,preview_hash:result.preview_hash};el('aiCoachData').textContent=JSON.stringify(result.preview,null,2);el('aiCoachData').hidden=false;status('Preview ready. Review the exact data before sending.');}
   else if(route==='ai_coach'){clearPreview();el('aiCoachAnswer').textContent=result.answer;el('aiCoachAnswer').hidden=false;status('AI review received. Your plan and history are unchanged.');}
   else if(route==='ai_models'){
    if(!input.cursor||listedProvider!==input.provider)modelRows=[];
    const found=new Map(modelRows.map(m=>[m.id,m]));for(const m of result.models||[])found.set(m.id,m);modelRows=[...found.values()];cursor=result.next_cursor||null;listedProvider=input.provider;
    status('Models listed. Availability does not guarantee inference or billing access; select a model and test it.');
   }else if(route==='ai_test')status('Connection test succeeded. No workout data was sent.');
   else status('AI settings updated.');
  }catch(e){if(account===scope&&epoch===accountEpoch){if(route==='ai_coach')clearPreview();status(e.message+' Refresh settings before retrying if they changed.',true);}}
  finally{if(account===scope&&epoch===accountEpoch){busy=false;render();}}
 }
 function init(send,reload){
  if(!el('aiPanel'))return;post=send;
  el('aiProvider').addEventListener('change',()=>{modelRows=[];cursor=null;listedProvider=null;el('aiKey').value='';el('aiModel').value=state?.selection?.provider===el('aiProvider').value?state.selection.model:'';render();});
  el('aiDiscoveredModels').addEventListener('change',()=>{if(el('aiDiscoveredModels').value)el('aiModel').value=el('aiDiscoveredModels').value;});
  el('aiSaveKey').addEventListener('click',()=>{const key=el('aiKey').value.trim();el('aiKey').value='';modelRows=[];cursor=null;listedProvider=null;if(!key){status('Enter a provider key first.',true);return;}run('ai_settings',{action:'save_key',revision:state.revision,provider:el('aiProvider').value,key});});
  el('aiRemoveKey').addEventListener('click',()=>{if(confirm('Remove this personal provider key?')){el('aiKey').value='';modelRows=[];cursor=null;run('ai_settings',{action:'remove_key',revision:state.revision,provider:el('aiProvider').value});}});
  el('aiListModels').addEventListener('click',()=>{if(confirm('Contact '+label(el('aiProvider').value)+' to list models using your saved key? No workout data is sent.'))run('ai_models',{revision:state.revision,provider:el('aiProvider').value,consent:true});});
  el('aiMoreModels').addEventListener('click',()=>{if(cursor&&listedProvider===el('aiProvider').value)run('ai_models',{revision:state.revision,provider:listedProvider,cursor,consent:true});});
  el('aiSelectPersonal').addEventListener('click',()=>{const model=el('aiModel').value.trim();if(!model){status('Choose or enter a model.',true);return;}run('ai_settings',{action:'select_personal',revision:state.revision,provider:el('aiProvider').value,model});});
  el('aiDisable').addEventListener('click',()=>run('ai_settings',{action:'disable',revision:state.revision}));
  el('aiTest').addEventListener('click',()=>{const ctx=context();if(ctx&&confirm('Run a small, potentially paid test on '+info()+'? No workout data is sent.'))run('ai_test',ctx);});
  el('aiCoachQuestion').addEventListener('input',clearPreview);
  el('aiCoachPreview').addEventListener('click',()=>{const ctx=context();if(!ctx)return;clearPreview();el('aiCoachAnswer').hidden=true;const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');run('ai_coach_preview',{...ctx,today,question:el('aiCoachQuestion').value});});
  el('aiCoachSend').addEventListener('click',()=>{if(coachPreview&&confirm('Send the previewed workout summary and question to '+info()+'? Provider charges and data handling terms apply.'))run('ai_coach',coachPreview);});
  el('aiReload').addEventListener('click',()=>reload());
 }
 return {init,load,context,info};
})();
