// Run with: node fs/tests/daily-chart-test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../index.php'), 'utf8');
const scriptEnd = source.indexOf('\nrenderActivityCards(); drawChart(); window.addEventListener');
const code = source.slice(source.indexOf("const chartTimezone ="), scriptEnd);
const labels = [], textStyles = [], lines = [], bars = [], segments = [], markers = [], listeners = {};
let currentPath = [];
const context2d = new Proxy({}, {get: (target, key) => target[key] || ((...args) => {
    if (key === 'measureText') return {width:String(args[0]).length*7};
    if (key === 'fillText') {
      labels.push(args);
      textStyles.push({args, color: context2d.fillStyle, alpha: context2d.globalAlpha});
    }
    if (key === 'setLineDash') lines.push(args[0]);
    if (key === 'fillRect') bars.push({args,color:context2d.fillStyle,alpha:context2d.globalAlpha});
    if (key === 'beginPath') currentPath = [];
    if (key === 'moveTo' || key === 'lineTo') currentPath.push(args);
    if (key === 'stroke') segments.push({points:currentPath.slice(),color:context2d.strokeStyle,width:context2d.lineWidth,alpha:context2d.globalAlpha});
    if (key === 'arc') markers.push({args,color:context2d.fillStyle});
}), set: (target, key, value) => { target[key] = value; return true; }});
const canvas = {
    parentElement: {clientWidth: 320, scrollWidth: 1000, scrollLeft: 0},
    style: {}, getContext: () => context2d, setAttribute: () => {},
    getBoundingClientRect: () => ({left:0, top:0}),
    addEventListener: (name, callback) => { listeners[name] = callback; }
};
const controls = ['unresolved','newTickets','completed','eventNew','eventCompleted'].map(key => ({
    dataset:{chartSeries:key}, checked:true,
    addEventListener(name, callback) { this.change=callback; }
}));
const picker = {value:'',disabled:false,options:[],
    replaceChildren(...options) { this.options=options; },
    addEventListener(name, callback) { this.change=callback; }
};
const axis = () => ({labels:[],replaceChildren(...labels) { this.labels=labels; }});
const axes = {unresolved:axis(),activity:axis()};
const trendAnalysis = {innerHTML:''};
const document = {
    getElementById:id=>id==='trend-day'?picker:id==='unresolved-axis'?axes.unresolved:id==='activity-axis'?axes.activity:null,
    querySelectorAll:()=>controls,
    createElement:()=>({style:{}})
};
const sandbox = {
    canvas, unresolvedAxis:axes.unresolved, activityAxis:axes.activity, trendAnalysis,
    note:{}, entries:[], window:{devicePixelRatio:2}, Intl, Date, document
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const aggregate = entries => JSON.parse(JSON.stringify(sandbox.dailyChartSamples(entries)));
const entry = (capturedAt, unresolved) => ({capturedAt, unresolved});
const data = [
    entry('2026-09-02T01:00:00Z', 81), // Sep 1, 9 PM Eastern
    entry('2026-09-01T10:00:00-04:00', 90),
    entry('2026-09-02T02:00:00Z', 81), // Same day/count still one point
    entry('2026-09-02T05:00:00Z', 80), // Sep 2 Eastern
    entry('2026-09-04T09:00:00-04:00', 80), // Same count on another day stays visible
    entry('invalid', 999), entry('2026-09-03T12:00:00Z', null)
];
const original = JSON.stringify(data);
const days = aggregate(data);
assert.deepEqual(days.map(d => d.value), [81,80,80]);
assert.equal(days[0].time, Date.parse('2026-09-02T02:00:00Z'));
assert.equal(days[0].day, Date.UTC(2026,8,1));
assert.equal(JSON.stringify(data), original, 'Raw history must not change');
assert.equal(days[2].day-days[1].day, 2*86400000);
assert.deepEqual(aggregate([]), []);
assert.deepEqual(aggregate([entry('2026-09-01T12:00:00Z',0)]).map(d=>d.value), [0]);
// Eastern DST transition still yields one point per calendar date.
assert.deepEqual(aggregate([
    entry('2026-11-01T05:30:00Z',5), entry('2026-11-01T06:30:00Z',4),
    entry('2026-11-02T06:30:00Z',3)
]).map(d=>d.value), [4,3]);
sandbox.entries = data;
sandbox.drawChart();
assert.equal(canvas._trendHits.length, 3);
assert.equal(axes.unresolved.labels.length,5,'The fixed unresolved axis renders five labels');
assert.equal(axes.activity.labels.length,5,'The fixed activity axis remains visible when activity is unavailable');
assert.match(source,/<div class="trend-shell">\s*<div[^>]+id="unresolved-axis"[^>]*><\/div>\s*<div class="trend-viewport"[\s\S]*<\/div>\s*<div[^>]+id="activity-axis"[^>]*><\/div>/,
    'Both axes are outside the horizontally scrolling plot');
assert.ok(source.indexOf('aria-label="Ticket summary"') < source.indexOf('Daily ticket totals and activity'),
    'The headline count boxes appear above the chart');
assert.ok(source.indexOf('Daily ticket totals and activity') < source.indexOf('<h2 id="activity-title">Activity'),
    'The chart remains above the activity boxes');
const [a,b,c] = canvas._trendHits;
assert.ok(Math.abs((c.x-b.x)/(b.x-a.x)-1)<0.00001, 'Only recorded days occupy equally spaced axis slots');
assert.ok(lines.some(line=>line.length===2), 'Missing days use dashed connectors');
assert.deepEqual(labels.filter(label=>label[2]===257).map(label=>label[0]), ['9/1','9/2','9/4'], 'Only recorded days get ticks; missing Sep 3 is omitted');
const xAxisText = textStyles.filter(label=>label.args[2]===257 || label.args[2]===272);
assert.ok(xAxisText.length>0 && xAxisText.every(label=>label.color==='#93a4ba' && label.alpha===1),
    'X-axis dates use readable, full-opacity muted text');
listeners.click({clientX:b.x,clientY:b.y});
assert.match(sandbox.note.textContent,/Net change: -1 vs previous day/);
assert.match(sandbox.note.textContent,/Sep 2, 2026, 1:00 AM/);
assert.doesNotMatch(sandbox.note.textContent,/EDT|EST|GMT|UTC/);
listeners.click({clientX:c.x,clientY:c.y});
assert.match(sandbox.note.textContent,/Net change: 0 vs previous recorded day \(2 days earlier\)/);
for (const entries of [[],[entry('2026-09-01T12:00:00Z',0)]]) {
    sandbox.entries=entries; sandbox.drawChart();
    assert.equal(canvas._trendHits.length,entries.length);
}
sandbox.entries = Array.from({length:31},(_,i)=>entry(new Date(Date.UTC(2026,8,i+1,12)).toISOString(),100-i));
sandbox.drawChart();
assert.ok(parseFloat(canvas.style.width)>320, 'Mobile chart scrolls instead of overlapping daily ticks');
assert.equal(canvas._trendHits.length,31);
// A long gap must not create empty ticks or widen the chart by elapsed days.
labels.length = 0;
sandbox.entries = [entry('2026-01-01T12:00:00Z',80),entry('2026-09-01T12:00:00Z',80)];
sandbox.drawChart();
assert.equal(canvas._trendHits.length,2);
assert.equal(parseFloat(canvas.style.width),320);
assert.equal(labels.filter(label=>label[2]===272).length,2);
// One page-wide timezone note, with suffix-free summer and winter tooltips.
assert.equal((source.match(/All times are Eastern \(EDT\/EST\)/g) || []).length,1);
for (const [timestamp, expected] of [
    ['2026-07-01T12:00:00Z', 'Jul 1, 2026, 8:00 AM'],
    ['2026-01-01T12:00:00Z', 'Jan 1, 2026, 7:00 AM']
]) {
    sandbox.entries = [entry(timestamp,80)];
    sandbox.drawChart();
    const hit = canvas._trendHits[0];
    listeners.click({clientX:hit.x,clientY:hit.y});
    assert.ok(sandbox.note.textContent.includes(expected));
    assert.doesNotMatch(sandbox.note.textContent,/EDT|EST|GMT|UTC/);
}
console.log('Daily chart tests passed: daily latest, timezone/DST, gaps, zero, history preservation, fixed axes, section order, tap changes, mobile layout.');

const api = (time,value,activity,note='Automated Freshservice API snapshot.') =>
    ({capturedAt:time,unresolved:value,activity,note,source:'freshservice-api'});
const activity = (newTickets,resolved,closed) => ({newTickets,resolved,closed});
const activityHistory = [
    api('2026-09-04T16:00:00Z',70,{enteredUnresolved:3,exitedUnresolved:5,newTickets:2,assignedIn:1,reopened:0,resolved:4,closed:1,reassignedAway:0}),
    api('2026-09-07T16:00:00Z',70,{enteredUnresolved:0,exitedUnresolved:0,newTickets:0,assignedIn:0,reopened:0,resolved:0,closed:0,reassignedAway:0}),
    api('2026-09-09T09:00:00Z',70,{enteredUnresolved:0,exitedUnresolved:0,newTickets:0,assignedIn:0,reopened:0,resolved:0,closed:0,reassignedAway:0})
];
const activityDays = JSON.parse(JSON.stringify(sandbox.dailyActivitySamples(activityHistory)));
assert.equal(activityDays.length,3);
assert.equal(activityDays[0].newTickets,2);
assert.equal(activityDays[0].resolved + activityDays[0].closed,5);
assert.equal(sandbox.defaultActivityDay(activityDays,Date.parse('2026-09-09T09:00:00Z')).day,Date.UTC(2026,8,4),
    'An early current-day view defaults to the most recent completed date with changes');
const withTuesdayChanges = sandbox.dailyActivitySamples(activityHistory.concat(
    api('2026-09-08T16:00:00Z',69,{enteredUnresolved:1,exitedUnresolved:2,newTickets:1,assignedIn:0,reopened:0,resolved:2,closed:0,reassignedAway:0})
));
assert.equal(sandbox.defaultActivityDay(withTuesdayChanges,Date.parse('2026-09-09T09:00:00Z')).day,Date.UTC(2026,8,8));
assert.match(source,/Today is still in progress\. Activity totals may appear low or incomplete/);
const combined = [
    entry('2026-09-01T12:00:00Z',90), // manual only: activity unknown
    api('2026-09-02T12:00:00Z',88,activity(0,0,0),'Freshservice API baseline initialized.'),
    api('2026-09-03T12:00:00Z',86,activity(2,3,1)),
    api('2026-09-04T02:00:00Z',84,activity(1,2,1)), // still Sep 3 Eastern
    entry('2026-09-04T03:00:00Z',83), // manual latest does not erase activity
    api('2026-09-04T12:00:00Z',83,activity(0,0,0)), // known zero
    api('2026-09-06T12:00:00Z',82,{newTickets:2,resolved:1}) // closed missing => unknown completed
];
const combinedBefore=JSON.stringify(combined);
const totals=aggregate(combined.slice().reverse());
assert.deepEqual(totals.map(d=>d.value),[90,88,83,83,82]);
assert.deepEqual(totals.map(d=>d.newTickets),[null,null,3,0,2]);
assert.deepEqual(totals.map(d=>d.completed),[null,null,7,0,null]);
assert.equal(totals[2].resolved,5);
assert.equal(totals[2].closed,2);
assert.equal(JSON.stringify(combined),combinedBefore);
assert.equal(aggregate([api('2026-09-03T12:00:00Z',5,activity(null,-1,2))])[0].newTickets,null);

const trendPoints = aggregate([
    api('2026-08-10T12:00:00Z',120,activity(4,2,1)),
    api('2026-09-01T12:00:00Z',100,activity(5,3,1)),
    api('2026-09-02T12:00:00Z',98,activity(2,2,1)),
    api('2026-09-04T12:00:00Z',94,activity(1,3,1)),
    api('2026-09-08T12:00:00Z',90,activity(3,4,1))
]);
const sevenDayTrend = sandbox.trendWindow(trendPoints,7);
assert.deepEqual(Array.from(sevenDayTrend.points,point=>point.value),[98,94,90]);
assert.equal(sevenDayTrend.change,-8);
assert.ok(Math.abs(sevenDayTrend.percent-(-8/98*100))<1e-9);
assert.ok(Math.abs(sevenDayTrend.slope-(-9/7))<1e-9,'Regression uses actual calendar spacing');
assert.equal(sevenDayTrend.status,'improving');
assert.equal(sevenDayTrend.newTickets.total,6);
assert.equal(sevenDayTrend.completed.total,12);
assert.equal(sevenDayTrend.newTickets.days,3);
assert.equal(sevenDayTrend.estimateDays,70);
assert.equal(sandbox.trendWindow(trendPoints,14).change,-10);
assert.equal(sandbox.trendWindow(trendPoints,30).change,-30);
const flatTrend = sandbox.trendWindow(aggregate([
    entry('2026-09-01T12:00:00Z',5), entry('2026-09-03T12:00:00Z',5)
]),7);
assert.equal(flatTrend.status,'flat');
assert.equal(flatTrend.estimateDays,null);
assert.equal(sandbox.trendWindow([trendPoints.at(-1)],7).status,'insufficient');
sandbox.renderTrendAnalysis([{day:Date.UTC(2026,8,8),value:90,newTickets:null,completed:null}]);
assert.match(trendAnalysis.innerHTML,/New observed<\/span><strong>—/);
assert.match(trendAnalysis.innerHTML,/Completed observed<\/span><strong>—/);
sandbox.entries=combined; bars.length=0; labels.length=0; segments.length=0; markers.length=0;
sandbox.drawChart();
assert.equal(picker.options.length,5);
assert.match(trendAnalysis.innerHTML,/Last 7 days/);
assert.match(trendAnalysis.innerHTML,/Last 14 days/);
assert.match(trendAnalysis.innerHTML,/Last 30 days/);
assert.match(trendAnalysis.innerHTML,/days recorded/);
assert.equal(axes.unresolved.labels[0].textContent,'90');
assert.equal(axes.activity.labels.length,5,'The fixed activity axis renders five labels');
assert.equal(axes.activity.labels[0].textContent,'7');
assert.equal(bars.filter(bar=>bar.color==='#4d95ff').length,5,'Every daily unresolved value renders a bar');
assert.equal(bars.filter(bar=>bar.color==='#ffad4d').length,3,'Known New values render bars, including zero');
assert.equal(bars.filter(bar=>bar.color==='#3ddc84').length,2,'Known Resolved/Closed values render bars, including zero');
assert.ok(bars.filter(bar=>bar.color==='#4d95ff').every(bar=>bar.alpha===.24),'Unresolved bars are emphasized');
assert.ok(bars.filter(bar=>bar.color==='#ffad4d'||bar.color==='#3ddc84').every(bar=>bar.alpha===.16),'Activity bars are subdued');
assert.equal(segments.filter(segment=>segment.color==='#ffad4d').length,2);
assert.equal(segments.filter(segment=>segment.color==='#3ddc84').length,1);
assert.ok(segments.filter(segment=>segment.color==='#4d95ff').every(segment=>segment.width===4.5&&segment.alpha===1),'Unresolved line is bold');
assert.ok(segments.filter(segment=>segment.color==='#ffad4d'||segment.color==='#3ddc84').every(segment=>segment.width===2&&segment.alpha===.58),'Activity lines are lighter');
assert.equal(markers.filter(marker=>marker.color==='#ffad4d').length,3,'Only known activity gets points, including zero');
assert.equal(markers.filter(marker=>marker.color==='#3ddc84').length,2);
const comboHit=canvas._trendHits[2];
listeners.click({clientX:comboHit.x,clientY:220}); // tap the date column, not just unresolved point
assert.match(sandbox.note.textContent,/New: 3. Resolved\/Closed: 7 \(5 resolved, 2 closed\)/);
picker.value=String(totals[0].day); picker.change();
assert.match(sandbox.note.textContent,/New: unknown. Resolved\/Closed: unknown/);
picker.value=String(totals[3].day); picker.change();
assert.match(sandbox.note.textContent,/New: 0. Resolved\/Closed: 0/);
controls[1].checked=false; bars.length=0; segments.length=0; markers.length=0; controls[1].change();
assert.equal(bars.filter(bar=>bar.color==='#ffad4d').length,0);
assert.equal(segments.filter(segment=>segment.color==='#ffad4d').length,0);
assert.equal(markers.filter(marker=>marker.color==='#ffad4d').length,0);
assert.equal(segments.filter(segment=>segment.color==='#3ddc84').length,1);
controls.forEach(control=>{control.checked=false;control.change();});
assert.match(sandbox.note.textContent,/Select a series/);
// Independent axes let each domain use the full height: both maxima reach the top gridline.
controls.forEach(control=>{control.checked=true;control.change();});
sandbox.entries=[api('2026-09-03T12:00:00Z',1,activity(150,4,2))];
markers.length=0; sandbox.drawChart();
assert.ok(markers.every(marker=>marker.args[1]>=30&&marker.args[1]<=228));
assert.equal(markers.find(marker=>marker.color==='#4d95ff').args[1],30);
assert.equal(markers.find(marker=>marker.color==='#ffad4d').args[1],30);
// A known day, an unknown day, and another known day must not bridge unknown activity.
sandbox.entries=[
    api('2026-09-01T12:00:00Z',80,activity(0,0,0)),
    entry('2026-09-02T12:00:00Z',80),
    api('2026-09-03T12:00:00Z',80,activity(2,1,0))
];
segments.length=0; markers.length=0; sandbox.drawChart();
assert.equal(segments.filter(segment=>segment.color==='#ffad4d').length,0);
assert.equal(segments.filter(segment=>segment.color==='#3ddc84').length,0);
assert.equal(segments.filter(segment=>segment.color==='#4d95ff').length,2);
assert.equal(markers.filter(marker=>marker.color==='#ffad4d').length,2);
assert.equal(markers.find(marker=>marker.color==='#ffad4d').args[1],228,'Known zero remains on baseline');
assert.equal(markers.filter(marker=>marker.color==='#ffad4d')[1].args[0],canvas._trendHits[2].x,'Every series aligns on the same date');
assert.doesNotMatch(source,/Three-line view|Unresolved line \+ activity bars|trend-combo/);
const dstTotals=aggregate([
    api('2026-11-01T05:30:00Z',5,activity(1,2,0)),
    api('2026-11-01T06:30:00Z',4,activity(2,1,0))
]);
assert.equal(dstTotals.length,1);
assert.equal(dstTotals[0].newTickets,3);
assert.equal(dstTotals[0].completed,3);
console.log('Combined chart and trend tests passed: daily sums, 7/14/30-day regression, coverage, forecasts, unknown activity, toggles, dual scales and DST.');

// The one overlay renders line labels and activity bars without duplicating labels.
sandbox.entries=[
    api('2026-09-01T12:00:00Z',5,activity(5,3,2)),
    api('2026-09-02T12:00:00Z',0,activity(0,0,0)),
    entry('2026-09-03T12:00:00Z',4)
];
bars.length=0;sandbox.drawChart();
assert.equal(bars.length,7,'Every unresolved value and only known activity values render bars');
assert.equal(canvas._dataLabels.length,7,'Every known value has one numeric label; bars do not duplicate them');
    for(const color of ['#ffad4d','#3ddc84']){
        assert.deepEqual(Array.from(canvas._dataLabels.filter(label=>label.color===color),label=>label.value),[5,0]);
    }
    for(let i=0;i<canvas._dataLabels.length;i++){
        const a=canvas._dataLabels[i];
        assert.ok(a.top>=0&&a.bottom<228,'Data labels stay above the date axis');
        for(const b of canvas._dataLabels.slice(i+1)){
            assert.ok(!(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top),'Data label boxes must not overlap');
        }
    }
const firstHit=canvas._trendHits[0];
listeners.click({clientX:firstHit.x,clientY:220});
assert.match(sandbox.note.textContent,/New: 5. Resolved\/Closed: 5/);
sandbox.entries=[];sandbox.drawChart();
assert.equal(canvas._dataLabels.length,0);
console.log('Overlay tests passed: dual axes, three lines and bar series, one label per value, zero/unknown handling, collision spacing and daily details.');

// Consecutive days with no change and no activity share one column.
const quiet = (day,value,newTickets=0) => api(`2026-09-${day}T16:00:00Z`,value,activity(newTickets,0,0));
sandbox.entries = [quiet('01',40,1), quiet('02',39), quiet('03',39), quiet('04',39), quiet('05',39,2),
    quiet('07',39), quiet('08',38)];
labels.length=0; segments.length=0; picker.value=''; sandbox.drawChart();
assert.deepEqual(labels.filter(label=>label[2]===257).map(label=>label[0]),
    ['9/1','9/2-4','9/5','9/7','9/8'], 'Unchanged days merge; activity, value changes and missing dates do not');
assert.deepEqual(labels.filter(label=>label[2]===272).map(label=>label[0]), ['T','W-F','SA','M','T']);
assert.equal(canvas._trendHits.length,5);
assert.match(trendAnalysis.innerHTML,/7 of 7 days recorded|6 of 7 days recorded/, 'Trend cards still count every day');
assert.equal(picker.options[1].textContent,'Sep 2 - Sep 4, 2026');
listeners.click({clientX:canvas._trendHits[1].x,clientY:220});
assert.match(sandbox.note.textContent,/Sep 2 - Sep 4, 2026: unchanged for 3 days/);
assert.match(sandbox.note.textContent,/Net change: -1 vs previous day/);
listeners.click({clientX:canvas._trendHits[2].x,clientY:220});
assert.match(sandbox.note.textContent,/Net change: 0 vs previous day/, 'Gap is measured from the end of a merged column');
assert.equal(segments.filter(segment=>segment.color==='#4d95ff').length,4);

// Crowded points drop a label instead of stranding it far from its point.
const events = (day,created,completed) => ({ok:true,days:{[day]:{new:created,completed,resolved:completed,closed:0}}});
sandbox.entries=[
    api('2026-09-01T16:00:00Z',100,activity(100,0,0)),
    {...api('2026-09-02T16:00:00Z',1,activity(1,2,0)), eventActivity:events('2026-09-02',3,4)}
];
labels.length=0; markers.length=0; sandbox.drawChart();
for (const label of canvas._dataLabels) {
    const x=(label.left+label.right)/2, y=label.bottom-3;
    assert.ok(markers.some(marker=>marker.color===label.color && Math.abs(marker.args[0]-x)<12 &&
        Math.abs(marker.args[1]-y)<=44), `Label ${label.value} at y=${y} is not next to its point`);
}
// An event-date count equal to the observed count is not printed twice.
sandbox.entries=[{...api('2026-09-02T16:00:00Z',9,activity(5,2,0)), eventActivity:events('2026-09-02',5,3)}];
sandbox.drawChart();
assert.deepEqual(Array.from(canvas._dataLabels,label=>label.value).sort(),[2,3,5,9]);
console.log('Combined-column and label placement tests passed.');
