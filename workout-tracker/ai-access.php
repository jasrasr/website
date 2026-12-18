<?php
/* File Name: ai-access.php
Author: Jason Lamb (with help from ChatGPT)
Description: Explicit account-scoped AI access, shared approval, quotas and redacted audit.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/ai-adapters.php';
require_once __DIR__.'/ai-limits.php';
use Jasr\Framework\JsonStore;

final class WorkoutAiDenied extends RuntimeException {}
final class WorkoutAiProviderFailure extends RuntimeException {}
final class WorkoutAiQuota extends RuntimeException {
    public function __construct(public readonly int $retryAfter) {parent::__construct('AI request limit reached. Local workout entry remains available.');}
}
function workout_ai_identity(array $user): string {
    if (!empty($user['demo'])||!is_string($user['id']??null)||$user['id']==='') throw new WorkoutAiDenied('AI is unavailable for this account.');
    return $user['id'];
}
function workout_ai_admin(array $user): bool {
    return empty($user['demo'])&&is_string($user['id']??null)&&$user['id']!==''&&($user['role']??null)==='super_admin';
}
function workout_ai_https(array $server): bool {
    // Never trust a client-supplied Forwarded/X-Forwarded-Proto header.
    return in_array(strtolower((string)($server['HTTPS']??'')),['on','1'],true);
}
function workout_ai_access_config(array $raw): array {
    $limits=workout_ai_limits($raw);
    $global=workout_ai_limits(['request_limits'=>($raw['shared_request_limits']??['per_minute'=>10,'per_day'=>100])]);
    $global['exempt_user_ids']=[];
    $shared=null;
    if (($raw['shared_enabled']??false)===true) {
        try {
            // Migrate the old exact OpenAI endpoint only; arbitrary custom endpoints are never used.
            $provider=workout_ai_provider($raw['provider']??'openai');
            if (isset($raw['endpoint'])&&($provider!=='openai'||$raw['endpoint']!=='https://api.openai.com/v1/chat/completions')) throw new InvalidArgumentException('Unsupported shared endpoint.');
            $model=workout_ai_model($raw['model']??null);$key=workout_ai_key_value($raw['api_key']??null);
            if (str_starts_with($key,'REPLACE_')) throw new InvalidArgumentException('Placeholder key.');
            // Rotation/provider/model change invalidates all old approvals. Never expose the fingerprint.
            $shared=['provider'=>$provider,'model'=>$model,'key'=>$key,'generation'=>hash_hmac('sha256',"workout-shared-v1\0".$provider."\0".$model,$key)];
        } catch (InvalidArgumentException $e) {$shared=null;}
    }
    return ['limits'=>$limits,'global_limits'=>$global,'shared'=>$shared];
}
function workout_ai_host_config(string $file): array {
    try {
        $raw=is_file($file)?require $file:[];
        if (!is_array($raw)) throw new RuntimeException('Invalid AI configuration.');
        return workout_ai_access_config($raw);
    } catch (Throwable $e) {return ['limits'=>null,'global_limits'=>null,'shared'=>null];}
}
function workout_ai_shared_path(string $root): string {return $root.'/ai-shared-access.json';}
function workout_ai_shared_rows(array $rows): array {
    if (!array_is_list($rows)||count($rows)>1000) throw new RuntimeException('Shared AI approvals unavailable.');
    $seen=[];$ids=[];
    foreach ($rows as $r) {
        if (!is_array($r)||!is_string($r['account']??null)||!preg_match('/^[a-f0-9]{64}$/D',$r['account'])||isset($seen[$r['account']])||
            !is_string($r['id']??null)||!preg_match('/^[a-f0-9]{24}$/D',$r['id'])||isset($ids[$r['id']])||
            !is_string($r['generation']??null)||!preg_match('/^[a-f0-9]{64}$/D',$r['generation'])||
            !is_string($r['label']??null)||strlen($r['label'])>100||
            !in_array($r['status']??null,['pending','approved','revoked'],true)||!is_int($r['revision']??null)||$r['revision']<1||
            !is_int($r['requested_at']??null)||$r['requested_at']<0||!is_array($r['events']??null)||!array_is_list($r['events'])||count($r['events'])>100)
            throw new RuntimeException('Shared AI approvals unavailable.');
        workout_ai_provider($r['provider']??null);workout_ai_model($r['model']??null);
        foreach ($r['events'] as $event) if (!is_array($event)||!in_array($event['action']??null,['requested','approved','revoked','withdrawn'],true)||!is_int($event['at']??null)||$event['at']<0||!is_string($event['actor']??null)||!preg_match('/^[a-f0-9]{64}$/D',$event['actor'])) throw new RuntimeException('Shared AI approval audit unavailable.');
        $seen[$r['account']]=true;$ids[$r['id']]=true;
    }
    return $rows;
}
function workout_ai_shared_read(string $root): array {return workout_ai_shared_rows(JsonStore::read(workout_ai_shared_path($root))['records']);}
function workout_ai_shared_grant(array $rows,array $user,?array $shared): ?array {
    $account=hash('sha256',workout_ai_identity($user));
    foreach ($rows as $r) if ($r['account']===$account) return $r;
    return null;
}
function workout_ai_shared_matches(?array $grant,?array $shared): bool {
    return $grant!==null&&$shared!==null&&$grant['provider']===$shared['provider']&&$grant['model']===$shared['model']&&hash_equals($grant['generation'],$shared['generation']);
}
function workout_ai_shared_approved(array $rows,array $user,?array $shared): bool {
    $grant=workout_ai_shared_grant($rows,$user,$shared);
    return workout_ai_shared_matches($grant,$shared)&&$grant['status']==='approved';
}
function workout_ai_shared_view(?array $grant,?array $shared,bool $admin=false): ?array {
    if ($grant===null) return null;
    $active=workout_ai_shared_matches($grant,$shared);
    $r=['id'=>$grant['id'],'provider'=>$grant['provider'],'model'=>$grant['model'],'status'=>$grant['status'],'revision'=>$grant['revision'],'requested_at'=>$grant['requested_at'],'current'=>$active];
    if ($admin) {$r['label']=$grant['label'];$r['events']=array_map(static fn(array $e):array=>['action'=>$e['action'],'at'=>$e['at']],$grant['events']);}
    return $r;
}
function workout_ai_shared_event(array $record,string $action,string $actor,int $now): array {
    $record['events']=array_slice([...$record['events'],['action'=>$action,'actor'=>$actor,'at'=>$now]],-100);
    return $record;
}
function workout_ai_shared_change(string $root,array $user,?array $shared,array $input,?int $now=null): array {
    $uid=workout_ai_identity($user);$account=hash('sha256',$uid);$now??=time();$action=$input['action']??null;
    if (!in_array($action,['request','withdraw','approve','revoke'],true)) throw new InvalidArgumentException('Unknown shared AI action.');
    $admin=in_array($action,['approve','revoke'],true);
    if ($admin&&!workout_ai_admin($user)) throw new WorkoutAiDenied('Only a central super admin can decide shared AI requests.');
    $rows=JsonStore::update(workout_ai_shared_path($root),static function(array $old) use ($account,$user,$shared,$input,$now,$action,$admin):array {
        $rows=workout_ai_shared_rows($old);$index=null;
        foreach ($rows as $i=>$r) if ($admin?($r['id']===($input['id']??null)):$r['account']===$account) {$index=$i;break;}
        $record=$index!==null?$rows[$index]:null;
        if (($input['revision']??null)!==($record['revision']??0)) throw new WorkoutEditConflict('Shared AI request changed. Reload and review it.');
        if ($action==='request') {
            if ($shared===null) throw new WorkoutAiDenied('The administrator has not enabled a shared AI provider.');
            if (($input['provider']??null)!==$shared['provider']||($input['model']??null)!==$shared['model']) throw new WorkoutEditConflict('The shared model changed. Reload and review it before requesting access.');
            if (workout_ai_shared_matches($record,$shared)&&in_array($record['status'],['pending','approved'],true)) return $rows;
            if ($index===null&&count($rows)>=1000) throw new RuntimeException('Shared AI request capacity reached.');
            $label=$user['username']??'Account '.substr($account,0,12);
            if (!is_string($label)||strlen($label)>100||preg_match('//u',$label)!==1||preg_match('/[\x00-\x1f\x7f]/',$label)) $label='Account '.substr($account,0,12);
            $r=['account'=>$account,'id'=>bin2hex(random_bytes(12)),'label'=>$label,'provider'=>$shared['provider'],'model'=>$shared['model'],'generation'=>$shared['generation'],
                'status'=>'pending','revision'=>($record['revision']??0)+1,'requested_at'=>$now,'events'=>$record['events']??[]];
            $r=workout_ai_shared_event($r,'requested',$account,$now);
            if ($index===null) $rows[]=$r;else $rows[$index]=$r;
            return $rows;
        }
        if ($record===null) throw new InvalidArgumentException('Shared AI request not found.');
        if ($action==='approve') {
            if ($record['status']!=='pending'||!workout_ai_shared_matches($record,$shared)) throw new WorkoutEditConflict('Only a pending request for the current shared provider can be approved.');
            $record['status']='approved';$event='approved';
        } else {
            if ($record['status']==='revoked') return $rows;
            $record['status']='revoked';$event=$action==='withdraw'?'withdrawn':'revoked';
        }
        ++$record['revision'];$rows[$index]=workout_ai_shared_event($record,$event,$account,$now);return $rows;
    });
    return $rows;
}
function workout_ai_public_state(string $root,array $user,array $config,?string $master,bool $https): array {
    $uid=workout_ai_identity($user);$state=workout_ai_vault_read(workout_ai_vault_path($root,$uid));
    $rows=workout_ai_shared_read($root);$shared=$config['shared'];
    $view=workout_ai_vault_public($state,$https&&$master!==null);
    $view['https']=$https;$view['configured_shared']=$shared?['provider'=>$shared['provider'],'model'=>$shared['model']]:null;
    $view['shared_grant']=workout_ai_shared_view(workout_ai_shared_grant($rows,$user,$shared),$shared);
    $view['admin']=workout_ai_admin($user);
    $view['approval_requests']=$view['admin']?array_map(static fn(array $r):array=>workout_ai_shared_view($r,$shared,true),$rows):[];
    $view['available']=false;
    try {workout_ai_resolve($root,$user,$config,$master,$https,$state['revision'],$state['selection']);$view['available']=true;}
    catch (Throwable $e) {}
    return $view;
}
function workout_ai_resolve(string $root,array $user,array $config,?string $master,bool $https,mixed $revision,mixed $expected): array {
    $uid=workout_ai_identity($user);
    if (!$https||$config['limits']===null) throw new WorkoutAiDenied('Paid AI requires HTTPS and valid server configuration.');
    $state=workout_ai_vault_read(workout_ai_vault_path($root,$uid));$selection=$state['selection'];
    if ($selection===null) throw new WorkoutAiDenied('AI is disabled. Select a provider and model in AI settings.');
    if ($revision!==$state['revision']||!is_array($expected)||count($expected)!==3||($expected['mode']??null)!==$selection['mode']||($expected['provider']??null)!==$selection['provider']||($expected['model']??null)!==$selection['model'])
        throw new WorkoutEditConflict('AI selection changed. Reload and confirm before sending anything.');
    if ($selection['mode']==='personal') {
        $key=workout_ai_vault_personal($state,$selection['provider'],$uid,$master);
        if ($key===null) throw new WorkoutAiDenied('Personal credential unavailable. AI remains off for this request.');
    } else {
        $shared=$config['shared'];
        if ($shared===null||$shared['provider']!==$selection['provider']||$shared['model']!==$selection['model']||
            !workout_ai_shared_approved(workout_ai_shared_read($root),$user,$shared)) throw new WorkoutAiDenied('Shared AI approval is absent, revoked or no longer current.');
        $key=$shared['key'];
    }
    return $selection+['key'=>$key,'revision'=>$state['revision']];
}
function workout_ai_discovery_access(string $root,array $user,array $config,?string $master,bool $https,int $revision,string $provider): array {
    $uid=workout_ai_identity($user);
    if (!$https||$config['limits']===null) throw new WorkoutAiDenied('AI requires HTTPS and valid server configuration.');
    $s=workout_ai_vault_read(workout_ai_vault_path($root,$uid));
    if ($s['revision']!==$revision) throw new WorkoutEditConflict('AI settings changed. Reload before listing models.');
    $key=workout_ai_vault_personal($s,$provider,$uid,$master);
    if ($key===null) throw new WorkoutAiDenied('Save a personal provider key before listing models.');
    return ['mode'=>'personal','provider'=>$provider,'model'=>null,'key'=>$key,'revision'=>$revision];
}
function workout_ai_global_reserve(string $root,array $limits,int $now): int {
    $retry=0;
    JsonStore::update($root.'/ai-shared-requests.json',static function(array $old) use ($limits,$now,&$retry):array {
        foreach ($old as $stamp) if (!is_int($stamp)||$stamp<0) throw new RuntimeException('Shared AI quota history unavailable.');
        $rows=array_values(array_filter($old,static fn(int $s):bool=>$s>$now-86400));sort($rows,SORT_NUMERIC);
        foreach ([60=>$limits['per_minute'],86400=>$limits['per_day']] as $window=>$limit) {
            $recent=array_values(array_filter($rows,static fn(int $s):bool=>$s>$now-$window));
            if (count($recent)>=$limit) $retry=max($retry,$recent[count($recent)-$limit]+$window-$now);
        }
        if ($retry===0) $rows[]=$now;return $rows;
    });
    return $retry;
}
function workout_ai_usage_path(string $root,string $uid): string {return $root.'/'.hash('sha256',$uid).'.ai-usage.json';}
function workout_ai_audit(string $root,array $user,array $access,string $kind,string $status,array $usage,int $now): void {
    $uid=workout_ai_identity($user);$record=['at'=>$now,'mode'=>$access['mode'],'provider'=>$access['provider'],'model'=>$access['model'],'kind'=>$kind,'status'=>$status,
        'input_tokens'=>workout_ai_usage_count($usage['input_tokens']??null),'output_tokens'=>workout_ai_usage_count($usage['output_tokens']??null)];
    JsonStore::update(workout_ai_usage_path($root,$uid),static fn(array $old):array=>array_slice([...$old,$record],-250));
    if ($access['mode']==='shared') {
        $record['account']=hash('sha256',$uid);
        JsonStore::update($root.'/ai-shared-usage.json',static fn(array $old):array=>array_slice([...$old,$record],-1000));
    }
}
function workout_ai_usage_read(string $root,array $user): array {
    $uid=workout_ai_identity($user);$rows=JsonStore::read(workout_ai_usage_path($root,$uid))['records'];
    // Reconstruct allow-listed display fields rather than relaying arbitrary persisted metadata.
    $out=[];
    foreach (array_slice($rows,-30) as $r) if (is_array($r)&&isset($r['at'],$r['provider'],$r['kind'],$r['status'])) $out[]=[
        'at'=>$r['at'],'mode'=>$r['mode']??null,'provider'=>$r['provider'],'model'=>$r['model']??null,'kind'=>$r['kind'],'status'=>$r['status'],
        'input_tokens'=>workout_ai_usage_count($r['input_tokens']??null),'output_tokens'=>workout_ai_usage_count($r['output_tokens']??null)];
    return array_reverse($out);
}
function workout_ai_response_has_key(mixed $value,string $key): bool {
    if (is_string($value)) return str_contains($value,$key);
    if (is_array($value)) foreach ($value as $item) if (workout_ai_response_has_key($item,$key)) return true;
    return false;
}
function workout_ai_call(string $root,array $user,array $config,array $access,string $kind,array $request,?callable $transport=null,?int $now=null): array {
    workout_ai_identity($user);$now??=time();
    if (!in_array($kind,['models','test','parse','coach'],true)||$request['provider']!==$access['provider']||$config['limits']===null) throw new WorkoutAiDenied('AI request is not authorized.');
    if ($access['mode']==='shared') {
        // Re-check immediately before reservation. Revocation stops subsequent requests, not in-flight connections.
        $shared=$config['shared'];
        if ($shared===null||$shared['provider']!==$access['provider']||$shared['model']!==$access['model']||!hash_equals($shared['key'],$access['key'])||!workout_ai_shared_approved(workout_ai_shared_read($root),$user,$shared)) throw new WorkoutAiDenied('Shared AI approval was revoked.');
    }
    $retry=workout_ai_reserve($root,$user,$config['limits'],$now);
    if ($retry===0&&$access['mode']==='shared') $retry=workout_ai_global_reserve($root,$config['global_limits'],$now);
    if ($retry>0) throw new WorkoutAiQuota($retry);
    try {
        $raw=($transport??'workout_ai_adapter_http')($request);
        $result=$kind==='models'?workout_ai_adapter_models($access['provider'],$raw):workout_ai_adapter_result($access['provider'],$raw);
        // Never return credentials even if an upstream service echoes one in its response.
        if (workout_ai_response_has_key($result,$access['key'])) throw new RuntimeException('Unexpected credential in response.');
    } catch (Throwable $e) {
        workout_ai_audit($root,$user,$access,$kind,'failed',[],$now);
        // Only controlled transport errors are displayed; never echo arbitrary provider response or exception.
        throw new WorkoutAiProviderFailure('The selected AI provider could not complete this request. Verify your key, model and provider quota.');
    }
    workout_ai_audit($root,$user,$access,$kind,'completed',$result['usage']??[],$now);
    return $result;
}
