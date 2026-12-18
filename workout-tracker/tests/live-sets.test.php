<?php
/* File Name: live-sets.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic live strength logging and retry regression.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../membership.php';
require_once __DIR__.'/../visits.php';
require_once __DIR__.'/../live-sets.php';
function check(bool $ok,string $message):void {if(!$ok)throw new RuntimeException($message);}
function conflict(callable $f):void {try{$f();throw new RuntimeException('Expected conflict.');}catch(WorkoutEditConflict $e){}}
$now=strtotime('2026-12-18T15:00:00Z');
$visits=workout_visit_transition([],[],['transition'=>'start','date'=>'2026-12-18','home_workout'=>false],$now);
$id=$visits[0]['id'];
$input=['visit_id'=>$id,'operation_id'=>str_repeat('a',32),'exercise'=>'Bench Press','time_local'=>'10:01','utc_offset'=>'-05:00','set'=>['reps'=>10,'weight_lb'=>75,'note'=>'']];
$legacy=['id'=>str_repeat('b',24),'exercise'=>'bench press','date'=>'2026-12-18','visit_id'=>$id,'sets_detail'=>[['reps'=>5,'weight_lb'=>50,'note'=>'']]];
$first=workout_log_live_set([$legacy],$visits,$input,$now+60);
check(count($first['records'])===2&&$first['records'][0]===$legacy,'Older/manual records untouched');
check($first['entry']['visit_id']===$id&&$first['entry']['home_workout']===false,'Visit identity preserved');
$again=workout_log_live_set($first['records'],$visits,$input,$now+61);
check($again['duplicate']&&$again['records']===$first['records'],'Exact replay non-mutating');
conflict(fn()=>workout_log_live_set($first['records'],$visits,array_replace($input,['set'=>['reps'=>99]]),$now+62));
$secondInput=array_replace($input,['operation_id'=>str_repeat('c',32),'set'=>['reps'=>8,'weight_lb'=>80]]);
$second=workout_log_live_set($first['records'],$visits,$secondInput,$now+6500);
check($first['entry']['id']===$second['entry']['id']&&count($second['records'])===2,'Same visit exercise groups sets');
$stats=workout_set_stats($second['entry']);
check($stats['set_count']===2&&$stats['total_reps']===18&&$stats['total_volume_lb']===1390.0,'Accurate strength totals');
check(!workout_visit_view($visits[0],$second['records'],$now+8000)['stale'],'Set append refreshes activity');
$other=workout_log_live_set($second['records'],$visits,array_replace($input,['operation_id'=>str_repeat('d',32),'exercise'=>'push-ups','set'=>['reps'=>10]]),$now+8001);
check(count($other['records'])===3&&$other['entry']['sets_detail'][0]['weight_lb']===null,'Separate exercise/bodyweight');
$edited=workout_apply_entry_edit($second['records'],$second['entry']['id'],workout_record_revision($second['entry']),['sets_detail'=>[['reps'=>9,'weight_lb'=>75,'note'=>'corrected']]]);
$replay=workout_log_live_set($edited,$visits,$secondInput,$now+8002);
check($replay['duplicate']&&$replay['records']===$edited,'Retry does not undo corrections');
$finished=workout_visit_transition($visits,$other['records'],['transition'=>'finish','id'=>$id,'revision'=>1],$now+8100);
check(workout_log_live_set($other['records'],$finished,$input,$now+8200)['duplicate'],'Replay allowed after finish');
conflict(fn()=>workout_log_live_set($other['records'],$finished,array_replace($input,['operation_id'=>str_repeat('e',32)]),$now+8200));
conflict(fn()=>workout_log_live_set([],[],$input,$now+60));
conflict(fn()=>workout_log_live_set($second['records'],$visits,array_replace($input,['operation_id'=>str_repeat('f',32)]),$now+14000));
try{workout_log_live_set([],$visits,array_replace($input,['set'=>['reps'=>0]]),$now+60);throw new RuntimeException('Invalid reps accepted.');}catch(InvalidArgumentException $e){}
echo "Passed live set grouping, replay, payload conflict, edits, totals, inactivity, isolation and finish.\n";

// Inline corrections are audited and revision-checked, never append another set,
// and retain their own replay receipt independently of subsequent edits.
$withRest=workout_log_live_set([$legacy],$visits,array_replace($input,['rest_seconds'=>150]),$now+60);
check($withRest['entry']['live_rest_seconds']===150,'Rest preset persisted per exercise');
check(workout_log_live_set($withRest['records'],$visits,array_replace($input,['rest_seconds'=>150]),$now+61)['duplicate'],'Rest preset replay');
$entry=$withRest['entry'];
$correction=['entry_id'=>$entry['id'],'visit_id'=>$id,'expected_revision'=>workout_record_revision($entry),
 'operation_id'=>str_repeat('9',32),'set_index'=>0,'set'=>['reps'=>11,'weight_lb'=>76,'note'=>'corrected']];
$fixed=workout_correct_live_set($withRest['records'],$visits,$correction,$now+62);
check($fixed['records'][0]===$legacy&&count($fixed['entry']['sets_detail'])===1,'Only intended set changed');
check($fixed['entry']['sets_detail'][0]['reps']===11&&count($fixed['entry']['edit_history'])===1,'Audit retained');
check($fixed['entry']['live_set_at']===$entry['live_set_at'],'Correction does not extend timer');
check(workout_correct_live_set($fixed['records'],$finished,$correction,$now+9000)['duplicate'],'Correction replay after finish');
conflict(fn()=>workout_correct_live_set($fixed['records'],$visits,array_replace($correction,['operation_id'=>str_repeat('8',32)]),$now+63));
conflict(fn()=>workout_correct_live_set($fixed['records'],$visits,array_replace($correction,['set'=>['reps'=>12]]),$now+63));
check(workout_log_live_set($fixed['records'],$visits,array_replace($input,['rest_seconds'=>150]),$now+64)['duplicate'],'Original logging receipt survives correction');
echo "Passed audited inline corrections, conflicts, preserved operation receipts and rest presets.\n";
