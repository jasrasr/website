/*
File Name: volleyball/app.js
Author: Jason Lamb (with help from ChatGPT)
Description: Read-only dashboard interactions
Revision: 1.0.2
Created Date: 2026-12-31
Modified Date: 2026-12-31
Changelog: Rev 1.0.2 - Add visible column subtitles and accessible descriptions.; Rev 1.0.1 - Remove featured team and explain Elo.; Rev 1.0.0 - Initial public website mirror.
*/
import {validate,standings,rank,forecast,probability,nightDistribution,bestOfFive,bounds,snapshot} from './engine.js';
const KEY='volleyball-season-2027-v1';
const publicMode=document.documentElement.dataset.mode==='public';
const base=await fetch('./data/season.json').then(r=>{if(!r.ok)throw new Error('Season data unavailable');return r.json()});
let season=structuredClone(base),loadWarning='';
let localDraft=false;
const draftHeaders={'X-Volleyball-Local':'1','Content-Type':'application/json'};
const draftURL='./__volleyball/draft';
if(!publicMode){
 try{
  const response=await fetch(draftURL,{headers:draftHeaders,cache:'no-store'});
  if(response.ok&&response.headers.get('content-type')?.includes('application/json')){
   localDraft=true;const {draft}=await response.json();if(draft)season=validate(draft);
  }else if(response.status===404){const saved=localStorage.getItem(KEY);if(saved)season=validate(JSON.parse(saved))}
  else throw Error('Could not load local editor draft');
 }catch{loadWarning='Saved data was invalid or unavailable; using repository data. Verify or export before replacing your draft.'}
}
let division=season.divisions[0].id, selected=season.teams.find(t=>t.division===division)?.id, view='standings', editing=null;
const el=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=x=>x===null||x===undefined?'—':(100*x).toFixed(x===0||x===1?0:1).replace(/\.0$/,'')+'%';
const team=id=>season.teams.find(t=>t.id===Number(id));
const label=id=>{let t=team(id);return t?'#'+t.id+' '+t.name:'Unknown team'};
const options=(values,selected)=>values.map(([v,l])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(l)+'</option>').join('');
async function save(next){if(publicMode)throw Error('Public dashboard is read-only');validate(next);if(localDraft){const res=await fetch(draftURL,{method:'PUT',headers:draftHeaders,body:JSON.stringify(next)});if(!res.ok)throw Error('Could not save local draft');}else localStorage.setItem(KEY,JSON.stringify(next));season=next;render()}
function report(err,id='data-message'){const target=el(id);if(target)target.textContent=err.message;else alert(err.message)}
function download(name,data){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
function metric(title,value){return '<div class="metric"><small>'+esc(title)+'</small><strong>'+esc(value)+'</strong></div>'}
function forecastPanel(f,rows){let chosen=rows.find(r=>r.id===selected)??rows[0];let result=f.teams.find(t=>t.id===chosen?.id);return '<section class="panel"><h2>'+esc(chosen?.name)+' (#'+chosen?.id+') — Season forecast</h2>'+(!result?'<div class="info">'+esc(f.reason)+'</div>':'<span class="status">'+(f.mode==='baseline'?'Preseason baseline':'10,000 simulations')+'</span><p>'+ (f.mode==='baseline'?'Equal starting probabilities; no matches played and schedule pending.':'Projected regular-season placement. Ties are randomized until official rules are confirmed.')+'</p><div class="subrow"><strong>Final position</strong><strong>Probability</strong></div>'+result.placements.map((p,i)=>'<div class="forecast-row"><strong>'+(i+1)+'</strong><div class="track"><div class="bar" style="width:'+p*100+'%"></div></div><span>'+pct(p)+'</span></div>').join('')+'<p><strong>Playoff qualification: '+pct(result.playoff)+'</strong> · Expected finish: '+result.expected.toFixed(1)+'</p>')+'</section>'}
function columnHead(label,subtitle,description,numeric=false){return '<th scope="col"'+(numeric?' class="num"':'')+' title="'+esc(description)+'">'+esc(label)+'<span class="col-subtitle">'+esc(subtitle)+'</span></th>'}
const standingsHead=[
 ['Rank','Division position','Official position by regular-season game winning percentage; ties share rank pending tiebreaker.'],
 ['Team','Number & name','League team number and name.'],
 ['GP','Games played','Completed regular-season individual games (wins + losses).',true],
 ['W','Games won','Regular-season individual games won.',true],
 ['L','Games lost','Regular-season individual games lost.',true],
 ['Win %','Win rate','Regular-season wins divided by games played; unavailable before any games.',true],
 ['Elo','Strength rating','Predictive team strength, starting at 1,500; not used for official standings.',true],
 ['Playoff','Qualify chance','Estimated probability of finishing in the qualifying half of the division.',true]
].map(c=>columnHead(...c)).join('');
const fixtureHead=[
 ['Date','Game night','Scheduled date and start time.'],
 ['Teams','Opponents','The two teams playing each other.'],
 ['Phase','Season stage','Regular season, semifinal or final.'],
 ['Status','Fixture state','Scheduled, completed, postponed or cancelled.'],
 ['Results','Game scores','Individual game scores, in home–away order; unavailable until completed.']
].map(c=>columnHead(...c)).join('');
function table(rows,f){return '<div class="table-scroll"><table><thead><tr>'+standingsHead+'</tr></thead><tbody>'+rows.map(r=>'<tr tabindex="0" data-team="'+r.id+'" aria-label="Forecast for '+esc(r.name)+'" class="'+(r.id===selected?'selected':'')+'"><td>'+(r.rank??'—')+'</td><td>#'+r.id+' '+esc(r.name)+'</td><td class="num">'+r.gp+'</td><td class="num">'+r.w+'</td><td class="num">'+r.l+'</td><td class="num">'+pct(r.pct)+'</td><td class="num">'+Math.round(r.elo)+'</td><td class="num">'+pct(f.teams.find(t=>t.id===r.id)?.playoff)+'</td></tr>').join('')+'</tbody></table></div>'}
function render(){
 const all=standings(season),rows=rank(all.filter(t=>t.division===division)),d=season.divisions.find(x=>x.id===division),f=forecast(season,division);
 if(!rows.some(r=>r.id===selected))selected=rows[0]?.id;
 el('division').innerHTML=options(season.divisions.map(d=>[d.id,'Division '+d.id]),division);
 el('page-title').textContent=({standings:'Division '+division,forecasts:'Forecasts — '+division,schedule:'Schedule & results',data:'Season data'})[view];
 document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false')});
 el('metrics').innerHTML=metric('Teams',rows.length)+metric('Playoff spots',d.playoffSpots)+metric('Season starts','Jan 7')+metric('Games played',rows.reduce((a,r)=>a+r.gp,0)/2);
 let html='';
 if(view==='standings')html='<div class="split"><section class="panel"><h2>Standings — Division '+esc(division)+'</h2>'+table(rows,f)+'<p class="mini">Ranks use individual game win percentage. Equal percentages share rank until the official tiebreaker is known. Select a team to see its forecast.</p><p class="mini"><strong>Elo:</strong> A predictive team strength rating. All teams start at 1,500; results versus stronger or weaker opponents adjust the rating. Elo is used for forecasts, not official standings.</p></section>'+forecastPanel(f,rows)+'</div><section class="panel bottom"><div class="date"><small>Season starts</small><strong>January 7</strong></div><div><small>Schedule</small><strong>'+(season.rules.scheduleComplete?'Confirmed':'Pending')+'</strong><p>'+(season.rules.scheduleComplete?'Remaining fixtures are used for forecasting.':'Complete regular-season schedule and tiebreakers are awaiting confirmation.')+'</p></div></section>';
 if(view==='forecasts'){
  let r=rows.find(t=>t.id===selected),b=bounds(season,r);
  html='<div class="split">'+forecastPanel(f,rows)+'<section class="panel"><h2>All teams — playoff forecast</h2>'+table(rows,f)+'<p class="mini"><strong>Elo:</strong> Predictive team strength, starting at 1,500. Not used to rank official standings.</p><h2>Possible winning percentage</h2><p>'+(b?'Minimum '+pct(b.min)+' · Maximum '+pct(b.max)+' · '+b.remaining+' remaining games':'Awaiting complete schedule.')+'</p><h2>Best-of-five probability</h2><label>Individual game chance <input type="range" min="0" max="100" value="50" id="series-slider"></label><p id="series-output"></p><p>Independent-game series model; exact championship chances await playoff bracket rules.</p></section></div>';
 }
 if(view==='schedule'){
  const matches=season.matches.filter(m=>team(m.home)?.division===division);
  html='<section class="panel"><h2>Division '+esc(division)+' fixtures</h2>'+(matches.length?'<div class="table-scroll"><table id="fixture-list"><thead><tr>'+fixtureHead+''+(publicMode?'':'<th>Action</th>')+'</tr></thead><tbody>'+matches.map(m=>'<tr><td>'+esc(m.date)+' '+esc(m.time??'')+'</td><td>'+esc(label(m.home))+' vs '+esc(label(m.away))+'</td><td>'+esc(m.phase)+'</td><td>'+esc(m.status)+'</td><td>'+esc(m.games.map(g=>g.join('–')).join(', ')||'—')+'</td>'+(publicMode?'':'<td><button data-edit="'+esc(m.id)+'">Edit</button></td>')+'</tr>').join('')+'</tbody></table></div>':'<p>No fixtures posted.'+(publicMode?' Check back once the schedule is available.':' Add confirmed fixtures below or import season JSON from Data.')+'</p>')+'</section>'+(publicMode?'':fixtureForm(rows));
 }
 if(view==='data'){
  html='<section class="panel"><h2>League data</h2><p>54 teams · 7 divisions · 6 venues · 27 provisional playoff spots. Source roster contains private contacts; no contact information is included in this project. Team labels transcribed from the screenshot need confirmation.</p><p class="info">Changes are stored locally (in your local draft when using the launcher, or this browser otherwise). Export JSON and commit it to data/season.json to publish verified updates. Nothing is written to a server by this page.</p><label><input id="complete" type="checkbox" '+(season.rules.scheduleComplete?'checked':'')+'> Complete regular-season schedule verified</label><div class="actions"><button class="primary" id="export">Export season JSON</button><button id="snap">Save dated snapshot</button><button id="import">Import JSON</button><input id="file" type="file" accept=".json,application/json" hidden><button id="reset" class="danger">Reset local changes</button></div><p id="data-message" class="message">'+esc(loadWarning)+'</p><h3>Saved snapshots ('+season.snapshots.length+')</h3><div class="table-scroll"><table><thead><tr><th>Date</th><th>Action</th></tr></thead><tbody>'+season.snapshots.map((s,i)=>'<tr><td>'+esc(s.date)+'</td><td><button data-snapshot="'+i+'">Download</button></td></tr>').join('')+'</tbody></table></div></section><section class="panel"><h2>Team labels</h2><p>Select a team and enter its verified published name.</p><form id="rename" class="data-row"><select name="team">'+options(rows.map(r=>[r.id,label(r.id)]),selected)+'</select><input name="name" required maxlength="100" placeholder="Confirmed team name"><button class="primary">Save name</button></form></section><section class="panel"><h2>Venues</h2>'+season.venues.map(v=>'<p><strong>'+esc(v.name)+'</strong> — '+esc(v.address)+'</p>').join('')+'</section><section class="panel"><h2>Rules</h2><p>Thursday evenings · Four games against one opponent · Standings by game win percentage · Top half advances · Best-of-five single elimination · last two weeks reserved for playoffs.</p><p>Official tiebreakers and bracket seeding still pending. Simulated ties are randomized, not official. Bye weeks need no fixture; canceled fixtures are excluded; postponed fixtures remain pending.</p></section>';
 }
 el('content').innerHTML=html;
 wire();
}
function fixtureForm(rows){
 let m=season.matches.find(x=>x.id===editing)||{id:'',date:'2027-01-07',time:'18:30',home:selected,away:rows.find(x=>x.id!==selected)?.id,phase:'regular',status:'scheduled',games:[]};
 let opts=rows.map(t=>[t.id,label(t.id)]);
 return '<section class="panel"><h2>'+(editing?'Edit fixture':'Add fixture / result')+'</h2><form id="fixture"><div class="form-grid"><label>Date<input name="date" type="date" required value="'+esc(m.date)+'"></label><label>Time<select name="time">'+options([['18:30','6:30 PM'],['19:50','7:50 PM'],['21:10','9:10 PM'],['','TBD']],m.time)+'</select></label><label>Home team<select name="home">'+options(opts,m.home)+'</select></label><label>Away team<select name="away">'+options(opts,m.away)+'</select></label><label>Venue<select name="venue">'+options([['','TBD'],...season.venues.map(v=>[v.name,v.name])],m.venue??'')+'</select></label><label>Phase<select name="phase">'+options([['regular','Regular'],['semifinal','Semifinal'],['final','Final']],m.phase)+'</select></label><label>Status<select name="status">'+options(['scheduled','completed','postponed','cancelled'].map(x=>[x,x]),m.status)+'</select></label></div><div id="scores"><p>Enter four regular game scores or three to five playoff game scores (leave unused playoff games blank).</p><div class="score-grid">'+Array.from({length:5},(_,i)=>'<label>Game '+(i+1)+' home<input type="number" min="0" step="1" name="h'+i+'" value="'+esc(m.games[i]?.[0]??'')+'"></label><label>Game '+(i+1)+' away<input type="number" min="0" step="1" name="a'+i+'" value="'+esc(m.games[i]?.[1]??'')+'"></label>').join('')+'</div></div><div class="actions"><button type="submit" class="primary">Save fixture</button>'+(editing?'<button type="button" id="cancel-edit">Cancel edit</button>':'')+'</div><p id="form-error" class="error" role="alert"></p></form></section>';
}
function wire(){
 document.querySelectorAll('[data-team]').forEach(tr=>{const activate=()=>{selected=Number(tr.dataset.team);render()};tr.onclick=activate;tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate()}}});
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{editing=b.dataset.edit;render()});
 const slider=el('series-slider');if(slider){let update=()=>{const p=Number(slider.value)/100;el('series-output').textContent='Game chance '+pct(p)+' · Series win '+pct(bestOfFive(p))+' · Four-game expected wins '+(4*p).toFixed(2)};slider.oninput=update;update()}
 const form=el('fixture');if(form){
  const sync=()=>{el('scores').classList.toggle('hidden',form.elements.status.value!=='completed')};form.elements.status.onchange=sync;sync();
  form.onsubmit=async e=>{e.preventDefault();try{const v=new FormData(form),gameArray=[];if(v.get('status')==='completed'){for(let i=0;i<5;i++){let a=v.get('h'+i),b=v.get('a'+i);if(a===''&&b==='')continue;if(a===''||b==='')throw Error('Enter both scores for each played game');if(i!==gameArray.length)throw Error('Do not skip a game');gameArray.push([Number(a),Number(b)])}}let m={id:editing??crypto.randomUUID(),date:v.get('date'),time:v.get('time'),venue:v.get('venue'),home:Number(v.get('home')),away:Number(v.get('away')),phase:v.get('phase'),status:v.get('status'),games:gameArray},next=structuredClone(season);if(next.matches.some(x=>x.id!==m.id&&x.date===m.date&&x.phase===m.phase&&(x.home===m.home||x.away===m.home||x.home===m.away||x.away===m.away)&&x.status!=='cancelled'&&m.status!=='cancelled'&&m.phase==='regular'))throw Error('A team already has a regular fixture on that date');next.matches=next.matches.filter(x=>x.id!==m.id);next.matches.push(m);validate(next);editing=null;await save(next)}catch(err){report(err,'form-error')}};
  if(el('cancel-edit'))el('cancel-edit').onclick=()=>{editing=null;render()};
 }
 if(el('export')){
  el('export').onclick=()=>download('season.json',season);
  el('complete').onchange=async e=>{let next=structuredClone(season);next.rules.scheduleComplete=e.target.checked;try{await save(next)}catch(err){e.target.checked=season.rules.scheduleComplete;report(err)}};
  el('snap').onclick=async()=>{let next=structuredClone(season);next.snapshots.push(snapshot(season,new Date().toISOString()));try{await save(next)}catch(err){report(err)}};
  document.querySelectorAll('[data-snapshot]').forEach(b=>b.onclick=()=>download('snapshot-'+b.dataset.snapshot+'.json',season.snapshots[Number(b.dataset.snapshot)]));
  el('import').onclick=()=>el('file').click();
  el('file').onchange=async e=>{try{let file=e.target.files[0];if(!file)return;let parsed=validate(JSON.parse(await file.text()));if(!Array.isArray(parsed.snapshots)||!Array.isArray(parsed.venues)||!parsed.rules)throw Error('Missing season metadata');if(confirm('Replace local season data with this file?'))await save(parsed)}catch(err){el('data-message').textContent=err.message}};
  el('reset').onclick=async()=>{if(confirm('Discard local edits and reload the committed season data?')){try{if(localDraft){const r=await fetch(draftURL,{method:'DELETE',headers:draftHeaders});if(!r.ok)throw Error('Could not reset local draft')}else localStorage.removeItem(KEY);season=structuredClone(base);render()}catch(err){report(err)}}};
  el('rename').onsubmit=async e=>{e.preventDefault();let v=new FormData(e.target),next=structuredClone(season);let t=next.teams.find(t=>t.id===Number(v.get('team')));t.name=v.get('name').trim();t.nameNeedsVerification=false;try{await save(next)}catch(err){report(err)}};
 }
}
el('division').onchange=e=>{division=e.target.value;editing=null;selected=season.teams.find(t=>t.division===division).id;render()};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(publicMode&&b.dataset.view==='data')return;view=b.dataset.view;editing=null;render()});
render();
