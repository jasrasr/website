<?php
/* File Name: import.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic full restore, conflict, stale preview and crash recovery regression.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../photo.php';
require_once __DIR__.'/../membership.php';
require_once __DIR__.'/../visits.php';
require_once __DIR__.'/../planner.php';
require_once __DIR__.'/../dashboard.php';
require_once __DIR__.'/../import.php';
use Jasr\Framework\JsonStore;
function ic(bool $ok,string $reason):void {if (!$ok) throw new RuntimeException($reason);}
function ir(callable $fn,string $expected=InvalidArgumentException::class):void {try {$fn();}catch(Throwable $e){if ($e instanceof $expected)return;throw $e;}throw new RuntimeException('Expected rejection.');}
$today='2026-12-18';$scope=str_repeat('a',64);$now=strtotime('2026-12-18T15:00:00Z');
$empty=array_fill_keys(WORKOUT_IMPORT_KEYS,[]);
$entry=['id'=>str_repeat('1',24),'exercise'=>'stationary bike','date'=>$today,'notes'=>'Synthetic workout','created_at'=>gmdate('c',$now),'duration_minutes'=>25,'distance_miles'=>3/1.609344,'source_units'=>['distance_miles'=>['value'=>3.0,'unit'=>'km']]];
$record=workout_apply_entry_edit([$entry],$entry['id'],workout_record_revision($entry),['notes'=>'Corrected'])[0];
$visit=workout_visit_transition([],[],['transition'=>'start','date'=>$today,'home_workout'=>false],$now);
$visit=workout_visit_transition($visit,[],['transition'=>'finish','id'=>$visit[0]['id'],'revision'=>1],$now+900);
$record['visit_id']=$visit[0]['id'];
$membership=workout_validate_membership(['start_date'=>'2026-06-01','first_month'=>'2026-07','billing_day'=>1,'initial_cents'=>3000,'monthly_cents'=>3000]);
$dashboard=workout_dashboard_default();
$dashboard=workout_dashboard_transition($dashboard,['revision'=>0,'transition'=>'add_measurement','measurement'=>['date'=>$today,'weight'=>['value'=>90,'unit'=>'kg']]],$today);
$dashboard=workout_dashboard_transition($dashboard,['revision'=>1,'transition'=>'delete_measurement','id'=>$dashboard['measurements'][0]['id']],$today);
$planner=workout_planner_default();
$planner=workout_planner_transition($planner,['revision'=>0,'transition'=>'skip','card_id'=>$planner['queue'][0]['id'],'reason'=>'time'],[],[],$today);
$open=workout_visit_transition([],[],['transition'=>'start','date'=>$today,'home_workout'=>false],$now);
$planner=workout_planner_transition($planner,['revision'=>$planner['revision'],'transition'=>'start','card_id'=>$planner['queue'][0]['id'],'visit_id'=>$open[0]['id']],[], $open,$today);
$planner=workout_planner_transition($planner,['revision'=>$planner['revision'],'transition'=>'finish','plan_id'=>$planner['active']['id'],'partial'=>'advance'],[], $open,$today);
$snapshot=['workouts'=>[$record],'membership'=>[$membership],'visits'=>$visit,'planner'=>[$planner],'dashboard'=>[$dashboard]];
$raw=json_encode(workout_import_export($snapshot),JSON_THROW_ON_ERROR);
$decoded=workout_import_decode($raw,$today);
ic(workout_import_hash($decoded)===workout_import_hash($snapshot),'Round trips all five components, audit, source units and planner snapshots.');
$preview=workout_import_plan($empty,$decoded,'merge',$scope);
ic($preview['can_commit']&&$preview['summary']['workouts']['new']===1,'New merge preview');
ic(workout_import_plan($empty,$decoded,'merge','b')['token']!==$preview['token'],'Account-scoped preview');
$conflict=$snapshot;$conflict['workouts'][0]['notes']='Other details';
$p=workout_import_plan($snapshot,$conflict,'merge',$scope);
ic(!$p['can_commit']&&$p['summary']['workouts']['conflicts']===1,'Conflict blocks whole merge');
$p=workout_import_plan($snapshot,['workouts'=>[]],'replace',$scope);
ic($p['summary']['workouts']['removed']===1&&$p['after']['membership']===$snapshot['membership'],'Replace touches only supplied components.');
ic(workout_import_plan($snapshot,$conflict,'replace',$scope)['token']!==$preview['token'],'Changed state invalidates preview');
ir(fn()=>workout_import_decode('{"format":"workout-tracker-json","version":2}', $today));
ir(fn()=>workout_import_decode(json_encode(workout_import_export(['workouts'=>[$record,$record]])), $today));
$bad=$record;$bad['photo']='../../private.php';ir(fn()=>workout_import_validate('workouts',[$bad],$today));
$bad=$record;$bad['api_key']='secret';ir(fn()=>workout_import_validate('workouts',[$bad],$today));
ir(fn()=>workout_import_validate('visits',$open,$today));
$active=$empty;$active['visits']=$open;ir(fn()=>workout_import_plan($active,$decoded,'merge',$scope),WorkoutEditConflict::class);
$dir=sys_get_temp_dir().'/workout-import-'.bin2hex(random_bytes(8));mkdir($dir,0700);
try {
    $paths=[];foreach(WORKOUT_IMPORT_KEYS as $k)$paths[$k]=$dir.'/'.$k.'.json';
    $journal=$dir.'/journal.json';$prefix=$dir.'/backup-';
    $lock=workout_import_lock($paths['workouts']);
    try {
        $backup=workout_import_apply($paths,$empty,$preview['after'],$journal,$prefix);
        ic(is_string($backup)&&is_file($prefix.$backup.'.json')&&!is_file($journal),'Automatic safety backup and finalized journal');
        $saved=workout_import_snapshot($paths);
        ic($saved['workouts']==$snapshot['workouts']&&$saved['dashboard'][0]['revision']>$dashboard['revision'],'Stored measurements and advanced revision.');
        ic(workout_import_plan($saved,$decoded,'merge',$scope)['can_commit'],'Repeat merge idempotent despite server-managed revisions');
        ic(workout_import_apply($paths,$saved,workout_import_plan($saved,$decoded,'merge',$scope)['after'],$journal,$prefix)===null,'Identical merge is no-op');
        $next=workout_import_plan($saved,['workouts'=>[],'membership'=>[]],'replace',$scope)['after'];
        $n=0;ir(fn()=>workout_import_apply($paths,$saved,$next,$journal,$prefix,function($path,$rows) use (&$n) {
            if (++$n===2) throw new RuntimeException('Synthetic midway failure');
            JsonStore::update($path,fn($unused)=>$rows);
        }),RuntimeException::class);
        ic(workout_import_hash(workout_import_snapshot($paths))===workout_import_hash($saved)&&!is_file($journal),'Failed multi-file write rolls all records back');
        JsonStore::update($journal,fn($unused)=>[['before'=>$saved]]);
        JsonStore::update($paths['workouts'],fn($unused)=>[]);
        workout_import_recover($journal,$paths);
        ic(workout_import_hash(workout_import_snapshot($paths))===workout_import_hash($saved),'Next request restores interrupted journal.');
        $other=$dir.'/other.json';ic(JsonStore::read($other)['records']===[],'Unrelated account untouched');
    } finally {flock($lock,LOCK_UN);fclose($lock);}
} finally {foreach (glob($dir.'/*') as $f) unlink($f);rmdir($dir);}
echo "Passed complete JSON round-trip, duplicate/conflict preview, scoped tokens, safety backup, rollback and interrupted import recovery.\n";
