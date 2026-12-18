<?php
/* File Name: ai-coach.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Verify exact, private preview, no auto-run or writes, stale confirmation and cost ranking.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../ai-coach.php';
function check(bool $v,string $msg):void {if(!$v)throw new RuntimeException($msg);}
function reject(callable $fn,string $class):void {try{$fn();}catch(Throwable $e){if($e instanceof $class)return;throw $e;}throw new RuntimeException('Expected '.$class);}
$records=[
    ['exercise'=>'bike','date'=>'2026-12-17','duration_minutes'=>30,'duration_seconds'=>30,'distance_miles'=>5,'notes'=>'private raw note','tag'=>'private tag','id'=>'record-secret','heart_rate_bpm'=>145,'photos'=>['private photo']],
    ['exercise'=>'stationary bike','date'=>'2026-12-10','duration_minutes'=>25,'distance_miles'=>4],
    ['exercise'=>'leg press','date'=>'2026-12-17','sets_detail'=>[['reps'=>10,'weight_lb'=>100,'note'=>'private set note'],['reps'=>8,'weight_lb'=>110]]],
    ['exercise'=>'leg press','date'=>'2026-12-11','sets'=>2,'reps'=>9,'weight_lb'=>105],
    ['exercise'=>'deleted secret','date'=>'2026-12-17','deleted_at'=>'yes','duration_minutes'=>900],
    ['exercise'=>'historical secret','date'=>'2026-05-01','duration_minutes'=>900],
    ['exercise'=>'future secret','date'=>'2026-12-19','duration_minutes'=>900],
];
$payload=workout_ai_coach_payload($records,'2026-12-18','What changed?');
$encoded=json_encode($payload,JSON_THROW_ON_ERROR);
foreach(['private raw note','private tag','record-secret','heart_rate','private photo','private set note','2026-12-','deleted secret','historical secret','future secret'] as $exclude)check(!str_contains($encoded,$exclude),'Excluded '.$exclude);
check($payload['active_workout_days']===3&&$payload['window_days']===84&&count($payload['exercises'])===2,'Active dates and exercise aliases');
check($payload['exercises'][0]['exercise']==='leg press'&&$payload['exercises'][0]['weeks'][1]['heaviest_logged_weight_lb']===110.0&&$payload['exercises'][0]['weeks'][1]['total_reps']===18.0,'Strength data exact');
check($payload['exercises'][1]['weeks'][1]['duration_minutes']===30.5,'Duration includes seconds');
$rank=workout_ai_rank_models('gemini',[['id'=>'unknown'],['id'=>'gemini-4-carbon'],['id'=>'gemini-3.1-flash-lite']]);
check(array_column($rank,'id')===['gemini-3.1-flash-lite','gemini-4-carbon','unknown'],'Known cost sorts, unknown last');
check($rank[0]['estimated_usd']===0.00125&&$rank[2]['estimated_usd']===null,'Illustrative cost calculation');
$root=sys_get_temp_dir().'/workout-ai-coach-'.bin2hex(random_bytes(8));mkdir($root,0700);
$user=['id'=>'synthetic-coach-user','role'=>'member'];$master=random_bytes(32);$cfg=workout_ai_access_config([]);
$path=workout_ai_vault_path($root,$user['id']);$key='synthetic-coach-secret';$calls=0;
try {
    workout_ai_vault_save($path,['action'=>'save_key','revision'=>0,'provider'=>'openai','key'=>$key],$user['id'],$master);
    workout_ai_vault_save($path,['action'=>'select_personal','revision'=>1,'provider'=>'openai','model'=>'test-coach'],$user['id'],$master);
    $in=['consent'=>true,'revision'=>2,'selection'=>['provider'=>'openai','model'=>'test-coach','mode'=>'personal'],'today'=>'2026-12-18','question'=>'What changed?'];
    $fake=static function(array $req) use (&$calls,$encoded):array {++$calls;check($req['body']['messages'][1]['content']===$encoded,'Exact preview transmitted');return ['choices'=>[['finish_reason'=>'stop','message'=>['content'=>'Review only.']]],'usage'=>['prompt_tokens'=>20,'completion_tokens'=>4]];};
    $preview=workout_ai_coach_route('ai_coach_preview',$in,$records,$root,$user,$cfg,$master,true,$fake,1000);
    check($calls===0&&$preview['preview']===$payload,'Preview is local only');
    $in['preview_hash']=$preview['preview_hash'];
    reject(fn()=>workout_ai_coach_route('ai_coach',array_replace($in,['question'=>'Changed']),$records,$root,$user,$cfg,$master,true,$fake,1001),WorkoutEditConflict::class);
    $changed=$records;$changed[0]['duration_minutes']=35;
    reject(fn()=>workout_ai_coach_route('ai_coach',$in,$changed,$root,$user,$cfg,$master,true,$fake,1001),WorkoutEditConflict::class);
    reject(fn()=>workout_ai_coach_route('ai_coach',array_replace($in,['consent'=>false]),$records,$root,$user,$cfg,$master,true,$fake,1001),InvalidArgumentException::class);
    check($calls===0,'Stale or unconsented requests do not call provider');
    $result=workout_ai_coach_route('ai_coach',$in,$records,$root,$user,$cfg,$master,true,$fake,1001);
    check($calls===1&&$result['answer']==='Review only.'&&$result['ai']['usage'][0]['kind']==='coach','Explicit send works');
    check(!is_file($root.'/'.hash('sha256',$user['id']).'.json')&&!is_file($root.'/'.hash('sha256',$user['id']).'.planner.json'),'No workout or planner writes');
    echo "AI coach minimization, preview, consent and pricing tests passed.\n";
}finally{foreach(glob($root.'/*')?:[] as $f)unlink($f);rmdir($root);}
