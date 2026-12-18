<?php
/* File Name: ai-access.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic shared approval, authorization, quota, audit and personal discovery tests.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../ai-controller.php';
function ok(bool $v,string $label):void {if (!$v) throw new RuntimeException($label);}
function deny(callable $fn,string $expected):void {try{$fn();}catch(Throwable $e){if($e instanceof $expected)return;throw $e;}throw new RuntimeException('Expected '.$expected);}
$root=sys_get_temp_dir().'/workout-ai-access-'.bin2hex(random_bytes(8));mkdir($root,0700);
$member=['id'=>'synthetic-a','username'=>'Test A','role'=>'user'];
$other=['id'=>'synthetic-b','username'=>'Test B','role'=>'user'];$admin=['id'=>'synthetic-admin','role'=>'super_admin'];
$master=random_bytes(32);$key='synthetic-shared-secret-1234';$personal='synthetic-personal-secret-4321';
$raw=['shared_enabled'=>true,'provider'=>'openai','model'=>'test-model','api_key'=>$key,'request_limits'=>['per_minute'=>20,'per_day'=>100],'shared_request_limits'=>['per_minute'=>1,'per_day'=>10]];
$cfg=workout_ai_access_config($raw);
$shared=$cfg['shared'];
$select=['mode'=>'shared','provider'=>'openai','model'=>'test-model'];
$selectPersonal=['mode'=>'personal','provider'=>'openai','model'=>'test-personal'];
$fake=static fn(array $request):array=>['choices'=>[['message'=>['content'=>'OK'],'finish_reason'=>'stop']],'usage'=>['prompt_tokens'=>5,'completion_tokens'=>2]];
try {
    ok(workout_ai_access_config(['api_key'=>$key,'model'=>'test-model'])['shared']===null,'Legacy key disabled by default');
    ok(workout_ai_access_config(array_replace($raw,['endpoint'=>'https://bad.example']))['shared']===null,'Unknown endpoint rejected');
    ok(!workout_ai_https(['HTTP_X_FORWARDED_PROTO'=>'https'])&&workout_ai_https(['HTTPS'=>'on']),'Trusted HTTPS only');
    deny(fn()=>workout_ai_identity(['id'=>'demo','demo'=>true]),WorkoutAiDenied::class);
    deny(fn()=>workout_ai_manage('ai_settings',['action'=>'disable','revision'=>0],$root,$member,$cfg,$master,false),WorkoutAiDenied::class);
    deny(fn()=>workout_ai_explicit_context(['revision'=>0,'selection'=>$select]),InvalidArgumentException::class);
    $request=['action'=>'request','revision'=>0,'provider'=>'openai','model'=>'test-model'];
    deny(fn()=>workout_ai_shared_change($root,$member,$shared,array_replace($request,['model'=>'wrong']),1000),WorkoutEditConflict::class);
    $view=workout_ai_manage('ai_shared',$request,$root,$member,$cfg,$master,true,null,1000)['ai'];
    ok($view['shared_grant']['status']==='pending'&&!$view['available']&&$view['approval_requests']===[],'Pending not authorized');
    $id=$view['shared_grant']['id'];$approve=['action'=>'approve','id'=>$id,'revision'=>1];
    deny(fn()=>workout_ai_manage('ai_shared',$approve,$root,$other,$cfg,$master,true),WorkoutAiDenied::class);
    deny(fn()=>workout_ai_manage('ai_settings',['action'=>'select_shared','revision'=>0,'provider'=>'openai','model'=>'test-model'],$root,$member,$cfg,$master,true),WorkoutAiDenied::class);
    $adminView=workout_ai_manage('ai_shared',$approve,$root,$admin,$cfg,$master,true,null,1001)['ai'];
    ok($adminView['approval_requests'][0]['status']==='approved'&&$adminView['approval_requests'][0]['label']==='Test A','Central approval');
    ok(!str_contains(json_encode($adminView),$key)&&!str_contains(json_encode($adminView),$shared['generation']),'No shared secret exposed');
    ok(workout_ai_status($root,$other,$cfg,$master,true)['shared_grant']===null,'Other account cannot see grant');
    $v=workout_ai_manage('ai_settings',['action'=>'select_shared','revision'=>0,'provider'=>'openai','model'=>'test-model'],$root,$member,$cfg,$master,true)['ai'];
    ok($v['available']&&$v['selection']===$select,'Approved shared selection');
    deny(fn()=>workout_ai_resolve($root,$member,$cfg,$master,true,0,$select),WorkoutEditConflict::class);
    deny(fn()=>workout_ai_resolve($root,$member,$cfg,$master,true,1,array_replace($select,['model'=>'other'])),WorkoutEditConflict::class);
    $access=workout_ai_resolve($root,$member,$cfg,$master,true,1,$select);
    $ctx=['consent'=>true,'revision'=>1,'selection'=>$select];
    $result=workout_ai_manage('ai_test',$ctx,$root,$member,$cfg,$master,true,$fake,1010);
    ok($result['tested']===true&&$result['usage']['input_tokens']===5,'Explicit shared test');
    deny(fn()=>workout_ai_manage('ai_test',$ctx,$root,$member,$cfg,$master,true,$fake,1011),WorkoutAiQuota::class);
    $rotated=workout_ai_access_config(array_replace($raw,['api_key'=>'synthetic-new-key-5678']));
    deny(fn()=>workout_ai_resolve($root,$member,$rotated,$master,true,1,$select),WorkoutAiDenied::class);
    workout_ai_manage('ai_shared',['action'=>'revoke','id'=>$id,'revision'=>2],$root,$admin,$cfg,$master,true,null,1020);
    deny(fn()=>workout_ai_resolve($root,$member,$cfg,$master,true,1,$select),WorkoutAiDenied::class);
    deny(fn()=>workout_ai_call($root,$member,$cfg,$access,'test',workout_ai_adapter_generate('openai',$key,'test-model','Synthetic','Test',32,false),$fake,1080),WorkoutAiDenied::class);
    $saved=workout_ai_manage('ai_settings',['action'=>'save_key','revision'=>0,'provider'=>'openai','key'=>$personal],$root,$other,$cfg,$master,true)['ai'];
    ok(!$saved['available']&&!str_contains(json_encode($saved),$personal),'Save personal key does not activate AI');
    $listed=workout_ai_manage('ai_models',['consent'=>true,'revision'=>1,'provider'=>'openai'],$root,$other,$cfg,$master,true,static fn()=>['data'=>[['id'=>'gpt-test-personal']]],1030);
    ok($listed['models'][0]['id']==='gpt-test-personal'&&$listed['ai']['revision']===2,'Explicit model list');
    $v=workout_ai_manage('ai_settings',['action'=>'select_personal','revision'=>2,'provider'=>'openai','model'=>'test-personal'],$root,$other,$cfg,$master,true)['ai'];
    $ctx=['consent'=>true,'revision'=>3,'selection'=>$selectPersonal];
    $v=workout_ai_manage('ai_test',$ctx,$root,$other,$cfg,$master,true,$fake,1031)['ai'];
    ok($v['providers']['openai']['last_validation']['model']==='test-personal'&&$v['available'],'Test exact selected personal model');
    $ctx['revision']=$v['revision'];
    deny(fn()=>workout_ai_manage('ai_test',$ctx,$root,$other,$cfg,$master,true,static fn()=>throw new RuntimeException($personal.' private prompt'),1032),WorkoutAiProviderFailure::class);
    ok(workout_ai_usage_read($root,$other)[0]['status']==='failed','Failure audited');
    foreach(glob($root.'/*usage.json')?:[] as $file) {
        $content=file_get_contents($file);ok(!str_contains($content,$key)&&!str_contains($content,$personal)&&!str_contains($content,'private prompt'),'Audit contains only metadata');
    }
    ok(workout_ai_response_has_key(['text'=>'key ".\\ quoted'],'".\\'),'Redaction checks raw text');
    echo "AI access, approval, quotas and audit tests passed.\n";
} finally {foreach(glob($root.'/*')?:[] as $file)unlink($file);rmdir($root);}
