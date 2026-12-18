<?php
/* File Name: offline-exercise.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Timed offline workout validation and operation receipt replay.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../membership.php';
require_once __DIR__.'/../visits.php';
require_once __DIR__.'/../live-sets.php';
require_once __DIR__.'/../offline-exercise.php';
function oc(bool $ok,string $msg):void {if (!$ok) throw new RuntimeException($msg);}
function orj(callable $fn,string $expected):void {try {$fn();}catch(Throwable $e){if ($e instanceof $expected)return;throw $e;}throw new RuntimeException('Expected rejection.');}
$now=strtotime('2026-12-18T15:00:00Z');
$v=workout_visit_transition([],[],['transition'=>'start','date'=>'2026-12-18','home_workout'=>true],$now);
$id=$v[0]['id'];
$request=['operation_id'=>str_repeat('a',32),'visit_id'=>$id,'exercise'=>'treadmill','time_local'=>'10:33','utc_offset'=>'-05:00',
    'entry'=>['date'=>'2026-12-18','duration_minutes'=>33,'duration_seconds'=>18,'distance_miles'=>5/1.609344,'speed_mph'=>9/1.609344,'notes'=>'Synthetic offline workout',
        'source_units'=>['distance_miles'=>['value'=>5,'unit'=>'km'],'speed_mph'=>['value'=>9,'unit'=>'km/h']]]];
$r=workout_log_offline_exercise([],$v,$request,$now+3600);
oc(count($r['records'])===1&&$r['entry']['home_workout']&&$r['entry']['visit_id']===$id,'Same existing visit, no new membership visit');
oc($r['entry']['performed_at']==='2026-12-18T10:33:00-05:00'&&$r['entry']['duration_seconds']===18,'Original recording time and seconds');
oc($r['entry']['source_units']['distance_miles']['unit']==='km','Original measurement units retained');
$finished=workout_visit_transition($v,$r['records'],['transition'=>'finish','id'=>$id,'revision'=>1],$now+3610);
oc(workout_log_offline_exercise($r['records'],$finished,$request,$now+3620)['duplicate'],'Exact replay allowed after visit finish.');
$modified=$request;$modified['entry']['duration_seconds']=20;
orj(fn()=>workout_log_offline_exercise($r['records'],$v,$modified,$now+3601),WorkoutEditConflict::class);
orj(fn()=>workout_log_offline_exercise($r['records'],$finished,array_replace($request,['operation_id'=>str_repeat('b',32)]),$now+3620),WorkoutEditConflict::class);
orj(fn()=>workout_log_offline_exercise([],$v,$request,$now+8000),WorkoutEditConflict::class);
$invalid=$request;$invalid['entry']['duration_seconds']=60;orj(fn()=>workout_log_offline_exercise([],$v,$invalid,$now+10),InvalidArgumentException::class);
$invalid=$request;$invalid['entry']['photo']='private.png';orj(fn()=>workout_log_offline_exercise([],$v,$invalid,$now+10),InvalidArgumentException::class);
$invalid=$request;$invalid['entry']['date']='2026-12-17';orj(fn()=>workout_log_offline_exercise([],$v,$invalid,$now+10),WorkoutEditConflict::class);
$set=['operation_id'=>$request['operation_id'],'visit_id'=>$id,'exercise'=>'bench press','time_local'=>'10:33','utc_offset'=>'-05:00','set'=>['reps'=>5,'weight_lb'=>70]];
orj(fn()=>workout_log_live_set($r['records'],$v,$set,$now+3601),WorkoutEditConflict::class);
echo "Passed timed offline workout validation, same-visit identity, original units, duplicate replay and stale/finished conflicts.\n";
