/* File Name: membership-ui.js
Author: Jason Lamb (with help from ChatGPT)
Description: Private membership settings and payment cycle dashboard.
Revision: 1.1.0 | Created/modified 2026-12-17 */
'use strict';
const WorkoutMembershipUI=(()=>{
 let config=null,revision='',csrf='',records=[],tracked=[],today='';
 const el=id=>document.getElementById(id);
 const money=cents=>cents===null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
 function fieldValue(id,value){el(id).value=value??'';}
 function cents(value){
  if(!/^\d+(?:\.\d{1,2})?$/.test(value))throw Error('Enter a nonnegative amount with up to two decimal places.');
  const [d,f='']=value.split('.');
  return Number(d)*100+Number(f.padEnd(2,'0'));
 }
 function addCorrection(row={}){
  const box=document.createElement('div');box.className='membership-correction';box.dataset.confirmed=row.confirmed===false?'no':'yes';
  for(const [label,type,key,value] of [
   ['Billing month','month','month',row.month||''],
   ['Actual debit date','date','date',row.date||''],
   ['Actual amount ($)','number','cents',row.cents==null?'':(row.cents/100).toFixed(2)]]){
   const wrap=document.createElement('label');wrap.className='field';
   const span=document.createElement('span');span.textContent=label;
   const input=document.createElement('input');input.type=type;input.required=true;input.value=value;input.dataset.key=key;
   if(type==='number'){input.min='0';input.step='0.01';input.inputMode='decimal';}
   input.addEventListener('input',()=>{box.dataset.confirmed='yes';});
   wrap.append(span,input);box.append(wrap);
  }
  const remove=document.createElement('button');remove.type='button';remove.className='secondary-action';remove.textContent='Remove correction';
  remove.addEventListener('click',()=>box.remove());box.append(remove);el('membershipCorrections').append(box);
 }
 function confirmCycle(cycle){
  const existing=[...el('membershipCorrections').children].find(row=>row.querySelector('[data-key="month"]')?.value===cycle.month);
  const box=existing||(()=>{addCorrection({month:cycle.month,date:cycle.date,cents:cycle.cents,confirmed:true});return el('membershipCorrections').lastElementChild;})();
  box.dataset.confirmed='yes';
  for(const [key,value] of [['month',cycle.month],['date',cycle.date],['cents',(cycle.cents/100).toFixed(2)]]){const field=box.querySelector('[data-key="'+key+'"]');if(field)field.value=value;}
  el('membershipMessage').textContent='Billing entry added to pending confirmations. Save membership settings to confirm it.';
 }
 function populate(){
  fieldValue('membershipStart',config?.start_date);
  fieldValue('membershipInitial',config?(config.initial_cents/100).toFixed(2):'');
  fieldValue('membershipMonthly',config?(config.monthly_cents/100).toFixed(2):'');
  fieldValue('membershipDay',config?.billing_day??14);
  fieldValue('membershipEnd',config?.end_date);
  el('membershipGrouping').value=config?.legacy_grouping??'session';
  el('membershipCorrections').replaceChildren();
  (config?.corrections||[]).forEach(addCorrection);
 }
 function render(){
  const data=WorkoutMembership.calculate(config,records,today,tracked);
  const cards=el('membershipResults');cards.hidden=!data;
  if(!data)return;
  el('membershipLifetime').textContent=money(data.lifetimePerVisit);
  el('membershipLifetimeDetail').textContent=money(data.totalCents)+' / '+data.totalVisits+' gym visits';
  el('membershipCurrent').textContent=money(data.current?.perVisit??null);
  el('membershipCurrentDetail').textContent=data.current?money(data.current.cents)+' / '+data.current.visits+' gym visits':'No active billing cycle';
  el('membershipNext').textContent=money(data.nextCurrent);
  el('membershipNextLifetime').textContent=money(data.nextLifetime);
  const table=el('membershipHistory');table.replaceChildren();
  for(const cycle of [...data.cycles].reverse()){
   const row=document.createElement('tr');
   for(const [label,value] of [['Debit date',cycle.date],['Status',cycle.confirmed?'Entered':'Assumed'],['Cost',money(cycle.cents)],['Visits',String(cycle.visits)],['Per visit',money(cycle.perVisit)],['Lifetime',money(cycle.lifetimePerVisit)]]){
    const cell=document.createElement('td');cell.textContent=value;cell.dataset.label=label;row.append(cell);
   }
   if(!cycle.confirmed){const cell=document.createElement('td');cell.dataset.label='Action';const button=document.createElement('button');button.type='button';button.className='secondary-action';button.textContent='Confirm date';button.addEventListener('click',()=>confirmCycle(cycle));cell.append(button);row.append(cell);}
   table.append(row);
  }
  el('membershipCycle').textContent=data.current?'Current cycle: '+data.current.date+' until '+(data.current.end||'next debit')+' (exclusive).':'No active billing cycle.';
 }
 function load(data,date){
  config=data.membership??null;revision=data.membership_revision??'';csrf=data.csrf;
  records=data.entries||[];tracked=data.visits||[];today=date;
  el('membershipForm').hidden=!!data.membership_error;
  el('membershipMessage').textContent=data.membership_error||(data.visits_error?'Visit data unavailable; cost estimates may be incomplete.':'');
  populate();render();
 }
 async function save(event){
  event.preventDefault();
  const btn=el('membershipSave');btn.disabled=true;
  try{
   const start=el('membershipStart').value;
   if(!WorkoutMembership.validDate(start))throw Error('Enter a valid registration date.');
   const d=new Date(start.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);
   const corrections=[...el('membershipCorrections').children].map(row=>{
    const v=key=>row.querySelector('[data-key="'+key+'"]').value;
    return {month:v('month'),date:v('date'),cents:cents(v('cents')),confirmed:row.dataset.confirmed!=='no'};
   });
   const settings={start_date:start,first_month:d.toISOString().slice(0,7),initial_cents:cents(el('membershipInitial').value),
    monthly_cents:cents(el('membershipMonthly').value),billing_day:Number(el('membershipDay').value),
    end_date:el('membershipEnd').value||null,legacy_grouping:el('membershipGrouping').value,corrections};
   // Protect the earlier billed amounts when changing a standing fee/day.
   if(config&&(settings.monthly_cents!==config.monthly_cents||settings.billing_day!==config.billing_day)){
    const historical=WorkoutMembership.calculate(config,[],today)?.cycles||[];
    const edited=new Set(corrections.map(c=>c.month));
    for(const cycle of historical.slice(1)){
     if(!edited.has(cycle.month))corrections.push({month:cycle.month,date:cycle.date,cents:cycle.cents,confirmed:cycle.confirmed});
    }
    if(!window.confirm('Change the recurring schedule? Existing billed dates and amounts will be preserved as payment corrections.'))return;
   }
   const form=new FormData();form.set('csrf',csrf);form.set('action','save_membership');
   form.set('settings',JSON.stringify(settings));form.set('expected_revision',revision);
   const res=await fetch('?api=1',{method:'POST',body:form,credentials:'same-origin',cache:'no-store'});
   const result=await res.json();
   if(!res.ok)throw Error(result.error||'Unable to save membership.');
   config=result.membership;revision=result.membership_revision;populate();render();
   el('membershipMessage').textContent='Membership settings saved.';
  }catch(error){el('membershipMessage').textContent=error.message||'Unable to save membership.';}
  finally{btn.disabled=false;}
 }
 function refresh(date){today=date;render();}
 el('membershipForm').addEventListener('submit',save);
 el('membershipAddCorrection').addEventListener('click',()=>addCorrection());
 return {load,refresh};
})();

