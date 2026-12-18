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

// Custom server-backed timeout is per visit, changes only at explicit resume,
// and older rows without a timeout retain the original two-hour cutoff.
$custom=workout_visit_transition([],[],array_replace($start,['idle_seconds'=>900]),$now);
$cid=$custom[0]['id'];
check($custom[0]['idle_seconds']===900,'Custom timeout persisted');
check(!workout_visit_view($custom[0],[],$now+899)['stale'],'Before custom threshold');
check(workout_visit_view($custom[0],[],$now+900)['stale'],'Custom threshold reached');
$legacy=$custom[0];unset($legacy['idle_seconds']);
check(!workout_visit_view($legacy,[],$now+900)['stale']&&workout_visit_view($legacy,[],$now+7200)['stale'],'Legacy default retained');
$custom=workout_visit_transition($custom,[],['transition'=>'resume','id'=>$cid,'revision'=>1,'idle_seconds'=>1800],$now+901);
check($custom[0]['elapsed_seconds']===0&&$custom[0]['idle_seconds']===1800,'Resume changes timeout without counting forgotten time');
try{workout_visit_transition([],[],array_replace($start,['idle_seconds'=>899]),$now);throw new RuntimeException('Invalid timeout accepted.');}catch(InvalidArgumentException $e){}

$finished=workout_visit_transition($custom,[],['transition'=>'finish','id'=>$cid,'revision'=>2],$now+1801);
$unrelated=workout_visit_transition($finished,[],$start,$now+1900);
$original=$unrelated[0];
$entry=['id'=>str_repeat('e',24),'date'=>'2026-12-17','home_workout'=>false,'visit_id'=>$cid,'exercise'=>'treadmill','duration_minutes'=>25];
$input=['transition'=>'correct_visit','id'=>$cid,'revision'=>3,'started_at'=>$now-86400,'ended_at'=>$now-86400+2400,
 'duration_seconds'=>1800,'date'=>'2026-12-16','home_workout'=>true];
$corrected=workout_visit_transition($unrelated,[$entry],$input,$now+2000);
check($corrected[0]['date']==='2026-12-16'&&$corrected[0]['home_workout']&&$corrected[0]['elapsed_seconds']===1800,'Historical correction changes visit anchor');
check($corrected[1]===$unrelated[1]&&$corrected[0]['id']===$cid&&$entry['date']==='2026-12-17','Open visit and original exercise unaffected');
conflict(fn()=>workout_visit_transition($corrected,[$entry],$input,$now+2001));
try{workout_visit_transition($unrelated,[$entry],array_replace($input,['ended_at'=>$now+5000]),$now+2000);throw new RuntimeException('Future end accepted.');}catch(InvalidArgumentException $e){}
$late=[['date'=>'2026-12-16','home_workout'=>true,'exercise'=>'bike']];
check(workout_visit_attach($corrected,$cid,$late,[$entry],$now+2000,4)[0]['visit_id']===$cid,'Explicit late attach to finished visit');
conflict(fn()=>workout_visit_attach($corrected,$cid,$late,[$entry],$now+2000,3));
conflict(fn()=>workout_visit_attach($corrected,$cid,$late,[$entry],$now+2000));
conflict(fn()=>workout_visit_attach($corrected,$unrelated[1]['id'],$late,[$entry],$now+2000,1));
try{workout_visit_attach($corrected,$cid,[array_replace($late[0],['date'=>'2026-12-17'])],[$entry],$now+2000,4);throw new RuntimeException('Wrong historical date accepted.');}catch(InvalidArgumentException $e){}
$restored=workout_visit_transition($corrected,[$entry],['transition'=>'restore_visit','id'=>$cid,'revision'=>4],$now+2001);
foreach(['date','home_workout','started_at','ended_at','elapsed_seconds','last_activity'] as $key)check($restored[0][$key]===$original[$key],'Restore previous '.$key);
check($restored[0]['revision']===5&&count($restored[0]['history'])===4,'Restore appends audit event');
conflict(fn()=>workout_visit_transition($restored,[$entry],['transition'=>'restore_visit','id'=>$cid,'revision'=>5],$now+2002));
echo "Passed configurable inactivity, older visit corrections, finished attachments, conflict checks and audited restore.\n";

