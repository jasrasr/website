'use strict';
const $ = id => document.getElementById(id);
let busy = false;
let next;
function draw(s) {
  const set = (id, value) => { if ($(id).textContent !== String(value)) $(id).textContent = value; };
  set('clock', s.seconds + ' s');
  s.phase === 'playing' ? $('clock').setAttribute('aria-label', 'Seconds remaining') : $('clock').setAttribute('aria-label', 'Round time in seconds');
  for (const i of [0, 1]) {
    set('p' + (i + 1), s.players[i]?.score ?? 0);
    set('b' + (i + 1), s.players[i] ? (s.mode === 'practice' ? 'Simulated ball' : 'Ball seen') : 'Ball not seen');
  }
  const p1 = s.players[0]?.score ?? 0, p2 = s.players[1]?.score ?? 0;
  set('message', s.phase === 'finished' ? (p1 === p2 ? 'Tie game!' : 'Player ' + (p1 > p2 ? 1 : 2) + ' wins!') :
    s.phase === 'playing' ? (s.mode === 'practice' ? 'Practice round. Tap a simulator button to score.' : 'Live round! Toss your ball to score.') :
    'Optional: toss each ball in player order before starting.');
  $('start').disabled = $('practice').disabled = s.phase === 'playing';
  const sim = s.mode === 'practice' && s.phase === 'playing';
  $('sim').hidden = !sim;
  $('sim').style.display = sim ? 'flex' : 'none';
}
async function request(path, method) {
  const r = await fetch(path, { method, cache: 'no-store' });
  if (!r.ok) throw new Error('Scoreboard request failed');
  return r.json();
}
function poll() {
  clearTimeout(next);
  next = setTimeout(async () => {
    if (busy) return poll();
    busy = true;
    try { draw(await request('/state', 'GET')); }
    catch { $('message').textContent = 'Can’t reach the game. Check the terminal.'; }
    finally { busy = false; poll(); }
  }, 250);
}
let actions = Promise.resolve();
for (const [id, path] of Object.entries({
  start: '/start', practice: '/practice', reset: '/reset',
  toss1: '/simulate/1', toss2: '/simulate/2',
})) $(id).addEventListener('click', () => {
  actions = actions.then(async () => {
    while (busy) await new Promise(resolve => setTimeout(resolve, 50));
    busy = true;
    try { draw(await request(path, 'POST')); }
    catch { $('message').textContent = 'Can’t reach the game. Check the terminal.'; }
    finally { busy = false; poll(); }
  });
});
poll();
