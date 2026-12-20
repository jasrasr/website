'use strict';
const $ = id => document.getElementById(id);
const keys = ['players','mode','unit','min','goal','tolerance','bust','count','speak','milestone','impactThreshold','autoImpact','autoCatch','manualDrop','rotationBonus','rotationsPerStep','rotationPercent','rotationCap','teamName','player1','player2','saveScores'];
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
  c.querySelector('.done').onclick = () => action('/done', { player:i });
  $('boards').append(c); return c;
});
let busy = false, next, spoken = '', shownRound = null, initialized = false;
const fmt = (v, places = 2) => Number(v).toLocaleString(undefined,{maximumFractionDigits:places});
function set(el, value) { if(el.textContent !== String(value)) el.textContent=value; }
function rank() {
  const metric = $('metric').value, today = new Date().toDateString();
  const list = scores.filter(s => $('period').value !== 'today' || new Date(s.when).toDateString() === today)
    .filter(s => $('resultsGroup').value === 'all' || (s.group || 'player') === $('resultsGroup').value)
    .sort((a,b) => b[metric]-a[metric]).slice(0,10);
  $('leaders').replaceChildren(...list.map(s => {
    const li = document.createElement('li'), v = s[metric];
    const display = metric === 'streak' ? v : fmt(s.unit === 'feet' ? v/0.3048 : v) + ' ' + (s.unit === 'feet' ? 'ft' : 'm');
    li.textContent = s.name + ' · ' + display + ' · ' + new Date(s.when).toLocaleDateString();
    return li;
  }));
}
function store() { try { localStorage.setItem(storage,JSON.stringify(scores)); } catch {} }
function throwStats(attempts, measured, total, unit) {
  const average = measured ? fmt(total / measured) + ' ' + unit : '—';
  return attempts + (attempts === 1 ? ' throw' : ' throws') + ' · Measured total: ' +
    (measured ? fmt(total) + ' ' + unit : '—') + ' · Average: ' + average +
    (measured < attempts ? ' (' + measured + ' measured)' : '');
}
function draw(s) {
  set($('buildRevision'), s.version ? ' · v' + s.version : '');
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
  set($('total'), (s.settings.teamName || 'Together') + ': ' + fmt(s.height) + ' / ' + fmt(s.settings.goal) + ' ' + unit);
  $('teamStats').hidden = $('total').hidden;
  set($('teamStats'), throwStats(s.throws, s.measured, s.measuredTotal, unit));
  keys.forEach(k => { $(k).disabled = active; });
  if (!active) nameFields();
  const shared = s.settings.players === 2 && s.settings.mode === 'together';
  $('teamControls').hidden = !shared || !active;
  $('teamDone').disabled = !active || !shared;
  $('teamDone').setAttribute('aria-label', 'Done: ' + (s.settings.teamName || 'Together'));
  const result = s.result;
  $('result').hidden = !result;
  if (result) {
    $('result').dataset.kind = result.kind;
    set($('resultTitle'), {bust:'BUST!',win:'WIN!',done:'DONE'}[result.kind]);
    const summary = result.total == null ? 'Final scores locked' : result.name + ' · ' + fmt(result.total,6) + ' ' + unit;
    set($('resultDetail'), summary + (result.reason ? ' · ' + result.reason : '') +
      (result.winner ? ' · ' + result.winner + ' wins' : ''));
  }
  $('restart').disabled=inSetup;
  $('roundActive').value=active ? 'yes' : 'no';
  set($('message'), s.message || '');
  cards.forEach((card,i) => {
    const p=s.players[i], input=card.querySelector('input');
    card.hidden=!p;
    if (!p) return;
    set(card.querySelector('h2'), s.settings['player' + (i+1)] || 'Player ' + (i+1));
    const sideStatus = card.querySelector('.side-status');
    card.dataset.status = p.out ? 'bust' : p.done ? 'done' : '';
    sideStatus.hidden = !p.out && !p.done;
    set(sideStatus, p.out ? 'BUST' + (p.bustTotal === null ? '' : ' · ' + fmt(p.bustTotal,6) + ' ' + unit) : 'DONE · SCORE LOCKED');
    const rotationStats = card.querySelector('.rotation-stats');
    rotationStats.hidden = p.lastRotations === null || !s.settings.rotationBonus;
    set(rotationStats, fmt(p.lastRotations) + ' rotations · +' + fmt(p.lastBonus) + '%' +
      (p.lastScoredHeight === null ? '' : ' · ' + fmt(p.lastScoredHeight) + ' ' + unit + ' after bonus'));
    set(card.querySelector('strong'), (s.settings.count ? p.streak + ' in a row · ' : '') + fmt(p.total) + ' ' + unit);
    const lastHeight = p.pending ? p.estimate : p.lastHeight;
    const last = lastHeight === null ? '—' : fmt(lastHeight) + ' ' + unit + (p.pending ? ' estimated' : '');
    set(card.querySelector('.throw-stats'), throwStats(p.attempts, p.measured, p.measuredTotal, unit) + ' · Last: ' + last);
    set(card.querySelector('small'), [
      p.out ? 'Busted' : p.done ? 'Score locked' : p.pending ? 'Toss detected' : p.id ? 'Ball ready' : 'Waiting for ball',
      p.last,
      p.peakG === null ? '' : fmt(p.peakG,1) + ' g landing peak' +
        (s.settings.impactThreshold && p.peakG >= s.settings.impactThreshold ? ' (hard impact)' : ''),
    ].filter(Boolean).join(' · '));
    if (shownRound!==s.id) { input.value=s.mode==='practice'?'2':''; delete input.dataset.estimate; }
    if (p.estimate===null) delete input.dataset.estimate;
    else if (input.dataset.estimate!==String(p.estimate)) {
      if (document.activeElement!==input) { input.value=String(p.estimate); input.dataset.estimate=String(p.estimate); }
    }
    const automatic = s.mode === 'live' && s.settings.autoCatch;
    card.querySelector('.catch').hidden = automatic;
    input.closest('label').hidden = automatic;
    card.querySelector('.catch').disabled=!active || p.out || p.done || (s.mode==='live' && !p.pending);
    card.querySelector('.drop').hidden=automatic && !s.settings.manualDrop;
    card.querySelector('.drop').disabled=!active || p.out || p.done;
    card.querySelector('.done').hidden=shared || !active || p.out || p.done;
    input.disabled=card.querySelector('.catch').disabled;
    input.setAttribute('aria-label','Player ' + (i+1) + ' toss height in ' + s.settings.unit);
  });
  shownRound=s.id;
  if (s.scoreRows?.length && s.id && !scores.some(x=>x.round===s.id)) {
    for (const row of s.scoreRows) scores.unshift({ ...row, round:s.id, when:Date.now(), unit:s.settings.unit });
    scores=scores.slice(0,300); store();rank();teams();
  }
  const announce=s.id+':'+s.players.map(p=>p.streak).join(',');
  if(s.settings.speak && s.settings.count && announce!==spoken && s.players.some(p=>p.streak) && window.speechSynthesis) {
    speechSynthesis.speak(new SpeechSynthesisUtterance(s.players.map((p,i)=>'Player '+(i+1)+', '+p.streak).join('. ')));
  }
  spoken=announce;
}
async function request(path, body) {
  const r=await fetch(path,body===undefined? {cache:'no-store'} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if (!r.ok) throw new Error(r.status===409?'That score is already locked.':r.status===422?'Enter a valid height and confirm the pending toss.':'Can’t reach the local game.');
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
$('teamDone').onclick=()=>action('/done',{ player:null });
$('restart').onclick=()=>{
  if (!$('restart').disabled && $('roundActive').value === 'yes' && !confirm('Restart this round and clear its score?')) return;
  action('/restart');
};
$('reset').onclick=()=>{
  if ($('roundActive').value === 'yes' && !confirm('Leave this round and return to setup?')) return;
  action('/reset');
};
function teams() {
  const seen = new Map();
  for (const s of scores) {
    if (s.group !== 'team' || !s.name) continue;
    const key = s.name.toLocaleLowerCase();
    if (!seen.has(key)) seen.set(key,s.name);
  }
  $('previousTeams').replaceChildren(...[...seen.values()].sort((a,b)=>a.localeCompare(b)).map(name=>{
    const option = document.createElement('option'); option.value=name; return option;
  }));
}
function nameFields() {
  const solo = $('players').value === '1';
  $('mode').disabled = solo;
  $('teamField').hidden = solo || $('mode').value !== 'together';
  $('player2Field').hidden = solo;
}
$('players').onchange=$('mode').onchange=nameFields;
$('metric').onchange=$('period').onchange=$('resultsGroup').onchange=rank;
$('clear').onclick=()=>{if(confirm('Clear saved scores in this browser?')){scores=[];store();rank();teams();}};
rank();teams();nameFields();poll();