// Manual historical creation is retry-safe, including a second same-day visit,
// and selected prior exercises can be moved without altering their measurements.
$manual=['transition'=>'create_finished','id'=>str_repeat('7',24),'date'=>'2026-12-16','started_at'=>$now-86400,
 'ended_at'=>$now-86400+3600,'duration_seconds'=>2700,'home_workout'=>false];
$manualVisits=workout_visit_transition($unrelated,[$entry],$manual,$now+2000);
check(count($manualVisits)===3&&$manualVisits[2]['status']==='finished'&&$manualVisits[2]['elapsed_seconds']===2700,'Backdated finished visit created while another open');
check(workout_visit_transition($manualVisits,[$entry],$manual,$now+2001)===$manualVisits,'Manual creation replay');
conflict(fn()=>workout_visit_transition($manualVisits,[$entry],array_replace($manual,['duration_seconds'=>2701]),$now+2001));
$historical=['id'=>str_repeat('d',24),'session_id'=>'legacy','date'=>'2026-12-16','exercise'=>'bike','duration_minutes'=>22,'photo'=>'private.jpg'];
$move=['id'=>$manual['id'],'revision'=>1,'entries'=>[['id'=>$historical['id'],'revision'=>workout_record_revision($historical)]]];
$moved=workout_visit_reassign([$historical,$entry],$manualVisits,$move);
check($moved[0]['visit_id']===$manual['id']&&$moved[0]['session_id']===$historical['session_id']&&$moved[0]['photo']===$historical['photo'],'Stable session, picture and visit assignment');
check($moved[0]['duration_minutes']===22&&$moved[0]['date']===$historical['date']&&$moved[1]===$entry,'Measurements and unrelated row unchanged');
check($moved[0]['edit_history'][0]['previous']===$historical,'Original historical record audited');
conflict(fn()=>workout_visit_reassign($moved,$manualVisits,$move));
conflict(fn()=>workout_visit_reassign([$historical],$manualVisits,array_replace($move,['revision'=>99])));
$openEntry=array_replace($historical,['visit_id'=>$unrelated[1]['id']]);
conflict(fn()=>workout_visit_reassign([$openEntry],$manualVisits,array_replace($move,['entries'=>[['id'=>$openEntry['id'],'revision'=>workout_record_revision($openEntry)]]])));
$paused=workout_visit_transition($manualVisits,[],['transition'=>'pause','id'=>$unrelated[1]['id'],'revision'=>1],$now+1950);
$fixedOpen=workout_visit_transition($paused,[],['transition'=>'correct_open','id'=>$unrelated[1]['id'],'revision'=>2,'date'=>'2026-12-17','started_at'=>$now+1800,'duration_seconds'=>110],$now+2000);
check($fixedOpen[1]['status']==='paused'&&$fixedOpen[1]['elapsed_seconds']===110&&$fixedOpen[1]['started_at']===$now+1800,'Correct paused timer without resuming');
echo "Passed backdated visit creation, replay, atomic regrouping, preserved history and paused timer correction.\n";
$undo=workout_visit_restore_assignment($moved,$manualVisits,['entry_id'=>$historical['id'],'expected_revision'=>workout_record_revision($moved[0])]);
check(!isset($undo[0]['visit_id'])&&$undo[0]['session_id']===$historical['session_id']&&$undo[0]['photo']===$historical['photo'],'Reassignment undo restores legacy grouping');
check($undo[0]['edit_history'][1]['action']==='visit_reassign_restore'&&$undo[1]===$entry,'Undo audit and unrelated records preserved');
