'use strict';
function createGame(now = () => performance.now()) {
  let players = [], end = 0, mode = 'live';
  function state() {
    const remaining = Math.max(0, end - now());
    return { mode, phase: !end ? 'ready' : remaining ? 'playing' : 'finished',
      seconds: end ? Math.ceil(remaining / 1000) : 30,
      players: players.map(({ id, score }) => ({ id, score })) };
  }
  function start(simulate) {
    if (state().phase === 'playing') return false;
    const next = simulate ? 'practice' : 'live';
    if (next !== mode) players = [];
    mode = next;
    if (simulate) players = ['practice-1', 'practice-2'].map(id => ({ id, score: 0 }));
    for (const player of players) player.score = 0;
    end = now() + 30_000;
    return true;
  }
  function toss(event, simulated = false) {
    if (!event || event.eventType !== 'toss' ||
        typeof event.ballId !== 'string' || !event.ballId || event.ballId.length > 100 ||
        !Number.isFinite(event.time) || event.time < 0 ||
        simulated !== (mode === 'practice')) return false;
    const phase = state().phase;
    if (phase === 'finished') return false;
    let player = players.find(p => p.id === event.ballId);
    if (!player && !simulated && players.length < 2) {
      player = { id: event.ballId, score: 0, seen: new Set() };
      players.push(player);
    }
    if (!player || phase !== 'playing') return false;
    if (!simulated) {
      if (player.seen.has(event.time)) return false;
      if (player.seen.size >= 512) player.seen.delete(player.seen.values().next().value);
      player.seen.add(event.time);
    }
    player.score++;
    return true;
  }
  return { state, start, toss, reset() { players = []; end = 0; mode = 'live'; } };
}
module.exports = { createGame };
