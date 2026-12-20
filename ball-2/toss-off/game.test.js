'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createGame}=require('./game');
const toss=(ballId,time=1)=>({eventType:'toss',ballId,time});
const stream=(ballId,rows)=>({eventType:'stream',ballId,time:rows.at(-1)[0],
  modes: rows.map(x=>x[1]),samples: rows.map(([timestamp,,g])=>({timestamp,accel:[g*9.80665,0,0]}))});
const landing=peak=>[[1,'FreeFalling',0],[1.1,'FreeFalling',0],[1.2,'FreeFalling',0],[1.3,'FreeFalling',0],[1.4,'GeneralMotion',peak],[1.5,'GeneralMotion',1],[1.6,'GeneralMotion',1]];
test('minimum, qualifying streak, exact shared goal and shared overshoot',()=>{
  const g=createGame();g.start(true,{mode:'together',goal:10});
  g.record(0,'catch',0.9);assert.equal(g.state().height,0);
  g.record(0,'catch',6);g.record(1,'catch',4);
  assert.equal(g.state().phase,'finished');assert.equal(g.state().height,10);
  assert.deepEqual(g.state().players.map(p=>p.streak),[1,1]);
  g.start(true,{mode:'together',goal:10});
  g.record(0,'catch',6);g.record(1,'catch',5);
  assert.equal(g.state().phase,'finished');assert.equal(g.state().height,6);
  assert.equal(g.state().players[1].out,true);
});
test('Against keeps separate totals and honors both bust policies; solo goal works',()=>{
  const g=createGame();g.start(true,{goal:10,bust:'player-out'});
  g.record(0,'catch',6);g.record(1,'catch',6);
  assert.equal(g.state().phase,'playing');
  g.record(0,'drop');assert.equal(g.state().phase,'playing');
  assert.equal(g.record(0,'catch',2),false);
  g.record(1,'catch',4);assert.equal(g.state().phase,'finished');
  g.start(true,{});g.record(0,'drop');assert.equal(g.state().phase,'finished');
  g.start(true,{players:1,goal:2,count:false});g.record(0,'catch',2);
  assert.equal(g.state().players.length,1);assert.equal(g.state().players[0].streak,0);
  assert.equal(g.state().players[0].total,2);
});
test('live: generic impact does not score, estimate and raw peak are computed, manual confirmation works',()=>{
  const g=createGame();g.start(false,{autoCatch:false,players:1});
  assert.equal(g.record(0,'catch',3),false);
  g.sensor(toss('blue'));g.sensor({eventType:'hit',ballId:'blue',time:1.4});
  assert.equal(g.state().players[0].streak,0);
  g.sensor(stream('blue',landing(9)));
  assert.equal(g.state().players[0].peakG,9);
  assert.ok(g.state().players[0].estimate>0.6);
  assert.equal(g.state().phase,'playing');
  assert.equal(g.record(0,'catch',2),true);
  assert.equal(g.record(0,'catch',2),false);
  assert.equal(g.state().players[0].streak,1);
});
test('opt-in calibrated hard impact can bust but soft landing and partial stream do not',()=>{
  const g=createGame();g.start(false,{autoCatch:false,impactThreshold:8,autoImpact:true});
  g.sensor(toss('blue'));g.sensor(stream('blue',landing(4)));
  assert.equal(g.state().phase,'playing');assert.equal(g.state().players[0].peakG,4);
  g.record(0,'catch',3);
  g.sensor(toss('red'));g.sensor(stream('red',[[1,'FreeFalling',0],[2,'GeneralMotion',20]]));
  assert.equal(g.state().phase,'playing');
  g.reset();g.start(false,{autoCatch:false,impactThreshold:8,autoImpact:true});
  g.sensor(toss('red'));g.sensor(stream('red',landing(9)));
  assert.equal(g.state().phase,'finished');assert.equal(g.state().players[0].out,true);
});

test('Against: exactly 100 wins; going over gives the other player the win',()=>{
  const g=createGame();g.start(true,{min:0});
  for (let i=0;i<9;i++) g.record(0,'catch',10);
  g.record(0,'catch',10);
  assert.equal(g.state().phase,'finished');
  assert.match(g.state().message,/Player 1 wins/);
  assert.equal(g.state().players[0].total,100);
  g.start(true,{min:0});
  for (let i=0;i<9;i++) g.record(0,'catch',10);
  g.record(1,'catch',8);
  g.record(0,'catch',11);
  assert.equal(g.state().phase,'finished');
  assert.match(g.state().message,/Player 1 bust.*Player 2 wins/);
  assert.deepEqual(g.state().players.map(p=>p.total),[90,8]);
});

