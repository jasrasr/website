<?php
/* File Name: planner.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic rotation, projection, progression and isolation regression.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../membership.php';
require_once __DIR__.'/../visits.php';
require_once __DIR__.'/../planner.php';
function check(bool $ok,string $message):void {if(!$ok)throw new RuntimeException($message);}
function reject(callable $f,string $class=InvalidArgumentException::class):void {
    try {$f();} catch (Throwable $e) {if ($e instanceof $class)return;throw $e;}
    throw new RuntimeException('Expected rejection: '.$class);
}
$day='2026-12-18';$now=strtotime($day.'T15:00:00Z');
$s=workout_planner_default();$defaults=$s['settings'];$cards=$s['queue'];
check($s['revision']===0&&count($cards)===3&&workout_planner_default()===$s,'Stable read-only default');
$v=workout_visit_transition([],[],['transition'=>'start','date'=>$day,'home_workout'=>false],$now);
$id=$v[0]['id'];
$mutate=static fn(array $s,array $i,array $records=[],?array $visits=null):array=>workout_planner_transition($s,$i+['revision'=>$s['revision']],$records,$visits??$v,$day);
$project=workout_planner_agenda($s,[],[],$day);
check(count($project)>3&&$project[0]['card_id']===$cards[0]['id'],'Endless projection');
$s=$mutate($s,['transition'=>'push','card_id'=>$cards[0]['id'],'date'=>'2026-12-21']);
check($s['queue'][0]['id']===$cards[0]['id']&&workout_planner_agenda($s,[],[],$day)[0]['date']==='2026-12-21','Push retains position');
$start=['transition'=>'start','card_id'=>$cards[1]['id'],'visit_id'=>$id,'duration'=>15,'intensity'=>0];
reject(fn()=>$mutate($s,$start,[],[]),WorkoutEditConflict::class);
reject(fn()=>$mutate($s,$start+['revision'=>0]),WorkoutEditConflict::class);
$s=$mutate($s,$start);
$a=$s['active'];check($a['duration']===15&&$a['estimated_minutes']<=15&&$a['intensity']===0,'Per-workout override and time budget');
check(count($a['items'])>=2&&array_column($s['queue'],'id')===[$cards[0]['id'],$cards[2]['id']],'Out of order selection keeps other cards ordered');
$first=$a['items'][0];
check($first['kind']==='cardio','Cardio starter');
$replace=['transition'=>'replace','plan_id'=>$a['id'],'item_id'=>$first['id'],'exercise'=>'walking'];
$s=$mutate($s,$replace);
$replacement=$s['active']['items'][0];check($replacement['exercise']==='walking'&&$replacement['original']===$first['exercise']&&$replacement['original_target']===$first['target'],'Substitution preserves original');
$done=['transition'=>'item','plan_id'=>$a['id'],'item_id'=>$replacement['id'],'status'=>'done','effort'=>'appropriate'];
reject(fn()=>$mutate($s,$done));
$record=['id'=>str_repeat('e',24),'visit_id'=>$id,'date'=>$day,'exercise'=>'walking','duration_minutes'=>8];
reject(fn()=>$mutate($s,$done,[array_replace($record,['visit_id'=>str_repeat('a',24)])]));
$s=$mutate($s,$done,[$record]);
$unfinished=$s['active']['items'][1]['exercise'];
$finish=['transition'=>'finish','plan_id'=>$a['id'],'partial'=>'carry','reason'=>'time'];
$s=$mutate($s,$finish,[$record]);
check($s['active']===null&&$s['history'][0]['items'][0]['actual']['entry_ids']===[$record['id']],'Completion uses actual linked record');
check($s['queue'][0]['carry']===[$unfinished]&&$s['queue'][1]['id']===$cards[0]['id'],'Carry places unfinished exercises first');
reject(fn()=>$mutate($s,['transition'=>'start','card_id'=>$s['queue'][0]['id'],'visit_id'=>$id]),InvalidArgumentException::class);
$before=$s['queue'][0];
$s=$mutate($s,['transition'=>'skip','card_id'=>$before['id'],'reason'=>'equipment']);
check(end($s['queue'])['template']===$before['template']&&end($s['queue'])['id']!==$before['id'],'Skip automatically cycles new template instance');
$s=$mutate($s,['transition'=>'settings','settings'=>array_replace($defaults,['excluded_weekdays'=>[1,2,4,5,6,7],'excluded_dates'=>['2026-12-23'],'excluded_equipment'=>['bike','leg press machine'],'weekly_goal'=>5])]);
$agenda=workout_planner_agenda($s,[],[],$day);
check($agenda!==[],'Blocked date does not delete rotation');
foreach ($agenda as $d) check((new DateTimeImmutable($d['date']))->format('N')==='3'&&$d['date']!=='2026-12-23','Agenda respects exclusions');
$preview=workout_planner_build($cards[0],$s['settings'],[],[],$day,30,true);
foreach ($preview['items'] as $i) check(workout_planner_available($i['exercise'],$s['settings'],true),'Home and equipment constraints');
check($preview['estimated_minutes']<=30,'Preview budget');
reject(fn()=>$mutate($s,['transition'=>'settings','settings'=>array_replace($defaults,['duration'=>17])]));
reject(fn()=>$mutate($s,['transition'=>'settings','settings'=>array_replace($defaults,['exercise_intensity'=>['bogus'=>3]])]));
// Actual comparable sessions: no fabricated weights, no progression from unknown effort,
// no conflation of substitutions or set rows, and conservative return after interruption.
$records=[];$history=[];
for($i=0;$i<3;$i++){
    $visit=str_repeat((string)($i+1),24);$date=(new DateTimeImmutable($day))->modify('-'.(2+2*$i).' days')->format('Y-m-d');
    $records[]=['id'=>str_repeat((string)($i+4),24),'visit_id'=>$visit,'date'=>$date,'exercise'=>'chest press',
        'sets_detail'=>[['weight_lb'=>30,'reps'=>8],['weight_lb'=>30,'reps'=>8]]];
    $history[]=['visit_id'=>$visit,'date'=>$date,'items'=>[['exercise'=>'chest press','status'=>'done','effort'=>'easy','reason'=>'']]];
}
$target=workout_coach_target('chest press',$defaults,$records,$history,$day);
check($target['target']['reps']===9&&$target['target']['weight_lb']===30.0&&$target['target']['sets']===2,'Progress one variable only');
$hold=workout_coach_target('chest press',array_replace($defaults,['intensity'=>0]),$records,$history,$day);
check($hold['target']['reps']===8&&$hold['effective']===0,'Maintain cannot increase');
$higher=workout_coach_target('chest press',array_replace($defaults,['intensity'=>3]),$records,$history,$day);
check($higher['target']['reps']===10,'Bounded higher intensity');
$unknown=workout_coach_target('chest press',$defaults,$records,[],$day);
check($unknown['target']['reps']===8&&$unknown['effective']===0,'Unknown effort holds');
$history[0]['items'][0]['effort']='hard';
$reduced=workout_coach_target('chest press',$defaults,$records,$history,$day);
check($reduced['target']['sets']===1&&$reduced['target']['reps']===8,'Difficulty reduces one variable');
$history[0]['items'][0]['reason']='discomfort';
$caution=workout_coach_target('chest press',$defaults,$records,$history,$day);
check($caution['caution']&&$caution['effective']===0,'Discomfort blocks progression');
$history[0]['items'][0]['reason']='time';$history[0]['items'][0]['effort']='';
$neutral=workout_coach_target('chest press',$defaults,$records,$history,$day);
check($neutral['target']['sets']===2&&$neutral['target']['reps']===8,'Time is neutral');
$gap=workout_coach_target('chest press',$defaults,$records,[],'2027-02-01');
check($gap['target']['sets']===1,'Long gap reduces volume');
$new=workout_coach_target('leg press',$defaults,$records,[],$day);
check($new['target']['weight_lb']===null&&$new['effective']===0,'Unknown baseline never invents weight');
$records[0]['sets_detail'][0]['reps']=6;
$edited=workout_coach_target('chest press',$defaults,$records,[],$day);
check($edited['target']['reps']===6&&$edited['target']['sets']===2,'Corrected actual is authoritative');
$records[0]['deleted_at']='2026-12-17';
$deleted=workout_coach_target('chest press',$defaults,$records,[],$day);
check($deleted['target']['reps']===8&&count($deleted['prior'])===2,'Deleted actual excluded');
// Cardio target retains comparable resistance, speed and incline; multiple bouts not conflated.
$cardio=[];$feedback=[];
foreach (['2026-12-12','2026-12-14','2026-12-16'] as $i=>$d){
    $visit=str_repeat((string)($i+1),24);
    $cardio[]=['id'=>str_repeat((string)($i+4),24),'visit_id'=>$visit,'date'=>$d,'exercise'=>'stationary bike',
        'duration_minutes'=>20,'speed_mph'=>8,'incline_percent'=>0,'distance_miles'=>2.7,'custom_metrics'=>[['name'=>'resistance','unit'=>'level','value'=>3]]];
    $feedback[]=['visit_id'=>$visit,'date'=>$d,'items'=>[['exercise'=>'stationary bike','status'=>'done','effort'=>'easy','reason'=>'']]];
}
$c=workout_coach_target('stationary bike',$defaults,$cardio,$feedback,$day);
check($c['target']['minutes']===21&&$c['target']['speed_mph']===8.0&&$c['target']['resistance']['value']===3.0&&$c['target']['incline_percent']===0.0,'Cardio duration progression preserves other comparable variables');
$dir=sys_get_temp_dir().'/workout-planner-'.bin2hex(random_bytes(8));mkdir($dir,0700);
try {
    $a=$dir.'/a.json';$b=$dir.'/b.json';
    check(workout_planner_read($a)===workout_planner_default(),'No persisted default settings needed');
    \Jasr\Framework\JsonStore::update($a,fn(array $old):array=>[$s]);
    check(workout_planner_read($a)==$s&&workout_planner_read($b)===workout_planner_default(),'Independent per-user sidecars round trip');
    $before=file_get_contents($a);$view=workout_planner_view($s,[],[],$day);
    check($view['revision']===$s['revision']&&file_get_contents($a)===$before,'Preview never mutates storage');
} finally {foreach(glob($dir.'/*') as $file)unlink($file);rmdir($dir);}
echo "Passed planner rotation, push, skip, selection, partial carry, substitutions, real-record linkage, availability, time budget, optimistic revision, local coach and private storage.\n";
