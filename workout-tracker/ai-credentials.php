<?php
/* File Name: ai-credentials.php
Author: Jason Lamb (with help from ChatGPT)
Description: Private per-account encrypted provider credential vault and explicit AI selection.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
use Jasr\Framework\JsonStore;

const WORKOUT_AI_PROVIDERS=['openai','anthropic','gemini'];

function workout_ai_provider(mixed $provider): string {
    if (!is_string($provider)||!in_array($provider,WORKOUT_AI_PROVIDERS,true)) throw new InvalidArgumentException('Choose a supported AI provider.');
    return $provider;
}
function workout_ai_model(mixed $model): string {
    // Model identifiers only, not URLs, paths, queries or credentials.
    if (!is_string($model)||!preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/D',$model)) throw new InvalidArgumentException('Choose a valid model identifier.');
    return $model;
}
function workout_ai_master(): ?string {
    if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')) return null;
    $raw=getenv('WORKOUT_AI_MASTER_KEY');
    if (!is_string($raw)||$raw==='') return null;
    $master=base64_decode($raw,true);
    return is_string($master)&&strlen($master)===SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_KEYBYTES?$master:null;
}
function workout_ai_key_value(mixed $raw): string {
    // Printable ASCII without whitespace/controls; cannot inject request headers.
    if (!is_string($raw)) throw new InvalidArgumentException('Enter a valid provider API key.');
    $key=trim($raw);
    if (!preg_match('/^[!-~]{12,512}$/D',$key)) throw new InvalidArgumentException('Enter a valid provider API key.');
    return $key;
}
function workout_ai_vault_aad(string $uid,string $provider): string {
    if ($uid==='') throw new RuntimeException('AI account identity unavailable.');
    return "workout-tracker-ai-v1\0".hash('sha256',$uid)."\0".workout_ai_provider($provider);
}
function workout_ai_seal(string $master,string $uid,string $provider,string $key): string {
    if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_encrypt')||strlen($master)!==32) throw new RuntimeException('Encrypted AI storage unavailable.');
    $key=workout_ai_key_value($key);
    $nonce=random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
    $cipher=sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($key,workout_ai_vault_aad($uid,$provider),$nonce,$master);
    return base64_encode($nonce.$cipher);
}
function workout_ai_unseal(string $master,string $uid,string $provider,string $sealed): string {
    if (!function_exists('sodium_crypto_aead_xchacha20poly1305_ietf_decrypt')||strlen($master)!==32) throw new RuntimeException('Encrypted AI storage unavailable.');
    $raw=base64_decode($sealed,true);$n=SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
    if (!is_string($raw)||strlen($raw)<$n+SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_ABYTES||strlen($raw)>1024) throw new RuntimeException('AI credential unavailable. Replace the saved key.');
    $value=sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(substr($raw,$n),workout_ai_vault_aad($uid,$provider),substr($raw,0,$n),$master);
    if (!is_string($value)) throw new RuntimeException('AI credential unavailable. Replace the saved key.');
    return workout_ai_key_value($value);
}
function workout_ai_vault_path(string $root,string $uid): string {
    if ($uid==='') throw new RuntimeException('AI account identity unavailable.');
    return $root.'/'.hash('sha256',$uid).'.ai-credentials.json';
}
function workout_ai_vault_default(): array {
    return ['schema'=>1,'revision'=>0,'selection'=>null,'providers'=>[]];
}
function workout_ai_vault_state(array $rows): array {
    if (!$rows) return workout_ai_vault_default();
    if (!array_is_list($rows)||count($rows)!==1||!is_array($rows[0])) throw new RuntimeException('AI credential settings unavailable.');
    $s=$rows[0];
    if (array_diff(array_keys($s),['schema','revision','selection','providers'])||($s['schema']??null)!==1||!is_int($s['revision']??null)||$s['revision']<1||!array_key_exists('selection',$s)||!is_array($s['providers']??null)||count($s['providers'])>count(WORKOUT_AI_PROVIDERS))
        throw new RuntimeException('AI credential settings unavailable.');
    foreach ($s['providers'] as $provider=>$p) {
        if (!is_string($provider)||!in_array($provider,WORKOUT_AI_PROVIDERS,true)||!is_array($p)||
            array_diff(array_keys($p),['sealed','last_four','last_validation'])||
            !is_string($p['sealed']??null)||strlen($p['sealed'])>1400||!is_string($p['last_four']??null)||!preg_match('/^[!-~]{4}$/D',$p['last_four'])||!array_key_exists('last_validation',$p))
            throw new RuntimeException('AI credential settings unavailable.');
        if ($p['last_validation']!==null) {
            $v=$p['last_validation'];
            if (!is_array($v)||array_diff(array_keys($v),['status','at','model'])||!in_array($v['status']??null,['listed','tested','failed'],true)||!is_int($v['at']??null)||$v['at']<0)
                throw new RuntimeException('AI credential settings unavailable.');
            if (isset($v['model'])) workout_ai_model($v['model']);
        }
    }
    if ($s['selection']!==null) {
        $sel=$s['selection'];
        if (!is_array($sel)||array_diff(array_keys($sel),['mode','provider','model'])||!in_array($sel['mode']??null,['personal','shared'],true)) throw new RuntimeException('AI credential settings unavailable.');
        $provider=workout_ai_provider($sel['provider']??null);workout_ai_model($sel['model']??null);
        if ($sel['mode']==='personal'&&!isset($s['providers'][$provider])) throw new RuntimeException('AI credential settings unavailable.');
    }
    return $s;
}
function workout_ai_vault_read(string $path): array {
    return workout_ai_vault_state(JsonStore::read($path)['records']);
}
function workout_ai_vault_public(array $state,bool $encryptedStorageAvailable): array {
    $summary=[];
    foreach (WORKOUT_AI_PROVIDERS as $provider) {
        $p=$state['providers'][$provider]??null;
        $summary[$provider]=['configured'=>$p!==null,'last_four'=>$p['last_four']??null,'last_validation'=>$p['last_validation']??null];
    }
    return ['revision'=>$state['revision'],'selection'=>$state['selection'],'providers'=>$summary,'encrypted_storage_available'=>$encryptedStorageAvailable];
}
function workout_ai_vault_transition(array $s,array $input,string $uid,?string $master): array {
    if (($input['revision']??null)!==$s['revision']) throw new WorkoutEditConflict('AI settings changed. Reload before saving.');
    $action=$input['action']??null;
    if ($action==='disable') $s['selection']=null;
    elseif ($action==='save_key') {
        $provider=workout_ai_provider($input['provider']??null);
        if ($master===null) throw new RuntimeException('Encrypted AI storage is unavailable.');
        $key=workout_ai_key_value($input['key']??null);
        $s['providers'][$provider]=['sealed'=>workout_ai_seal($master,$uid,$provider,$key),'last_four'=>substr($key,-4),'last_validation'=>null];
        // Replacing a selected personal key requires explicit model selection again.
        if (($s['selection']['mode']??null)==='personal'&&($s['selection']['provider']??null)===$provider) $s['selection']=null;
    } elseif ($action==='remove_key') {
        $provider=workout_ai_provider($input['provider']??null);unset($s['providers'][$provider]);
        if (($s['selection']['mode']??null)==='personal'&&($s['selection']['provider']??null)===$provider) $s['selection']=null;
    } elseif ($action==='select_personal') {
        $provider=workout_ai_provider($input['provider']??null);$model=workout_ai_model($input['model']??null);
        if ($master===null||!isset($s['providers'][$provider])) throw new InvalidArgumentException('Save a personal provider key first.');
        // Confirm the current master/account/provider can open this key; no network request.
        workout_ai_unseal($master,$uid,$provider,$s['providers'][$provider]['sealed']);
        $s['selection']=['mode'=>'personal','provider'=>$provider,'model'=>$model];
    } elseif ($action==='select_shared') {
        // Approval is independently enforced at every paid route; this is a preference only.
        $s['selection']=['mode'=>'shared','provider'=>workout_ai_provider($input['provider']??null),'model'=>workout_ai_model($input['model']??null)];
    } else throw new InvalidArgumentException('Unknown AI settings action.');
    ++$s['revision'];return $s;
}
function workout_ai_vault_save(string $path,array $input,string $uid,?string $master): array {
    $rows=JsonStore::update($path,static fn(array $old):array=>[workout_ai_vault_transition(workout_ai_vault_state($old),$input,$uid,$master)]);
    return $rows[0];
}
function workout_ai_vault_personal(array $state,string $provider,string $uid,?string $master): ?string {
    if ($master===null||!isset($state['providers'][$provider])) return null;
    return workout_ai_unseal($master,$uid,$provider,$state['providers'][workout_ai_provider($provider)]['sealed']);
}
function workout_ai_vault_validation(string $path,int $expected,string $provider,string $status,int $now,?string $model=null): array {
    $provider=workout_ai_provider($provider);
    if ($model!==null) workout_ai_model($model);
    if (!in_array($status,['listed','tested','failed'],true)||$now<0) throw new InvalidArgumentException('Invalid validation result.');
    $rows=JsonStore::update($path,static function(array $old) use ($expected,$provider,$status,$now,$model):array {
        $s=workout_ai_vault_state($old);
        if ($s['revision']!==$expected||!isset($s['providers'][$provider])) throw new WorkoutEditConflict('AI credential changed during validation. Reload.');
        $s['providers'][$provider]['last_validation']=['status'=>$status,'at'=>$now]+($model!==null?['model'=>$model]:[]);++$s['revision'];return [$s];
    });
    return $rows[0];
}