test('99–100 feet wins by default, tolerance is adjustable, and overshoot always busts',()=>{
  const g=createGame();g.start(true,{players:1});
  for(let i=0;i<9;i++) g.record(0,'catch',10);
  g.record(0,'catch',9);
  assert.equal(g.state().phase,'finished');assert.match(g.state().message,/You win/);
  g.start(true,{mode:'together',tolerance:0});
  for(let i=0;i<9;i++) g.record(i%2,'catch',10);
  g.record(1,'catch',9);assert.equal(g.state().phase,'playing');
  g.record(0,'catch',2);assert.match(g.state().message,/Over the height goal/);
  g.start(true,{mode:'against',tolerance:2});
  for(let i=0;i<9;i++) g.record(1,'catch',10);
  g.record(1,'catch',8);assert.match(g.state().message,/Player 2 wins/);
});

test('one foot is the default minimum; zero removes it and tall throws use the normal bust rule',()=>{
  const g=createGame();g.start(true,{players:1});
  assert.equal(g.state().settings.min,1);
  g.record(0,'catch',1);assert.equal(g.state().players[0].streak,1);
  g.reset();g.start(true,{players:1,min:0});
  g.record(0,'catch',0.05);assert.equal(g.state().players[0].streak,1);
  g.record(0,'catch',400);assert.equal(g.state().phase,'finished');
  assert.match(g.state().message,/Over the height goal/);
  g.start(true,{players:1,unit:'meters',min:123});assert.equal(g.state().settings.min,123);
});

test('restart clears scores and preserves settings and assigned balls; end freezes scoring',()=>{
  const g=createGame();
  assert.equal(g.restart(),false);
  g.start(false,{autoCatch:false,players:1,goal:75,min:0,tolerance:2});
  g.sensor(toss('blue'));g.record(0,'catch',3);const old=g.state().id;
  g.finish();assert.equal(g.state().phase,'finished');
  assert.equal(g.state().players[0].total,3);
  assert.equal(g.record(0,'drop'),false);
  assert.equal(g.restart(),true);
  const next=g.state();assert.equal(next.phase,'playing');
  assert.ok(next.id!==old);assert.equal(next.players[0].id,'blue');
  assert.equal(next.players[0].total,0);assert.equal(next.settings.goal,75);assert.equal(next.settings.tolerance,2);
  g.restart();assert.equal(g.state().players[0].id,'blue');
});

test('named team saves one combined row, survives restart, and can opt out',()=>{
  const g=createGame(), play=options=>g.start(false,{autoCatch:false,mode:'together',teamName:'  Red Team  ',...options});
  play({});g.sensor(toss('blue'));g.record(0,'catch',2);
  g.sensor(toss('red'));g.record(1,'catch',3);g.finish();
  assert.equal(g.state().scoreRows.length,1);
  const row=g.state().scoreRows[0];assert.equal(row.name,'Red Team');assert.equal(row.group,'team');
  assert.equal(row.total,5*0.3048);assert.equal(row.streak,2);
  g.restart();assert.equal(g.state().settings.teamName,'Red Team');assert.deepEqual(g.state().scoreRows,[]);
  g.reset();play({saveScores:false});g.sensor(toss('blue'));g.record(0,'catch',2);g.finish();
  assert.deepEqual(g.state().scoreRows,[]);
});
test('Against saves results under player names and practice never saves',()=>{
  const g=createGame();g.start(false,{autoCatch:false,player1:' Blue player '});
  g.sensor(toss('blue'));g.record(0,'catch',2);g.finish();
  assert.equal(g.state().scoreRows[0].name,'Blue player');assert.equal(g.state().scoreRows[0].group,'player');
  g.start(true,{mode:'together',teamName:'Practice'});g.record(0,'catch',2);g.finish();
  assert.deepEqual(g.state().scoreRows,[]);
});

