<?php
/* File Name: ai-adapters.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic provider requests, bounded origins, discovery and response normalization; no live provider calls.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../ai-adapters.php';
function ad(bool $ok,string $label):void {if(!$ok) throw new RuntimeException($label);}
function ar(callable $fn):void {try {$fn();}catch(RuntimeException|InvalidArgumentException $e){return;}throw new RuntimeException('Expected rejection');}
$key='synthetic-provider-key-1234';
foreach (WORKOUT_AI_PROVIDERS as $p) {
    $list=workout_ai_adapter_list($p,$key);
    workout_ai_adapter_validate_url($list);
    ad(!str_contains($list['url'],$key)&&str_contains(implode(' ',$list['headers']),$key)&&$list['body']===null,'Header-only credential and fixed model list endpoint');
    $req=workout_ai_adapter_generate($p,$key,'synthetic-model','Return JSON','Synthetic input',200,true);
    workout_ai_adapter_validate_url($req);
    ad($req['method']==='POST'&&!str_contains(json_encode($req['body']),$key),'Key stays in header only');
    $bad=$req;$bad['url']='https://api.openai.com.evil.invalid/path';ar(fn()=>workout_ai_adapter_validate_url($bad));
    $bad=$req;$bad['url']='http://'.parse_url($req['url'],PHP_URL_HOST).'/';ar(fn()=>workout_ai_adapter_validate_url($bad));
    ar(fn()=>workout_ai_adapter_generate($p,$key,'https://bad.invalid','system','input',200,true));
    ar(fn()=>workout_ai_adapter_generate($p,$key,'model','system','input',3001,true));
}
$open=workout_ai_adapter_generate('openai',$key,'model','system','input',200,true);
ad($open['body']['max_completion_tokens']===200&&$open['body']['store']===false&&$open['body']['response_format']['type']==='json_object','OpenAI bounded nonstored JSON mode');
$anth=workout_ai_adapter_generate('anthropic',$key,'model','system','input',200,true);
ad($anth['body']['max_tokens']===200&&isset($anth['body']['system']),'Claude separate system prompt and token bound');
$gem=workout_ai_adapter_generate('gemini',$key,'model','system','input',200,true);
ad($gem['body']['generationConfig']['maxOutputTokens']===200&&$gem['body']['generationConfig']['responseMimeType']==='application/json','Gemini bounded output and JSON mime type');
$models=workout_ai_adapter_models('openai',['data'=>[['id'=>'gpt-example'],['id'=>'text-embedding-3-small'],['id'=>'gpt-example'],['id'=>'https://bad.invalid']]]);
ad(array_column($models['models'],'id')===['gpt-example'],'OpenAI discovery filters obviously non-chat/malformed IDs; no compatibility guarantee');
$models=workout_ai_adapter_models('anthropic',['data'=>[['id'=>'claude-example'],['id'=>'retired-example','lifecycle'=>'retired']],'has_more'=>true,'last_id'=>'claude-example']);
ad(count($models['models'])===1&&$models['next_cursor']==='claude-example','Claude pagination and retired filtering');
$models=workout_ai_adapter_models('gemini',['models'=>[['name'=>'models/gemini-example','supportedGenerationMethods'=>['generateContent']],['name'=>'models/embed','supportedGenerationMethods'=>['embedContent']]],'nextPageToken'=>'cursor']);
ad(array_column($models['models'],'id')===['gemini-example']&&$models['next_cursor']==='cursor','Gemini generation-capable models only');
$answer='{"ok":true}';
$results=[
    'openai'=>['choices'=>[['finish_reason'=>'stop','message'=>['content'=>$answer]]],'usage'=>['prompt_tokens'=>10,'completion_tokens'=>5]],
    'anthropic'=>['stop_reason'=>'end_turn','content'=>[['type'=>'thinking','thinking'=>'private'],['type'=>'text','text'=>$answer]],'usage'=>['input_tokens'=>10,'output_tokens'=>5]],
    'gemini'=>['candidates'=>[['finishReason'=>'STOP','content'=>['parts'=>[['thought'=>true,'text'=>'private'],['text'=>$answer]]]]],'usageMetadata'=>['promptTokenCount'=>10,'candidatesTokenCount'=>5]],
];
foreach($results as $p=>$data) {
    $r=workout_ai_adapter_result($p,$data);ad($r['text']===$answer&&$r['usage']===['input_tokens'=>10,'output_tokens'=>5],'Normalized text and token usage '.$p);
    ar(fn()=>workout_ai_adapter_result($p,[]));
}
echo "Three provider request/response adapters, fixed-origin guard and model discovery tests passed (no external calls).\n";
