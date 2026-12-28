/* Overall inventory counts, independent of the visible timeline filters. */
function summarizeTimeline(models,milestones){
 if(!Array.isArray(models)||!Array.isArray(milestones))throw new Error('Invalid summary data');
 const summary={models:models.length,milestones:milestones.length,years:0,providers:0,yearRange:'',
  public:0,restricted:0,mixed:0,otherAccess:0,released:0,announced:0,otherStatus:0,preview:0};
 const years=new Set(),providers=new Set();
 for(const [records,dateKey] of [[models,'release_date'],[milestones,'date']]){
  for(const row of records){
   if(typeof row.platform==='string'&&row.platform.trim())providers.add(row.platform);
   const year=String(row[dateKey]??'').match(/^(\d{4})-\d{2}(?:-\d{2})?$/)?.[1];
   if(year)years.add(year);
  }
 }
 const sortedYears=[...years].sort();
 summary.years=sortedYears.length;
 summary.yearRange=sortedYears.length>1?sortedYears[0]+'–'+sortedYears.at(-1):(sortedYears[0]||'');
 summary.providers=providers.size;
 for(const model of models){
  const access=['public','restricted','mixed'].includes(model.access)?model.access:'otherAccess';
  const status=['released','announced'].includes(model.status)?model.status:'otherStatus';
  summary[access]++;
  summary[status]++;
  if(model.initial_release_stage==='preview')summary.preview++;
 }
 return summary;
}
function renderTimelineSummary(section,summary){
 if(!section)return;
 const format=new Intl.NumberFormat('en-US');
 for(const value of section.querySelectorAll('[data-summary-count]')){
  value.textContent=format.format(summary[value.dataset.summaryCount]);
 }
 for(const card of section.querySelectorAll('[data-summary-hide-zero]')){
  card.hidden=summary[card.dataset.summaryHideZero]===0;
 }
 section.querySelector('#summaryYearRange').textContent=summary.yearRange;
 section.setAttribute('aria-busy','false');
}
if(typeof module!=='undefined'&&module.exports)module.exports={summarizeTimeline,renderTimelineSummary};