test('throw statistics include measured short throws without increasing the scoring total',()=>{
  const g=createGame();g.start(true,{mode:'together'});
  g.record(0,'catch',0.5);g.record(0,'catch',2);g.record(1,'catch',3);
  const s=g.state();assert.equal(s.throws,3);assert.equal(s.measured,3);
  assert.equal(s.height,5);assert.equal(s.measuredTotal,5.5);
  assert.equal(s.players[0].measuredTotal/s.players[0].measured,1.25);
  assert.equal(s.players[0].lastHeight,2);
  g.record(1,'drop');assert.equal(g.state().throws,4);assert.equal(g.state().measured,3);
});
test('live attempts count once and unmeasured tosses do not enter the average',()=>{
  const g=createGame();g.start(false,{autoCatch:false,players:1});
  g.sensor(toss('blue',1));g.sensor(toss('blue',1));assert.equal(g.state().throws,1);
  g.record(0,'catch',2);g.sensor(toss('blue',2));g.sensor(toss('blue',1));
  assert.equal(g.state().throws,2);assert.equal(g.state().measured,1);
  assert.equal(g.state().measuredTotal,2);
});

const automaticFlight = (at=1, peak=4)=>[
  [at,'GeneralMotion',1],[at+.08,'FreeFalling',0],[at+.16,'FreeFalling',0],
  [at+.24,'FreeFalling',0],[at+.32,'FreeFalling',0],[at+.4,'FreeFalling',0],
  [at+.48,'FreeFalling',0],[at+.56,'GeneralMotion',peak],[at+.64,'GeneralMotion',1],
  [at+.72,'GeneralMotion',1],
];
test('hands-free counts one measured flight despite repeated toss packets, raw replay and a quick bounce',()=>{
  const g=createGame();g.start(false,{players:1,min:0});
  const rows=automaticFlight();
  g.sensor(stream('blue',rows.slice(0,6)));
  for(let i=0;i<173;i++) g.sensor(toss('blue',1+i*.002));
  assert.equal(g.state().throws,0);
  g.sensor(stream('blue',rows.slice(4)));
  g.sensor(stream('blue',rows));
  g.sensor(stream('blue',[[1.76,'FreeFalling',0],[1.84,'FreeFalling',0],[1.92,'GeneralMotion',2]]));
  const p=g.state().players[0];
  assert.equal(p.attempts,1);assert.equal(p.streak,1);assert.equal(p.measured,1);assert.equal(p.pending,false);
  assert.ok(p.total>.9);assert.equal(p.lastHeight,p.total);
  g.sensor(stream('blue',automaticFlight(2.2)));
  assert.equal(g.state().players[0].streak,2);
});
test('hands-free ignores incomplete flights and keeps players and drop calls separate',()=>{
  const g=createGame();g.start(false,{mode:'against', min:0});
  g.sensor(stream('blue',automaticFlight().slice(0,5)));
  g.sensor(stream('red',[[1,'GeneralMotion',1],[1.1,'FreeFalling',0],[2,'GeneralMotion',8]]));
  assert.equal(g.state().throws,0);
  g.sensor(stream('blue',automaticFlight().slice(5)));
  g.sensor(stream('red',automaticFlight(3)));
  assert.deepEqual(g.state().players.map(p=>[p.id,p.streak]),[['blue',1],['red',1]]);
  assert.equal(g.record(1,'drop'),true);
  assert.match(g.state().message,/Player 1 wins/);
  assert.equal(g.state().throws,2);
});
test('hands-free calibrated impact busts before banking the flight; ordinary impact scores by default',()=>{
  const g=createGame();g.start(false,{players:1,min:0,autoImpact:true,impactThreshold:8});
  g.sensor(stream('blue',automaticFlight(1,12)));
  assert.equal(g.state().players[0].out,true);
  assert.equal(g.state().players[0].total,0);
  assert.equal(g.state().players[0].attempts,1);
  g.start(false,{players:1,min:0,impactThreshold:8});
  g.sensor(stream('blue',automaticFlight(1,12)));
  assert.equal(g.state().players[0].streak,1);
  assert.equal(g.state().players[0].out,false);
});
test('hands-free uses the existing minimum, together win and overshoot rules',()=>{
  const g=createGame();g.start(false,{players:1,min:2});
  g.sensor(stream('blue',automaticFlight()));
  assert.equal(g.state().measured,1);assert.equal(g.state().height,0);
  g.reset();g.start(false,{mode:'together',goal:2,tolerance:.2,min:0});
  g.sensor(stream('blue',automaticFlight()));g.sensor(stream('red',automaticFlight()));
  assert.match(g.state().message,/Team wins/);
  g.start(false,{players:1,goal:.8,tolerance:0,min:0});
  g.sensor(stream('blue',automaticFlight()));
  assert.match(g.state().message,/Over the height goal/);
});

