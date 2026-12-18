<?php
/* File Name: demo-session.php
Author: Jason Lamb (with help from ChatGPT)
Description: Isolated, expiring synthetic demo sessions; never opens shared identity or member storage.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
use Jasr\Framework\JsonStore;

const WORKOUT_DEMO_COOKIE='workout_demo_v1';
const WORKOUT_DEMO_LIFETIME=86400;
const WORKOUT_DEMO_MAX_SESSIONS=48;
const WORKOUT_DEMO_MAX_WRITES=200;
const WORKOUT_DEMO_MAX_BYTES=2097152;

function workout_demo_enabled(): bool {
    // Explicit host opt-in. Do not enable before G validates HTTP-denied storage.
    return getenv('WORKOUT_DEMO_ENABLED')==='1';
}
function workout_demo_components(string $folder,string $uid): array {
    $base=$folder.'/'.hash('sha256',$uid);
    return ['workouts'=>$base.'.json','membership'=>$base.'.membership.json','visits'=>$base.'.visits.json','planner'=>$base.'.planner.json','dashboard'=>$base.'.dashboard.json'];
}
function workout_demo_directory(string $root): void {
    if (is_link($root)||(!is_dir($root)&&!mkdir($root,0700,true)&&!is_dir($root))) throw new RuntimeException('Demo storage unavailable.');
}
function workout_demo_lock(string $path,bool $blocking=true) {
    $handle=fopen($path,'c');
    if (!$handle) throw new RuntimeException('Demo session unavailable.');
    if (!flock($handle,LOCK_EX|($blocking?0:LOCK_NB))) {fclose($handle);return null;}
    return $handle;
}
function workout_demo_unlock($lock): void {flock($lock,LOCK_UN);fclose($lock);}
function workout_demo_meta(string $folder): ?array {
    $path=$folder.'/.demo.json';
    if (!is_file($path)||is_link($path)) return null;
    $s=JsonStore::read($path)['records'][0]??null;
    return is_array($s)&&is_int($s['expires']??null)&&is_int($s['writes']??null)&&is_string($s['csrf']??null)?$s:null;
}
function workout_demo_write_meta(string $folder,array $meta): void {
    JsonStore::update($folder.'/.demo.json',static fn(array $unused):array=>[$meta]);
}
function workout_demo_clean(string $folder,string $uid): void {
    // Only server-created files inside a verified demo directory; no recursive deletion.
    $files=['.demo.json','.demo.json.lock','.session.lock'];
    foreach (workout_demo_components($folder,$uid) as $path) {
        $name=basename($path);
        $files[]=$name;$files[]=$name.'.lock';$files[]=$name.'.visit-guard.lock';$files[]=$name.'.import.lock';
        $files[]=$name.'.guard.lock';$files[]=$name.'.account.lock';
    }
    foreach (scandir($folder)?:[] as $name) {
        if ($name==='.'||$name==='..') continue;
        // JsonStore's interrupted atomic temp files, and exact per-account guard suffixes.
        if (!in_array($name,$files,true)&&!preg_match('/^\.json-[A-Za-z0-9]+$/D',$name)) throw new RuntimeException('Unexpected demo storage file.');
        $file=$folder.'/'.$name;
        if (!is_file($file)||is_link($file)) throw new RuntimeException('Unexpected demo storage entry.');
    }
    foreach (scandir($folder)?:[] as $name) if ($name!=='.'&&$name!=='..') unlink($folder.'/'.$name);
    rmdir($folder);
}
function workout_demo_sweep(string $root,int $now): int {
    $count=0;
    foreach (scandir($root)?:[] as $uid) {
        if (!preg_match('/^[a-f0-9]{64}$/D',$uid)) continue;
        $folder=$root.'/'.$uid;
        if (!is_dir($folder)||is_link($folder)) continue;
        ++$count;
        $lock=workout_demo_lock($folder.'/.session.lock',false);
        if (!$lock) continue;
        try {
            $s=workout_demo_meta($folder);
            if (($s['expires']??0)<=$now) {
                workout_demo_clean($folder,$uid);
                --$count;
            }
        } catch (Throwable $e) {
            // Fail closed; do not remove unexpected or corrupt files.
            error_log('Workout demo cleanup could not remove an isolated expired session.');
        } finally {workout_demo_unlock($lock);}
    }
    return $count;
}
function workout_demo_create(string $root,string $fixture,int $now): array {
    workout_demo_directory($root);
    $global=workout_demo_lock($root.'/.allocation.lock');
    $folder=null;$uid=null;
    try {
        if (workout_demo_sweep($root,$now)>=WORKOUT_DEMO_MAX_SESSIONS) throw new OverflowException('Demo is at capacity. Try again later.');
        // Validate the same portable schema used by real restores, only from the tracked fixture.
        $raw=file_get_contents($fixture);
        if ($raw===false) throw new RuntimeException('Demo seed unavailable.');
        $seed=workout_import_decode($raw,max('2026-12-17',gmdate('Y-m-d',$now)));
        if (array_diff(WORKOUT_IMPORT_KEYS,array_keys($seed))) throw new RuntimeException('Incomplete demo seed.');
        $token=bin2hex(random_bytes(32));$uid=hash('sha256',$token);
        $folder=$root.'/'.$uid;workout_demo_directory($folder);
        $meta=['expires'=>$now+WORKOUT_DEMO_LIFETIME,'writes'=>0,'window'=>intdiv($now,60),'window_count'=>0,'csrf'=>bin2hex(random_bytes(32))];
        foreach (workout_demo_components($folder,$uid) as $key=>$path) JsonStore::update($path,static fn(array $unused):array=>$seed[$key]);
        workout_demo_write_meta($folder,$meta);
        return ['token'=>$token,'uid'=>$uid,'folder'=>$folder,'meta'=>$meta];
    } catch (Throwable $e) {
        if ($folder!==null&&$uid!==null&&is_dir($folder)) {
            try {workout_demo_clean($folder,$uid);} catch (Throwable $ignored) {error_log('Workout demo allocation cleanup failed.');}
        }
        throw $e;
    } finally {workout_demo_unlock($global);}
}
function workout_demo_open(string $root,mixed $token,int $now): ?array {
    if (!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)) return null;
    $uid=hash('sha256',$token);$folder=$root.'/'.$uid;
    if (!is_dir($folder)||is_link($folder)) return null;
    $lock=workout_demo_lock($folder.'/.session.lock');
    if (!$lock) return null;
    try {
        $meta=workout_demo_meta($folder);
        if ($meta===null||$meta['expires']<=$now) {workout_demo_unlock($lock);return null;}
        return ['uid'=>$uid,'folder'=>$folder,'meta'=>$meta,'lock'=>$lock];
    } catch (Throwable $e) {workout_demo_unlock($lock);throw $e;}
}
function workout_demo_authenticate(mixed $username,mixed $password): bool {
    // Deliberately PUBLIC demonstration credential, not a member identity or secret.
    return is_string($username)&&is_string($password)&&hash_equals('Demo',$username)&&hash_equals('demo',$password);
}
function workout_demo_allowed(string $action,array $files): bool {
    if ($files!==[]) return false;
    // Explicit allowlist; all AI, photo writes, imports, archive generation and unknown future actions fail closed.
    return in_array($action,['save','save_batch','parse_local','edit_entry','delete_entry','restore_entry','dashboard_action',
        'planner_action','visit_transition','reassign_visit_entries','restore_visit_assignment','log_live_set','correct_live_set',
        'save_membership','export_json','export_csv'],true);
}
function workout_demo_reserve(array &$session,int $now): bool {
    $meta=$session['meta'];
    if ($meta['writes']>=WORKOUT_DEMO_MAX_WRITES) return false;
    $window=intdiv($now,60);
    if (($meta['window']??null)!==$window) {$meta['window']=$window;$meta['window_count']=0;}
    if (($meta['window_count']??0)>=30) return false;
    $bytes=0;
    foreach (workout_demo_components($session['folder'],$session['uid']) as $path) {
        if (is_file($path)) {$size=filesize($path);if ($size===false) return false;$bytes+=$size;}
    }
    if ($bytes>=WORKOUT_DEMO_MAX_BYTES) return false;
    ++$meta['writes'];++$meta['window_count'];workout_demo_write_meta($session['folder'],$meta);$session['meta']=$meta;
    return true;
}
function workout_demo_revoke(array &$session): void {
    $session['meta']['expires']=0;
    workout_demo_write_meta($session['folder'],$session['meta']);
}
final class WorkoutDemoIdentity {
    public function __construct(private array $session) {}
    public function requireProject(string $project,string $role,bool $api): array {
        if ($project!=='workout-tracker'||!in_array($role,['viewer','member'],true)) throw new RuntimeException('Demo restricted.');
        return ['id'=>$this->session['uid']];
    }
    public function csrf(): string {return $this->session['meta']['csrf'];}
    public function validCsrf(?string $csrf): bool {return $csrf!==null&&hash_equals($this->csrf(),$csrf);}
    public function portal(): string {return 'demo.php';}
}
