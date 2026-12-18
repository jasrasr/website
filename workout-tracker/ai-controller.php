<?php
/* File Name: ai-controller.php
Author: Jason Lamb (with help from ChatGPT)
Description: Authenticated AI settings/discovery/test controller and explicit request context.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/ai-access.php';
require_once __DIR__.'/ai-pricing.php';

function workout_ai_json_input(mixed $raw,int $max=4096): array {
    if (!is_string($raw)||strlen($raw)>$max) throw new InvalidArgumentException('Invalid AI request.');
    try {$input=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}
    catch (JsonException $e) {throw new InvalidArgumentException('Invalid AI request.');}
    if (!is_array($input)||array_is_list($input)) throw new InvalidArgumentException('Invalid AI request.');
    return $input;
}
function workout_ai_explicit_context(array $input): array {
    if (($input['consent']??null)!==true||!is_int($input['revision']??null)||!is_array($input['selection']??null)) throw new InvalidArgumentException('Confirm the selected AI provider and model before sending.');
    return $input;
}
function workout_ai_status(string $root,array $user,array $config,?string $master,bool $https): array {
    $view=workout_ai_public_state($root,$user,$config,$master,$https);
    $view['usage']=workout_ai_usage_read($root,$user);
    return $view;
}
function workout_ai_manage(string $route,array $input,string $root,array $user,array $config,?string $master,bool $https,?callable $transport=null,?int $now=null): array {
    $uid=workout_ai_identity($user);$now??=time();
    if (!$https) throw new WorkoutAiDenied('AI settings require a secure HTTPS connection.');
    $path=workout_ai_vault_path($root,$uid);
    if ($route==='ai_settings') {
        if (($input['action']??null)==='select_shared') {
            $shared=$config['shared'];
            if ($shared===null||($input['provider']??null)!==$shared['provider']||($input['model']??null)!==$shared['model']||
                !workout_ai_shared_approved(workout_ai_shared_read($root),$user,$shared)) throw new WorkoutAiDenied('Request and receive current shared AI approval first.');
        }
        workout_ai_vault_save($path,$input,$uid,$master);
    } elseif ($route==='ai_shared') {
        workout_ai_shared_change($root,$user,$config['shared'],$input,$now);
    } elseif ($route==='ai_models') {
        if (($input['consent']??null)!==true||!is_int($input['revision']??null)) throw new InvalidArgumentException('Confirm the provider model-list request.');
        $provider=workout_ai_provider($input['provider']??null);
        $cursor=$input['cursor']??null;
        if ($cursor!==null&&!is_string($cursor)) throw new InvalidArgumentException('Invalid model-list cursor.');
        $access=workout_ai_discovery_access($root,$user,$config,$master,$https,$input['revision'],$provider);
        $request=workout_ai_adapter_list($provider,$access['key'],$cursor);
        try {$result=workout_ai_call($root,$user,$config,$access,'models',$request,$transport,$now);}
        catch (WorkoutAiProviderFailure $e) {workout_ai_vault_validation($path,$access['revision'],$provider,'failed',$now);throw $e;}
        workout_ai_vault_validation($path,$access['revision'],$provider,'listed',$now);
        return ['ai'=>workout_ai_status($root,$user,$config,$master,$https),'models'=>workout_ai_rank_models($provider,$result['models']),'next_cursor'=>$result['next_cursor']];
    } elseif ($route==='ai_test') {
        $ctx=workout_ai_explicit_context($input);
        $access=workout_ai_resolve($root,$user,$config,$master,$https,$ctx['revision'],$ctx['selection']);
        // No workout information, personal notes or identity in this paid test.
        $request=workout_ai_adapter_generate($access['provider'],$access['key'],$access['model'],'Respond with a short plain-text acknowledgment only.','Synthetic workout tracker connection test. Reply OK.',128,false);
        try {$result=workout_ai_call($root,$user,$config,$access,'test',$request,$transport,$now);}
        catch (WorkoutAiProviderFailure $e) {if ($access['mode']==='personal') workout_ai_vault_validation($path,$access['revision'],$access['provider'],'failed',$now,$access['model']);throw $e;}
        if ($access['mode']==='personal') workout_ai_vault_validation($path,$access['revision'],$access['provider'],'tested',$now,$access['model']);
        return ['ai'=>workout_ai_status($root,$user,$config,$master,$https),'tested'=>true,'usage'=>$result['usage']];
    } else throw new InvalidArgumentException('Unknown AI management action.');
    return ['ai'=>workout_ai_status($root,$user,$config,$master,$https)];
}