function rotatingFlight(id, turns, time=1) {
  const rows=automaticFlight(time);
  const length=rows[7][0]-rows[1][0];
  const event=stream(id,rows);
  event.samples.forEach((s,i)=> { s.gyro=[0,0,(i>0 && i<7 ? turns : 200)*2*Math.PI/length]; });
  return event;
}
test('rotation increments use in-air gyro only and apply the cap to per-throw height',()=>{
  const g=createGame();g.start(false,{players:1,min:0});
  for (const [i,turns,bonus] of [[0,9,0],[1,10,10],[2,26,20],[3,115,100]]) {
    g.sensor(rotatingFlight('blue',turns,1+2*i));
    const p=g.state().players[0];
    assert.equal(p.lastRotations,turns);assert.equal(p.lastBonus,bonus);
    assert.ok(Math.abs(p.lastScoredHeight-p.lastHeight*(1+bonus/100))<.000002);
  }
  assert.ok(g.state().height>g.state().measuredTotal);
});
test('rotation settings are configurable and an incomplete gyro reading earns no bonus',()=>{
  const g=createGame();g.start(false,{players:1,min:0,rotationsPerStep:5,rotationPercent:25,rotationCap:30});
  g.sensor(rotatingFlight('blue',12));
  assert.equal(g.state().players[0].lastBonus,30);
  const missing=rotatingFlight('blue',30,3);delete missing.samples[2].gyro;
  g.sensor(missing);
  assert.equal(g.state().players[0].lastRotations,null);
  assert.equal(g.state().players[0].lastBonus,0);
  g.finish();g.start(false,{players:1,min:0,rotationBonus:false});
  g.sensor(rotatingFlight('blue',30));
  assert.equal(g.state().players[0].lastBonus,0);
});
test('99 and 100 win, while any amount over 100 reports a bust with the attempted total',()=>{
  for (const score of [99,100,100.0001]) {
    const g=createGame();g.start(true,{players:1});
    assert.equal(g.record(0,'catch',score),true);
    const s=g.state();
    assert.equal(s.result.kind,score>100?'bust':'win');
    assert.equal(s.result.total,score);
    if(score>100) assert.equal(s.result.banked,0);
  }
});
test('rotation can push a throw over the goal before points are banked',()=>{
  const g=createGame();g.start(false,{players:1,min:0,goal:1,tolerance:0});
  g.sensor(rotatingFlight('blue',10));
  const s=g.state();
  assert.equal(s.result.kind,'bust');
  assert.ok(s.result.total>1);
  assert.equal(s.result.banked,0);
  assert.equal(s.players[0].lastBonus,10);
});
test('Done locks one Against side, both balls in Together, and the only player in Solo',()=>{
  const g=createGame();g.start(false,{mode:'against',min:0});
  g.sensor(rotatingFlight('blue',0));
  const total=g.state().players[0].total;
  assert.equal(g.done(null),false);assert.equal(g.done(0),true);assert.equal(g.done(0),false);
  assert.equal(g.state().phase,'playing');
  assert.equal(g.sensor(rotatingFlight('blue',0,3)),false);
  g.sensor(rotatingFlight('red',0));
  assert.ok(g.state().players[1].total>0);
  assert.equal(g.state().players[0].total,total);
  assert.equal(g.done(1),true);assert.equal(g.state().phase,'finished');assert.equal(g.state().result.kind,'done');
  g.start(true,{mode:'together',teamName:'Blue Team'});
  g.record(0,'catch',40);g.record(1,'catch',58);
  assert.equal(g.done(0),false);assert.equal(g.done(null),true);
  assert.deepEqual(g.state().result,{kind:'done',name:'Blue Team',total:98});
  assert.equal(g.record(1,'catch',2),false);
  assert.ok(g.state().players.every(p=>p.done));
  g.start(true,{players:1});g.record(0,'catch',65);assert.equal(g.done(0),true);
  assert.equal(g.state().result.total,65);
});
