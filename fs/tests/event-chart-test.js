// Run with: node fs/tests/event-chart-test.js  (synthetic data only)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../index.php'), 'utf8');
const code = source.slice(source.indexOf('const chartTimezone ='), source.indexOf('\nrenderActivityCards(); drawChart(); window.addEventListener'));
const dashes = [], strokes = [];
const ctx = new Proxy({}, {get: (t, k) => t[k] || ((...a) => {
    if (k === 'measureText') return {width: 7};
    if (k === 'setLineDash') dashes.push(a[0]);
    if (k === 'stroke') strokes.push(ctx.strokeStyle);
}), set: (t, k, v) => { t[k] = v; return true; }});
const canvas = {parentElement: {clientWidth: 320, scrollWidth: 1000, scrollLeft: 0}, style: {}, getContext: () => ctx,
    setAttribute() {}, getBoundingClientRect: () => ({left: 0, top: 0}), addEventListener() {}};
const axis = () => ({replaceChildren() {}});
const document = {getElementById: id => id === 'unresolved-axis' || id === 'activity-axis' ? axis() : null,
    querySelectorAll: () => [], createElement: () => ({style: {}})};
const sandbox = {canvas, unresolvedAxis: axis(), activityAxis: axis(), trendAnalysis: {innerHTML: ''}, note: {},
    entries: [], window: {devicePixelRatio: 1}, Intl, Date, document};
vm.createContext(sandbox); vm.runInContext(code, sandbox);
const agg = e => JSON.parse(JSON.stringify(sandbox.dailyChartSamples(e)));
const snap = (at, n, event) => ({capturedAt: at, unresolved: n, activity: {newTickets: 1, resolved: 1, closed: 0}, ...(event ? {eventActivity: event} : {})});
const ev = days => ({ok: true, days});
const entries = [
    snap('2026-12-17T15:00:00Z', 40),
    snap('2026-12-18T14:00:00Z', 42, ev({'2026-12-17': {new: 3, resolved: 1, closed: 0, completed: 1}, '2026-12-18': {new: 1, resolved: 0, closed: 0, completed: 0}})),
    snap('2026-12-18T19:00:00Z', 41, ev({'2026-12-17': {new: 4, resolved: 2, closed: 1, completed: 3}, '2026-12-18': {new: 2, resolved: null, closed: null, completed: null}})),
    snap('2026-12-18T20:00:00Z', 41, {ok: false, error: 'x'})
];
const days = agg(entries);
assert.equal(days.length, 2);
assert.equal(days[0].eventNew, 4, 'Latest pull wins for a restated day');
assert.equal(days[0].eventCompleted, 3);
assert.equal(days[0].eventResolved, 2); assert.equal(days[0].eventClosed, 1);
assert.equal(days[1].eventNew, 2);
assert.equal(days[1].eventCompleted, 0, 'A blank (null) completed does not overwrite an earlier known value');
assert.equal(days[1].newTickets, 3, 'Original snapshot-diff counts (summed across three Dec 18 pulls) are untouched');
assert.equal(agg([snap('2026-12-18T14:00:00Z', 5)])[0].eventNew, null, 'No event data stays unknown, not zero');
sandbox.entries = entries; sandbox.drawChart();
assert.ok(dashes.some(d => d.length === 2 && d[0] === 2), 'Event series draw as dotted lines');
assert.ok(source.includes('data-chart-series="eventNew"') && source.includes('data-chart-series="eventCompleted"'));
console.log('Event chart checks passed.');
