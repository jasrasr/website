'use strict';
const $ = id => document.getElementById(id);
const keys = ['players','mode','unit','min','goal','tolerance','bust','count','speak','milestone','impactThreshold','autoImpact'];
const storage = 'ball2-toss-count-scores-v1';
let scores = [];
try { scores = JSON.parse(localStorage.getItem(storage)) || []; if (!Array.isArray(scores)) scores = []; } catch {}
const cards = [0,1].map(i => {
  const c = $('card').content.firstElementChild.cloneNode(true);
  c.querySelector('h2').textContent = 'Player ' + (i+1);
  for (const outcome of ['catch','drop']) c.querySelector('.' + outcome).onclick = () => {
    const height = c.querySelector('input').valueAsNumber;
    if (outcome === 'catch' && !c.querySelector('input').reportValidity()) return;
    action('/record', { player:i, outcome, height });
  };
  $('boards').append(c); return c;
});
let busy = false, next, spoken = '', shownRound = null, initialized = false;
const fmt = (v, places = 2) => Number(v).toLocaleString(undefined,{maximumFractionDigits:places});
function set(el, value) { if(el.textContent !== String(value)) el.textContent=value; }
function rank() {
  const metric = $('metric').value, today = new Date().toDateString();
  const list = scores.filter(s => $('period').value !== 'today' || new Date(s.when).toDateString() === today)
    .sort((a,b) => b[metric]-a[metric]).slice(0,10);
  $('leaders').replaceChildren(...list.map(s => {
    const li = document.createElement('li'), v = s[metric];
    const display = metric === 'streak' ? v : fmt(s.unit === 'feet' ? v/0.3048 : v) + ' ' + (s.unit === 'feet' ? 'ft' : 'm');
    li.textContent = s.name + ' · ' + display + ' · ' + new Date(s.when).toLocaleDateString();
    return li;
  }));
}
function store() { try { localStorage.setItem(storage,JSON.stringify(scores)); } catch {} }
function draw(s) {
  const active = s.phase === 'playing', inSetup = s.phase === 'ready';
  const setupChanged = $('setup').hidden === inSetup;
  $('setup').hidden = !inSetup;
  $('scoreboard').hidden = inSetup;
  if (setupChanged) $(inSetup ? 'setupTitle' : 'scoreTitle').focus();
  const style = $('playStyle');
  style.options[1].disabled = !s.liveAvailable;
  if (!initialized) { style.value = s.liveAvailable ? 'live' : 'practice'; initialized = true; }
  if (!s.liveAvailable && style.value === 'live') style.value = 'practice';
  set($('launchHint'), s.liveAvailable ? 'Live receiver is ready. You can also choose Practice.' : 'Practice mode is available. Restart PowerShell with -Live to enable the phone receiver.');
  $('play').disabled = !inSetup;
  const foot = s.settings.unit === 'feet', unit = foot ? 'ft' : 'm';
  $('total').hidden = s.phase === 'ready' || s.settings.players !== 2 || s.settings.mode !== 'together';
  set($('total'), 'Together: ' + fmt(s.height) + ' / ' + fmt(s.settings.goal) + ' ' + unit);
  keys.forEach(k => { $(k).disabled = active; });
  $('finish').disabled=!active;
  $('restart').disabled=inSetup;
  set($('message'), s.message || '');
  cards.forEach((card,i) => {
    const p=s.players[i], input=card.querySelector('input');
    card.hidden=!p;
    if (!p) return;
    set(card.querySelector('strong'), (s.settings.count ? p.streak + ' in a row · ' : '') + fmt(p.total) + ' ' + unit);
    set(card.querySelector('small'), [
      p.out ? 'Busted' : p.pending ? 'Toss detected' : p.id ? 'Ball ready' : 'Waiting for ball',
      p.last,
      p.peakG === null ? '' : fmt(p.peakG,1) + ' g landing peak' +
        (s.settings.impactThreshold && p.peakG >= s.settings.impactThreshold ? ' (hard impact)' : ''),
    ].filter(Boolean).join(' · '));
    if (shownRound!==s.id) { input.value=s.mode==='practice'?'2':''; delete input.dataset.estimate; }
    if (p.estimate===null) delete input.dataset.estimate;
    else if (input.dataset.estimate!==String(p.estimate)) {
      if (document.activeElement!==input) { input.value=String(p.estimate); input.dataset.estimate=String(p.estimate); }
    }
    card.querySelector('.catch').disabled=!active || p.out || (s.mode==='live' && !p.pending);
    card.querySelector('.drop').disabled=!active || p.out;
    input.disabled=card.querySelector('.catch').disabled;
    input.setAttribute('aria-label','Player ' + (i+1) + ' toss height in ' + s.settings.unit);
  });
  shownRound=s.id;
  if (s.phase==='finished' && s.mode==='live' && s.id && s.players.some(p=>p.qualified) && !scores.some(x=>x.round===s.id)) {
    const multiplier=foot ? .3048 : 1;
    for (const [i,p] of s.players.entries()) if (p.qualified) scores.unshift({round:s.id,name:'Player '+(i+1),when:Date.now(),unit:s.settings.unit,streak:p.streak,total:p.total*multiplier,average:p.total*multiplier/p.qualified});
    if (s.settings.players===2 && s.settings.mode==='together') scores.unshift({round:s.id,name:'Together',when:Date.now(),unit:s.settings.unit,streak:s.players.reduce((a,p)=>a+p.streak,0),total:s.height*multiplier,average:s.height*multiplier/s.players.reduce((a,p)=>a+p.qualified,0)});
    scores=scores.slice(0,300); store();rank();
  }
  const announce=s.id+':'+s.players.map(p=>p.streak).join(',');
  if(s.settings.speak && s.settings.count && announce!==spoken && s.players.some(p=>p.streak) && window.speechSynthesis) {
    speechSynthesis.speak(new SpeechSynthesisUtterance(s.players.map((p,i)=>'Player '+(i+1)+', '+p.streak).join('. ')));
  }
  spoken=announce;
}
async function request(path, body) {
  const r=await fetch(path,body===undefined? {cache:'no-store'} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if (!r.ok) throw new Error(r.status===422?'Enter a valid height and confirm the pending toss.':'Can’t reach the local game.');
  return r.json();
}
function poll() {
  clearTimeout(next);
  next=setTimeout(async()=>{if (busy) return poll();busy=true;
    try{draw(await request('/state'));}catch(e){set($('message'),e.message);}
    finally{busy=false;poll();}
  },300);
}
let queue=Promise.resolve();
function action(path, body={}) {
  queue=queue.then(async()=>{
    while(busy)await new Promise(resolve=>setTimeout(resolve,50));
    busy=true;
    try{draw(await request(path,body));}catch(e){set($('message'),e.message);}
    finally{busy=false;poll();}
  });
}
function settings() {
  $('tolerance').max = $('goal').value;
  const out={};
  for(const key of keys) {
    const e=$(key);
    if (!e.reportValidity()) return null;
    out[key]=e.type==='checkbox'? e.checked : e.type==='number'? e.valueAsNumber : key==='players'? Number(e.value) : e.value;
  }
  return out;
}
let previousUnit=$('unit').value;
$('unit').onchange=()=>{
  const unit=$('unit').value, ratio=previousUnit==='feet'?0.3048:1/0.3048;
  if (unit!==previousUnit) for(const key of ['goal','min','tolerance']) if(Number.isFinite($(key).valueAsNumber)) $(key).value=String(Math.round($(key).valueAsNumber*ratio*1e6)/1e6);
  previousUnit=unit;
};
$('setupForm').onsubmit=event=>{
  event.preventDefault();
  const s=settings();
  if(s) action($('playStyle').value==='live' ? '/start' : '/practice',s);
};
$('finish').onclick=()=>action('/finish');
$('restart').onclick=()=>{
  if (!$('finish').disabled && !confirm('Restart this round and clear its score?')) return;
  action('/restart');
};
$('reset').onclick=()=>{
  if (!$('finish').disabled && !confirm('Leave this round and return to setup?')) return;
  action('/reset');
};
$('metric').onchange=$('period').onchange=rank;
$('clear').onclick=()=>{if(confirm('Clear saved scores in this browser?')){scores=[];store();rank();}};
rank();poll();
