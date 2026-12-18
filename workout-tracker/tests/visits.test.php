<?php
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../membership.php';
require_once __DIR__.'/../visits.php';
function check(bool $ok,string $message):void {if(!$ok)throw new RuntimeException($message);}
function conflict(callable $f):void {try{$f();throw new RuntimeException('Expected conflict.');}catch(WorkoutEditConflict $e){}}
$now=strtotime('2026-12-17T15:00:00Z');
$start=['transition'=>'start','date'=>'2026-12-17','home_workout'=>false];
$v=workout_visit_transition([],[],$start,$now);
$id=$v[0]['id'];$r=[['date'=>'2026-12-17','home_workout'=>false,'created_at'=>gmdate('c',$now+100)]];
check($v[0]['status']==='active'&&$v[0]['revision']===1,'Start');
conflict(fn()=>workout_visit_transition($v,[],$start,$now+1));
$attached=workout_visit_attach($v,$id,$r,[],$now+100);
check($attached[0]['visit_id']===$id,'Attach exercise');
conflict(fn()=>workout_visit_attach($v,str_repeat('a',24),$r,[],$now+100));
try{workout_visit_attach($v,$id,[array_replace($r[0],['home_workout'=>true])],[],$now+100);throw new RuntimeException('Wrong location accepted.');}catch(InvalidArgumentException $e){}
$pause=['transition'=>'pause','id'=>$id,'revision'=>1];
$v=workout_visit_transition($v,$attached,$pause,$now+120);
check($v[0]['elapsed_seconds']===120&&$v[0]['status']==='paused','Pause');
conflict(fn()=>workout_visit_transition($v,$attached,$pause,$now+121));
$v=workout_visit_transition($v,$attached,['transition'=>'resume','id'=>$id,'revision'=>2],$now+300);
check(workout_visit_view($v[0],$attached,$now+360)['display_seconds']===180,'Resume excludes pause');
$stale=workout_visit_view($v[0],$attached,$now+8000);
check($stale['stale']&&$stale['display_seconds']===120,'Forgotten visit stops at activity');
conflict(fn()=>workout_visit_attach($v,$id,$r,$attached,$now+8000));
$v=workout_visit_transition($v,$attached,['transition'=>'finish','id'=>$id,'revision'=>3],$now+8000);
check($v[0]['ended_at']===$now+300&&$v[0]['elapsed_seconds']===120,'Finish stale visit at last activity');
conflict(fn()=>workout_visit_attach($v,$id,$r,$attached,$now+8000));
$v=workout_visit_transition($v,$attached,['transition'=>'correct_duration','id'=>$id,'revision'=>4,'duration_seconds'=>600],$now+8001);
check($v[0]['elapsed_seconds']===600&&count($v[0]['history'])===4,'Correction is audited');
$v=workout_visit_transition($v,$attached,array_replace($start,['home_workout'=>true]),$now+8002);
check(count($v)===2&&$v[1]['id']!==$id&&$v[1]['home_workout'],'Separate same-day visit');
$dir=sys_get_temp_dir().'/workout-visits-'.bin2hex(random_bytes(8));mkdir($dir,0700);
try{
 $a=$dir.'/a.json';$b=$dir.'/b.json';
 workout_visit_guard($a,fn()=>\Jasr\Framework\JsonStore::update($a,fn(array $old):array=>$v));
 check(workout_visit_read($a)===$v,'Round trip');
 check(workout_visit_read($b)===[],'Per-user isolation');
}finally{foreach(glob($dir.'/*') as $f)unlink($f);rmdir($dir);}
echo "Passed visit start, attach, pause, resume, stale guard, finish, correction, revision and isolation.\n";
