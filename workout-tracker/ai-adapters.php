<?php
/* File Name: ai-adapters.php
Author: Jason Lamb (with help from ChatGPT)
Description: Fixed-origin provider API descriptors, response normalization and bounded HTTPS transport.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/ai-credentials.php';

function workout_ai_adapter_headers(string $provider,string $key): array {
    $key=workout_ai_key_value($key);
    return match(workout_ai_provider($provider)) {
        'openai'=>['Authorization: Bearer '.$key,'Content-Type: application/json'],
        'anthropic'=>['Authorization: Bearer '.$key,'anthropic-version: 2026-10-21','Content-Type: application/json'],
        'gemini'=>['x-goog-api-key: '.$key,'Content-Type: application/json'],
    };
}
function workout_ai_adapter_list(string $provider,string $key,?string $cursor=null): array {
    if ($cursor!==null&&(strlen($cursor)>1024||preg_match('/[\x00-\x20\x7f]/',$cursor))) throw new InvalidArgumentException('Invalid model list cursor.');
    $url=match(workout_ai_provider($provider)){
        'openai'=>'https://api.openai.com/v1/models',
        'anthropic'=>'https://api.anthropic.com/v1/models?limit=100'.($cursor!==null?'&after_id='.rawurlencode($cursor):''),
        'gemini'=>'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100'.($cursor!==null?'&pageToken='.rawurlencode($cursor):''),
    };
    return ['provider'=>$provider,'method'=>'GET','url'=>$url,'headers'=>workout_ai_adapter_headers($provider,$key),'body'=>null];
}
function workout_ai_adapter_generate(string $provider,string $key,string $model,string $system,string $input,int $maxTokens,bool $json): array {
    $provider=workout_ai_provider($provider);$model=workout_ai_model($model);
    if ($maxTokens<1||$maxTokens>3000||strlen($system)>12000||strlen($input)>48000||$system===''||$input==='') throw new InvalidArgumentException('AI request exceeds its configured bounds.');
    if ($json) $system.="\nReturn one JSON object only, without Markdown fences.";
    if ($provider==='openai') {
        $url='https://api.openai.com/v1/chat/completions';
        $body=['model'=>$model,'messages'=>[['role'=>'system','content'=>$system],['role'=>'user','content'=>$input]],'max_completion_tokens'=>$maxTokens,'store'=>false];
        if ($json) $body['response_format']=['type'=>'json_object'];
    } elseif ($provider==='anthropic') {
        $url='https://api.anthropic.com/v1/messages';
        $body=['model'=>$model,'system'=>$system,'messages'=>[['role'=>'user','content'=>$input]],'max_tokens'=>$maxTokens];
    } else {
        $url='https://generativelanguage.googleapis.com/v1beta/models/'.rawurlencode($model).':generateContent';
        $body=['systemInstruction'=>['parts'=>[['text'=>$system]]],'contents'=>[['role'=>'user','parts'=>[['text'=>$input]]]],'generationConfig'=>['maxOutputTokens'=>$maxTokens]];
        if ($json) $body['generationConfig']['responseMimeType']='application/json';
    }
    return ['provider'=>$provider,'method'=>'POST','url'=>$url,'headers'=>workout_ai_adapter_headers($provider,$key),'body'=>$body];
}
function workout_ai_adapter_models(string $provider,array $data): array {
    $provider=workout_ai_provider($provider);$rows=$provider==='gemini'?($data['models']??null):($data['data']??null);
    if (!is_array($rows)||!array_is_list($rows)) throw new RuntimeException('Provider returned an invalid model list.');
    $models=[];
    foreach (array_slice($rows,0,1000) as $row) {
        if (!is_array($row)) continue;
        $id=$provider==='gemini'?($row['name']??null):($row['id']??null);
        if (!is_string($id)) continue;
        if ($provider==='gemini') {
            if (!str_starts_with($id,'models/')||!in_array('generateContent',is_array($row['supportedGenerationMethods']??null)?$row['supportedGenerationMethods']:[],true)) continue;
            $id=substr($id,7);
        } elseif ($provider==='openai') {
            // OpenAI model discovery does not guarantee chat compatibility.
            // Exclude obvious non-chat families; remaining models require an explicit inference test.
            if (preg_match('/(?:embedding|image|audio|tts|whisper|moderation|realtime|sora|transcri)/i',$id)) continue;
        } elseif (($row['lifecycle']??null)==='retired') continue;
        try {workout_ai_model($id);} catch (InvalidArgumentException $e) {continue;}
        $models[$id]=['id'=>$id,'validation'=>'not_tested'];
    }
    ksort($models,SORT_NATURAL|SORT_FLAG_CASE);
    $cursor=match($provider){
        'openai'=>null,
        'anthropic'=>($data['has_more']??false)===true?($data['last_id']??null):null,
        'gemini'=>$data['nextPageToken']??null,
    };
    if (!is_string($cursor)||$cursor===''||strlen($cursor)>1024||preg_match('/[\x00-\x20\x7f]/',$cursor)) $cursor=null;
    return ['models'=>array_values($models),'next_cursor'=>$cursor];
}
function workout_ai_usage_count(mixed $v): ?int {return is_int($v)&&$v>=0&&$v<=100000000?$v:null;}
function workout_ai_adapter_result(string $provider,array $data): array {
    $provider=workout_ai_provider($provider);$text='';$input=null;$output=null;
    if ($provider==='openai') {
        $choice=$data['choices'][0]??null;
        if (!is_array($choice)||!empty($choice['message']['refusal'])||($choice['finish_reason']??null)!=='stop'||!is_string($choice['message']['content']??null)) throw new RuntimeException('Provider returned an incomplete or refused response.');
        $text=$choice['message']['content'];$input=workout_ai_usage_count($data['usage']['prompt_tokens']??null);$output=workout_ai_usage_count($data['usage']['completion_tokens']??null);
    } elseif ($provider==='anthropic') {
        if (!in_array($data['stop_reason']??null,['end_turn','stop_sequence'],true)||!is_array($data['content']??null)) throw new RuntimeException('Provider returned an incomplete or refused response.');
        foreach ($data['content'] as $part) if (is_array($part)&&($part['type']??null)==='text'&&is_string($part['text']??null)) $text.=$part['text'];
        $input=workout_ai_usage_count($data['usage']['input_tokens']??null);$output=workout_ai_usage_count($data['usage']['output_tokens']??null);
    } else {
        $c=$data['candidates'][0]??null;
        if (!is_array($c)||($c['finishReason']??null)!=='STOP'||!is_array($c['content']['parts']??null)) throw new RuntimeException('Provider returned an incomplete or refused response.');
        foreach ($c['content']['parts'] as $part) if (is_array($part)&&empty($part['thought'])&&is_string($part['text']??null)) $text.=$part['text'];
        $input=workout_ai_usage_count($data['usageMetadata']['promptTokenCount']??null);$output=workout_ai_usage_count($data['usageMetadata']['candidatesTokenCount']??null);
    }
    if (trim($text)===''||strlen($text)>64000||preg_match('//u',$text)!==1) throw new RuntimeException('Provider returned no usable answer.');
    return ['text'=>$text,'usage'=>['input_tokens'=>$input,'output_tokens'=>$output]];
}
function workout_ai_adapter_validate_url(array $request): void {
    $provider=workout_ai_provider($request['provider']??null);
    $u=parse_url(is_string($request['url']??null)?$request['url']:'');
    $host=match($provider){'openai'=>'api.openai.com','anthropic'=>'api.anthropic.com','gemini'=>'generativelanguage.googleapis.com'};
    if (!is_array($u)||($u['scheme']??null)!=='https'||($u['host']??null)!==$host||isset($u['user'])||isset($u['pass'])||isset($u['port'])||isset($u['fragment'])) throw new RuntimeException('AI provider endpoint rejected.');
    $path=$u['path']??'';$method=$request['method']??null;
    $valid=match($provider){
        'openai'=>($path==='/v1/models'&&$method==='GET')||($path==='/v1/chat/completions'&&$method==='POST'),
        'anthropic'=>($path==='/v1/models'&&$method==='GET')||($path==='/v1/messages'&&$method==='POST'),
        'gemini'=>($path==='/v1beta/models'&&$method==='GET')||($method==='POST'&&preg_match('~^/v1beta/models/[A-Za-z0-9][A-Za-z0-9._%:-]{0,599}:generateContent$~D',$path)),
    };
    if (!$valid||($method==='POST'&&isset($u['query']))) throw new RuntimeException('AI provider endpoint rejected.');
}
// Calls must be authorized/reserved by the future controller before this transport is invoked.
function workout_ai_adapter_http(array $request): array {
    workout_ai_adapter_validate_url($request);
    if (!function_exists('curl_init')) throw new RuntimeException('AI HTTPS transport unavailable.');
    $ch=curl_init($request['url']);if (!$ch) throw new RuntimeException('AI HTTPS transport unavailable.');
    $raw='';
    try {
        $opts=[CURLOPT_HTTPHEADER=>$request['headers'],CURLOPT_TIMEOUT=>25,CURLOPT_CONNECTTIMEOUT=>6,
            CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
            CURLOPT_WRITEFUNCTION=>static function($handle,string $chunk) use (&$raw):int {
                if (strlen($raw)+strlen($chunk)>2097152) return 0;
                $raw.=$chunk;return strlen($chunk);
            }];
        if ($request['method']==='POST') {$opts[CURLOPT_POST]=true;$opts[CURLOPT_POSTFIELDS]=json_encode($request['body'],JSON_THROW_ON_ERROR);}
        curl_setopt_array($ch,$opts);$ok=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);
    } finally {curl_close($ch);}
    // Never echo raw provider errors, URLs/headers, credentials or prompts.
    if ($ok===false) throw new RuntimeException('Provider connection failed or response exceeded the limit.');
    if (in_array($code,[401,403],true)) throw new RuntimeException('Provider rejected the key or access to the selected model.');
    if ($code===429) throw new RuntimeException('Provider rate or quota limit reached.');
    if ($code<200||$code>=300) throw new RuntimeException('Provider request failed. Verify model access and billing.');
    try {$data=json_decode($raw,true,64,JSON_THROW_ON_ERROR);}
    catch (JsonException $e) {throw new RuntimeException('Provider returned invalid JSON.');}
    if (!is_array($data)) throw new RuntimeException('Provider returned invalid JSON.');
    return $data;
}
