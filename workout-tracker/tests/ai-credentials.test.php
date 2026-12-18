<?php
/* File Name: ai-credentials.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic Sodium encryption, account binding, redacted settings and revision tests.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../ai-credentials.php';
function ac(bool $ok,string $label):void {if (!$ok) throw new RuntimeException($label);}
function reject(callable $fn,string $expected=RuntimeException::class):void {try{$fn();}catch(Throwable $e){if($e instanceof $expected)return;throw $e;}throw new RuntimeException('Expected rejection.');}
ac(function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt'),'Sodium required for credential tests.');
$master=random_bytes(32);$uid='synthetic-account-a';$other='synthetic-account-b';$key='synthetic-provider-key-1234';
$sealed=workout_ai_seal($master,$uid,'openai',$key);
ac(!str_contains($sealed,$key)&&$sealed!==workout_ai_seal($master,$uid,'openai',$key),'Random authenticated ciphertext');
ac(workout_ai_unseal($master,$uid,'openai',$sealed)===$key,'Decryption');
reject(fn()=>workout_ai_unseal($master,$other,'openai',$sealed));
reject(fn()=>workout_ai_unseal($master,$uid,'gemini',$sealed));
reject(fn()=>workout_ai_unseal(random_bytes(32),$uid,'openai',$sealed));
$bytes=base64_decode($sealed,true);$bytes[strlen($bytes)-1]=chr(ord($bytes[strlen($bytes)-1])^1);
reject(fn()=>workout_ai_unseal($master,$uid,'openai',base64_encode($bytes)));
reject(fn()=>workout_ai_key_value("synthetic-key\r\nInjected: yes"),InvalidArgumentException::class);
reject(fn()=>workout_ai_model('https://malicious.example'),InvalidArgumentException::class);
$root=sys_get_temp_dir().'/workout-ai-test-'.bin2hex(random_bytes(8));mkdir($root,0700);
$path=workout_ai_vault_path($root,$uid);$otherPath=workout_ai_vault_path($root,$other);
try{
    $empty=workout_ai_vault_read($path);
    ac($empty['revision']===0&&$empty['selection']===null,'AI off by default');
    reject(fn()=>workout_ai_vault_save($path,['action'=>'save_key','revision'=>0,'provider'=>'openai','key'=>$key],$uid,null));
    $s=workout_ai_vault_save($path,['action'=>'save_key','revision'=>0,'provider'=>'openai','key'=>$key],$uid,$master);
    ac($s['revision']===1&&$s['selection']===null,'Saving key never enables AI');
    $raw=file_get_contents($path);$public=json_encode(workout_ai_vault_public($s,true),JSON_THROW_ON_ERROR);
    ac(!str_contains($raw,$key)&&!str_contains($public,$key)&&!str_contains($public,$s['providers']['openai']['sealed']),'No plaintext on disk or ciphertext in browser metadata.');
    ac(str_contains($public,'1234'),'Last four only');
    ac(workout_ai_vault_read($otherPath)['providers']===[],'Per-account path isolation');
    reject(fn()=>workout_ai_vault_save($path,['action'=>'select_personal','revision'=>0,'provider'=>'openai','model'=>'test-model'],$uid,$master),WorkoutEditConflict::class);
    $s=workout_ai_vault_save($path,['action'=>'select_personal','revision'=>1,'provider'=>'openai','model'=>'test-model'],$uid,$master);
    ac($s['selection']===['mode'=>'personal','provider'=>'openai','model'=>'test-model'],'Explicit model selection');
    $s=workout_ai_vault_validation($path,2,'openai','listed',123);
    ac($s['providers']['openai']['last_validation']===['status'=>'listed','at'=>123],'Redacted validation timestamp');
    reject(fn()=>workout_ai_vault_validation($path,2,'openai','failed',124),WorkoutEditConflict::class);
    $s=workout_ai_vault_save($path,['action'=>'save_key','revision'=>3,'provider'=>'openai','key'=>'synthetic-replacement-5678'],$uid,$master);
    ac($s['selection']===null&&$s['providers']['openai']['last_validation']===null,'Replacement requires explicit reselection and test');
    $s=workout_ai_vault_save($path,['action'=>'remove_key','revision'=>4,'provider'=>'openai'],$uid,null);
    ac($s['providers']===[]&&$s['selection']===null,'Removal works even without master key');
    $s=workout_ai_vault_save($path,['action'=>'select_shared','revision'=>5,'provider'=>'anthropic','model'=>'test-model'],$uid,null);
    ac($s['selection']['mode']==='shared'&&workout_ai_vault_personal($s,'anthropic',$uid,$master)===null,'Shared preference does not grant a personal key');
    $s=workout_ai_vault_save($path,['action'=>'disable','revision'=>6],$uid,null);
    ac($s['selection']===null,'Disable is local and explicit');
}finally{foreach(glob($root.'/*')?:[] as $file)unlink($file);rmdir($root);}
echo "AI credential vault encryption, account/provider binding, redaction, revision and explicit selection passed.\n";
