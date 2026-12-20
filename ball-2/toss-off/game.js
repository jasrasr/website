'use strict';
const defaults = { players: 2, mode: 'against', min: 1, goal: 100, tolerance: 1, bust: 'end-round', unit: 'feet', count: true, speak: false, milestone: 0, impactThreshold: 0, autoImpact: false, autoCatch: true };
const factor = { feet: 0.3048, meters: 1 };
const round = n => Math.round(n * 1e6) / 1e6;
const cleanName = (name, fallback) => typeof name === 'string' ? (name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 40) || fallback) : fallback;
function createGame() {
  let players = [], serial = 0, phase = 'ready', mode = 'live', settings = { ...defaults }, message = '';
  let id = null;
  const autoTracks = new Map();
  const fresh = (id = null) => ({ id, pending: false, estimate: null, peakG: null, landing: null, attempts: 0, measured: 0, measuredTotal: 0, lastHeight: null, qualified: 0, streak: 0, total: 0, out: false, last: null, seen: null, flight: null, sampleTime: -1 });
  function state() {
    const shown = players.slice(0, settings.players).map(({ seen, flight, landing, sampleTime, ...p }) => p);
    const height = round(shown.reduce((sum,p) => sum+p.total, 0));
    const throws = shown.reduce((sum,p)=>sum+p.attempts,0);
    const measured = shown.reduce((sum,p)=>sum+p.measured,0);
    const measuredTotal = round(shown.reduce((sum,p)=>sum+p.measuredTotal,0));
    const scoreRows = [];
    if (phase === 'finished' && mode === 'live' && settings.saveScores && shown.some(p => p.qualified)) {
      const convert = factor[settings.unit], team = settings.players === 2 && settings.mode === 'together';
      if (team) {
        scoreRows.push({ name: settings.teamName, group: 'team', streak: shown.reduce((sum,p)=>sum+p.streak,0),
          total: height * convert, average: height * convert / shown.reduce((sum,p)=>sum+p.qualified,0) });
      } else {
        for (const [i,p] of shown.entries()) if (p.qualified) {
          scoreRows.push({ name: settings['player' + (i+1)], group: 'player', streak: p.streak,
            total: p.total * convert, average: p.total * convert / p.qualified });
        }
      }
    }
    return { id, phase, mode, settings, message, players: shown, height, throws, measured, measuredTotal, scoreRows };
  }
  function start(simulate, options = {}) {
    if (phase === 'playing') return false;
    const read = (key, fallback, min, max) =>
      Number.isFinite(options[key]) && options[key] >= min && options[key] <= max ? options[key] : fallback;
    settings = {
      players: options.players === 1 ? 1 : 2, mode: options.mode === 'together' ? 'together' : 'against',
      unit: options.unit === 'meters' ? 'meters' : 'feet',
      min: read('min', options.unit === 'meters' ? 0.3048 : 1, 0, Infinity), goal: read('goal', 100, 0.01, 10000),
      bust: options.bust === 'player-out' ? 'player-out' : 'end-round', count: options.count !== false,
      impactThreshold: read('impactThreshold', 0, 0, 200), autoImpact: options.autoImpact === true,
      autoCatch: options.autoCatch !== false, speak: options.speak === true, milestone: Math.floor(read('milestone', 0, 0, 10000)),
    };
    settings.teamName = cleanName(options.teamName, 'Together');
    settings.player1 = cleanName(options.player1, 'Player 1');
    settings.player2 = cleanName(options.player2, 'Player 2');
    settings.saveScores = options.saveScores !== false;
    settings.tolerance = read('tolerance', Math.min(settings.goal / 100, settings.unit === 'feet' ? 1 : 0.3048), 0, settings.goal);
    mode = simulate ? 'practice' : 'live';
    players = Array.from({length: settings.players}, (_, i) => fresh(simulate ? 'practice-' + (i+1) : null));
    autoTracks.clear();
    phase = 'playing';
    id = Date.now() + '-' + ++serial;
    message = simulate ? 'Enter a height, then simulate a catch or drop.' : settings.autoCatch
      ? 'Toss each ball in player order. Heights are scored automatically; use Drop when needed.'
      : 'Toss each ball in player order. Confirm catches and drops on the scoreboard.';
    return true;
  }
  function autoSensor(event) {
    // Toss packets may repeat during a single flight. Count completed raw flight windows instead.
    if (event.eventType !== 'stream' || !Array.isArray(event.samples) || !Array.isArray(event.modes)) return false;
    let p = players.find(p => p.id === event.ballId);
    if (p?.out || (!p && players.every(player => player.id))) return false;
    if (!autoTracks.has(event.ballId)) {
      if (autoTracks.size >= 8) return false;
      autoTracks.set(event.ballId, { ts: -1, flight: null, armed: false, lockUntil: -1, landing: null });
    }
    const t = autoTracks.get(event.ballId);
    for (let i = 0; i < Math.min(event.samples.length, event.modes.length); i++) {
      const sample = event.samples[i], motion = event.modes[i], ts = sample?.timestamp;
      if (!Number.isFinite(ts) || ts < 0 || ts <= t.ts || typeof motion !== 'string') continue;
      if (ts - t.ts > 0.12) { t.flight = null; t.armed = false; }
      t.ts = ts;
      if (t.landing) {
        const { end, height } = t.landing;
        const a = sample.accel;
        if (ts <= end && Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)) {
          t.landing.peak = Math.max(t.landing.peak ?? 0, Math.hypot(...a) / 9.80665);
        }
        if (ts < end) continue;
        const peak = t.landing.peak;
        t.landing = null;
        t.lockUntil = ts + 0.18; // Avoid treating the first bounce as a new throw.
        if (!p || p.out || !p.pending || phase !== 'playing') break;
        p.peakG = peak === null ? null : round(peak);
        const drop = settings.autoImpact && settings.impactThreshold > 0 && peak !== null && peak >= settings.impactThreshold;
        record(players.indexOf(p), drop ? 'drop' : 'catch', height);
        if (phase !== 'playing' || p.out) break;
        continue;
      }
      if (motion === 'FreeFalling') {
        if (t.armed && ts >= t.lockUntil) t.flight ??= ts;
        else t.armed = false;
        continue;
      }
      t.armed = true;
      if (t.flight === null) continue;
      const seconds = ts - t.flight;
      t.flight = null;
      if (seconds < 0.12 || seconds > 2.5) continue;
      if (!p) {
        p = players.find(player => !player.id);
        if (!p) break;
        p.id = event.ballId;
      }
      const height = round(9.80665 * seconds ** 2 / 8 / factor[settings.unit]);
      p.pending = true;
      p.attempts++;
      p.estimate = height;
      p.peakG = null;
      const a = sample.accel;
      t.landing = { end: ts + 0.12, height, peak: Array.isArray(a) && a.length === 3 &&
        a.every(Number.isFinite) ? Math.hypot(...a) / 9.80665 : null };
    }
    return true;
  }
  function sensor(event) {
    if (phase !== 'playing' || mode !== 'live' || !event || !['toss','stream'].includes(event.eventType) ||
        typeof event.ballId !== 'string' || !event.ballId || event.ballId.length > 100 ||
        !Number.isFinite(event.time) || event.time < 0) return false;
    if (settings.autoCatch) return autoSensor(event);
    let p = players.find(p => p.id === event.ballId);
    if (!p && event.eventType === 'toss') {
      p = players.find(p => !p.id);
      if (p) p.id = event.ballId;
    }
    if (!p || p.out) return false;
    if (event.eventType === 'toss') {
      if (p.seen !== null && event.time <= p.seen) return false;
      p.estimate = null; p.peakG = null; p.landing = null;
      p.attempts++;
      p.seen = event.time; p.pending = true; return true;
    }
    if (!Array.isArray(event.samples) || !Array.isArray(event.modes)) return false;
    for (let i=0;i<Math.min(event.samples.length,event.modes.length);i++) {
      const ts = event.samples[i]?.timestamp;
      if (!Number.isFinite(ts) || ts <= p.sampleTime) continue;
      const gap = ts - p.sampleTime;
      p.sampleTime = ts;
      if (gap > 0.12) { p.flight = null; p.landing = null; }
      if (p.landing && ts > p.landing.end) {
        const peak = p.landing.peak;
        p.landing = null; p.peakG = peak === null ? null : round(peak);
        if (p.peakG !== null && settings.autoImpact && settings.impactThreshold > 0 &&
            p.peakG >= settings.impactThreshold && p.pending) {
          record(players.indexOf(p), 'drop'); break;
        }
      }
      if (event.modes[i] === 'FreeFalling') {
        p.flight ??= ts;
      } else if (p.flight !== null) {
        const seconds = ts - p.flight;
        p.flight = null;
        if (p.pending && seconds >= 0.12 && seconds <= 2.5) {
          p.estimate = round(9.80665 * seconds ** 2 / 8 / factor[settings.unit]);
          p.landing = { end: ts + 0.12, peak: null };
        }
      }
      const a = event.samples[i]?.accel;
      if (p.landing && Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)) {
        p.landing.peak = Math.max(p.landing.peak ?? 0, Math.hypot(...a) / 9.80665);
      }
    }
    return true;
  }
  function resetStream() {
    autoTracks.clear();
    if (settings.autoCatch) for (const p of players) p.pending = false;
    for (const p of players) { p.seen = null; p.flight = null; p.sampleTime = -1; p.estimate=null; p.landing=null; p.peakG=null; }
  }
  function record(index, outcome, height) {
    const p = players[index];
    if (phase !== 'playing' || !p || p.out || (mode === 'live' && outcome === 'catch' && !p.pending)) return false;
    if (outcome === 'catch' && (!Number.isFinite(height) || height <= 0)) return false;
    if (!['catch','drop'].includes(outcome)) return false;
    if (mode === 'practice' || (!settings.autoCatch && !p.pending)) p.attempts++;
    const measuredHeight = outcome === 'catch' ? height : p.pending ? p.estimate : null;
    p.lastHeight = measuredHeight;
    if (measuredHeight !== null) {
      p.measured++;
      p.measuredTotal = round(p.measuredTotal + measuredHeight);
    }
    p.pending = false; p.estimate = null; p.landing = null;
    const shared = settings.players === 2 && settings.mode === 'together';
    function bust(reason) {
      p.out = true; p.last = reason;
      message = 'Player ' + (index+1) + ' bust: ' + reason;
      if (shared || settings.bust === 'end-round' || players.every(p => p.out)) {
        phase = 'finished';
        if (settings.players === 2 && !shared && settings.bust === 'end-round') message += '. Player ' + (2-index) + ' wins!';
      }
    }
    if (outcome === 'drop') { bust('Dropped ball'); return true; }
    if (height + 1e-6 < settings.min) { p.last = 'Below minimum'; message = 'Below the minimum. No score.'; return true; }
    const total = shared ? state().height : p.total;
    if (round(total + height) > settings.goal) { bust('Over the height goal'); return true; }
    p.total = round(p.total + height); p.qualified++;
    if (settings.count) p.streak++;
    const automatic = mode === 'live' && settings.autoCatch;
    p.last = automatic ? 'Toss scored' : 'Clean catch';
    message = 'Player ' + (index+1) + (automatic ? ': toss scored.' : ': clean catch.');
    if (round(total + height) >= round(settings.goal - settings.tolerance)) {
      phase = 'finished';
      message = (shared ? 'Team wins!' : settings.players === 1 ? 'You win!' : 'Player ' + (index+1) + ' wins!') + ' Within the winning range.';
    }
    else if (settings.count && settings.milestone && p.streak % settings.milestone === 0) message += ' Milestone: ' + p.streak + ' catches!';
    return true;
  }
  function restart() {
    if (phase === 'ready') return false;
    const ids = players.map(p => p.id);
    phase = 'ready';
    start(mode === 'practice', settings);
    for (const [i, player] of players.entries()) player.id = ids[i] ?? player.id;
    message = 'Round restarted. Scores cleared; same settings.';
    return true;
  }
  return { state, start, sensor, resetStream, record, restart,
    finish() { if (phase === 'playing') { phase = 'finished'; message = 'Round finished.'; } },
    reset() { players = []; phase = 'ready'; id = null; message = ''; } };
}
module.exports = { createGame, defaults };
