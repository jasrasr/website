<?php
/* File Name: import.php
Author: Jason Lamb (with help from ChatGPT)
Description: Account-scoped JSON restore validation, conflict preview, recovery backup and rollback journal.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
use Jasr\Framework\JsonStore;
const WORKOUT_IMPORT_LIMIT=8388608;
const WORKOUT_IMPORT_KEYS=['workouts','membership','visits','planner','dashboard'];

function workout_import_object(mixed $value,array $keys): array {
    if (!is_array($value)||array_is_list($value)||array_diff(array_keys($value),$keys))
        throw new InvalidArgumentException('Backup has invalid or unsupported fields.');
    return $value;
}
function workout_import_list(mixed $value,int $max=50000): array {
    if (!is_array($value)||!array_is_list($value)||count($value)>$max) throw new InvalidArgumentException('Invalid or oversized backup list.');
    return $value;
}
function workout_import_id(mixed $id,int $length=24): string {
    if (!is_string($id)||strlen($id)!==$length||!ctype_xdigit($id)||strtolower($id)!==$id) throw new InvalidArgumentException('Invalid backup identifier.');
    return $id;
}
function workout_import_text(mixed $v,int $max=2000): string {
    if (!is_string($v)||strlen($v)>$max||preg_match('//u',$v)!==1) throw new InvalidArgumentException('Invalid backup text.');
    return $v;
}
function workout_import_number(mixed $v,float $min=0,float $max=100000): float {
    if ((!is_int($v)&&!is_float($v))||!is_finite((float)$v)||$v<$min||$v>$max) throw new InvalidArgumentException('Invalid backup measurement.');
    return (float)$v;
}
function workout_import_timestamp(mixed $v): void {
    if (!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/D',$v)) throw new InvalidArgumentException('Invalid backup timestamp.');
    workout_planner_day(substr($v,0,10));
    if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/D',substr($v,11,8))) throw new InvalidArgumentException('Invalid backup time.');
}
function workout_import_bool(mixed $v): void {
    if (!is_bool($v)) throw new InvalidArgumentException('Invalid backup boolean.');
}
function workout_import_entry(array $r,bool $history=false): void {
    $keys=['id','session_id','visit_id','home_workout','date','performed_at','exercise','notes','created_at','updated_at','photo','photos','tag',
        'distance_miles','duration_minutes','duration_seconds','speed_mph','incline_percent','reps','sets','weight_lb','calories_kcal','heart_rate_bpm','custom_metrics','sets_detail','source_units',
        'live_strength','live_set_operations','live_set_at','live_rest_seconds','live_rest_at','deleted_at','edit_history'];
    workout_import_object($r,$keys);
    $id=workout_import_id($r['id']??null);workout_planner_day($r['date']??null);
    if (!is_string($r['exercise']??null)||!preg_match('/^[a-z0-9][a-z0-9 _-]{1,79}$/D',$r['exercise'])) throw new InvalidArgumentException('Invalid exercise name in backup.');
    workout_import_text($r['notes']??'');
    foreach (['session_id','visit_id'] as $k) if (isset($r[$k])) workout_import_id($r[$k]);
    foreach (['home_workout','live_strength'] as $k) if (isset($r[$k])) workout_import_bool($r[$k]);
    foreach (['performed_at','created_at','updated_at','deleted_at'] as $k) if (isset($r[$k])) workout_import_timestamp($r[$k]);
    foreach (['distance_miles','duration_minutes','speed_mph','reps','sets','weight_lb'] as $k) if (isset($r[$k])) workout_import_number($r[$k]);
    workout_optional_fields($r);workout_advanced_fields($r);
    if (isset($r['source_units'])) foreach ($r['source_units'] as $source) workout_import_object($source,['value','unit']);
    foreach ($r['sets_detail']??[] as $set) {
        workout_import_object($set,['reps','weight_lb','note','source_weight']);
        if (isset($set['source_weight'])) workout_import_object($set['source_weight'],['value','unit']);
    }
    foreach ($r['custom_metrics']??[] as $metric) workout_import_object($metric,['name','unit','value']);
    if (isset($r['photos'])) workout_import_list($r['photos'],12);
    foreach (workout_photo_names($r) as $name) if (!workout_photo_name_is_safe($name)) throw new InvalidArgumentException('Unsafe photo reference in backup.');
    if (count(workout_photo_names($r))>12) throw new InvalidArgumentException('Too many photo references.');
    if (isset($r['live_set_operations'])) {
        if (!is_array($r['live_set_operations'])||count($r['live_set_operations'])>1000) throw new InvalidArgumentException('Invalid live-set receipts.');
        foreach ($r['live_set_operations'] as $op=>$hash) {workout_import_id($op,32);workout_import_id($hash,64);}
    }
    foreach (['live_set_at','live_rest_at'] as $k) if (isset($r[$k])) workout_planner_int($r[$k],0,PHP_INT_MAX);
    if (isset($r['live_rest_seconds'])) workout_planner_int($r['live_rest_seconds'],15,600);
    if ($history&&array_key_exists('edit_history',$r)) throw new InvalidArgumentException('Nested edit history is unsupported.');
    foreach (workout_import_list($r['edit_history']??[],10000) as $event) {
        workout_import_object($event,['edited_at','action','previous']);workout_import_timestamp($event['edited_at']??null);
        if (isset($event['action'])&&!in_array($event['action'],['delete_entry','restore_entry','visit_reassign','visit_reassign_restore'],true)) throw new InvalidArgumentException('Invalid exercise audit action.');
        $previous=$event['previous']??null;
        if (!is_array($previous)||($previous['id']??null)!==$id) throw new InvalidArgumentException('Invalid exercise audit snapshot.');
        workout_import_entry($previous,true);
    }
}
function workout_import_visit(array $v,bool $history=false): void {
    workout_import_object($v,['id','revision','date','home_workout','status','started_at','last_activity','running_since','elapsed_seconds','ended_at','history','idle_seconds','manual_creation']);
    $id=workout_import_id($v['id']??null);workout_membership_date($v['date']??null);
    workout_planner_int($v['revision']??null,1,1000000000);workout_import_bool($v['home_workout']??null);
    $status=$v['status']??null;if (!in_array($status,['active','paused','finished'],true)||(!$history&&$status!=='finished')) throw new InvalidArgumentException('Finish open visits before restoring a backup.');
    foreach (['started_at','last_activity','elapsed_seconds'] as $key) workout_planner_int($v[$key]??null,0,PHP_INT_MAX);
    if ($v['last_activity']<$v['started_at']||!array_key_exists('running_since',$v)||!array_key_exists('ended_at',$v)) throw new InvalidArgumentException('Invalid visit timing.');
    foreach (['running_since'=>'active','ended_at'=>'finished'] as $key=>$required) {
        if ($status===$required) workout_planner_int($v[$key],$v['started_at'],PHP_INT_MAX);
        elseif ($v[$key]!==null) throw new InvalidArgumentException('Invalid visit timestamp.');
    }
    if (isset($v['idle_seconds'])) workout_visit_idle_seconds($v['idle_seconds']);
    if (isset($v['manual_creation'])) workout_import_id($v['manual_creation'],64);
    if (!$history&&!is_array($v['history']??null)) throw new InvalidArgumentException('Missing visit history.');
    if ($history&&array_key_exists('history',$v)) throw new InvalidArgumentException('Nested visit history is unsupported.');
    foreach (workout_import_list($v['history']??[],10000) as $event) {
        workout_import_object($event,['changed_at','action','previous']);workout_planner_int($event['changed_at']??null,0,PHP_INT_MAX);
        if (!in_array($event['action']??null,['pause','resume','finish','correct_duration','correct_visit','restore_visit','correct_open'],true)) throw new InvalidArgumentException('Invalid visit audit action.');
        if (!is_array($event['previous']??null)||($event['previous']['id']??null)!==$id) throw new InvalidArgumentException('Invalid visit audit snapshot.');
        workout_import_visit($event['previous'],true);
    }
}
function workout_import_measurement(array $m,string $today,bool $history=false): void {
    workout_import_object($m,['id','created_at','deleted_at','history','date','weight','body_fat_percent','muscle_percent','water_percent']);
    $id=workout_import_id($m['id']??null);workout_import_timestamp($m['created_at']??null);
    if (isset($m['deleted_at'])) workout_import_timestamp($m['deleted_at']);
    workout_dashboard_values($m,$today);
    if (isset($m['weight'])) workout_import_object($m['weight'],['value','unit']);
    if (!array_key_exists('deleted_at',$m)||(!$history&&!is_array($m['history']??null))) throw new InvalidArgumentException('Missing measurement history.');
    if ($history&&array_key_exists('history',$m)) throw new InvalidArgumentException('Nested measurement history is unsupported.');
    foreach (workout_import_list($m['history']??[],10000) as $event) {
        workout_import_object($event,['action','at','previous']);workout_import_timestamp($event['at']??null);
        if (!in_array($event['action']??null,['edit_measurement','delete_measurement','restore_measurement'],true)) throw new InvalidArgumentException('Invalid measurement audit action.');
        if (!is_array($event['previous']??null)||($event['previous']['id']??null)!==$id) throw new InvalidArgumentException('Invalid measurement audit snapshot.');
        workout_import_measurement($event['previous'],$today,true);
    }
}
function workout_import_resistance(mixed $v): void {
    if ($v===null) return;
    $v=workout_import_object($v,['value','unit']);workout_import_number($v['value']??null,0,10000);workout_import_text($v['unit']??null,30);
}
function workout_import_target(mixed $target): void {
    $t=workout_import_object($target,['minutes','speed_mph','incline_percent','resistance','sets','reps','weight_lb']);
    if (isset($t['minutes'])) workout_planner_int($t['minutes'],1,120);
    else {workout_planner_int($t['sets']??null,1,100);workout_planner_int($t['reps']??null,1,1000);}
    foreach (['speed_mph','incline_percent','weight_lb'] as $key) if (isset($t[$key])) workout_import_number($t[$key]);
    workout_import_resistance($t['resistance']??null);
}
function workout_import_planner_item(array $i): void {
    workout_import_object($i,['id','original','exercise','status','effort','reason','note','kind','target','preferred','effective','explanation','prior','caution','substituted_for','original_target','actual']);
    workout_import_id($i['id']??null);
    foreach (['original','exercise','substituted_for'] as $key) if ($key!=='substituted_for'||isset($i[$key])) {
        if (!is_string($i[$key]??null)||!isset(workout_coach_catalog()[$i[$key]])) throw new InvalidArgumentException('Invalid planned exercise.');
    }
    if (!in_array($i['status']??null,['pending','done','partial','skipped'],true)||!in_array($i['effort']??null,['','easy','appropriate','hard'],true)
        ||($i['kind']??null)!==workout_coach_catalog()[$i['exercise']]['kind']) throw new InvalidArgumentException('Invalid plan outcome.');
    workout_planner_reason($i['reason']??null);workout_import_text($i['note']??null,500);workout_import_text($i['explanation']??null);
    workout_planner_int($i['preferred']??null,0,3);workout_planner_int($i['effective']??null,0,3);workout_import_bool($i['caution']??null);
    workout_import_target($i['target']??null);if (isset($i['original_target'])) workout_import_target($i['original_target']);
    foreach (workout_import_list($i['prior']??null,6) as $p) {
        workout_import_object($p,['id','date','timestamp','effort','reason','status','seconds','speed_mph','incline_percent','distance_miles','resistance','sets','reps','weight_lb','uniform']);
        workout_import_text($p['id']??null,80);workout_planner_day($p['date']??null);workout_import_text($p['timestamp']??null,80);
        if (!in_array($p['effort']??null,['','easy','appropriate','hard'],true)||!in_array($p['status']??null,['pending','done','partial','skipped','unknown'],true)) throw new InvalidArgumentException('Invalid prior exercise outcome.');
        workout_planner_reason($p['reason']??null);
        foreach (['seconds','speed_mph','incline_percent','distance_miles','sets','reps','weight_lb'] as $key) if (isset($p[$key])) workout_import_number($p[$key],0,100000000);
        if (isset($p['uniform'])) workout_import_bool($p['uniform']);workout_import_resistance($p['resistance']??null);
    }
    $a=workout_import_object($i['actual']??null,['entry_ids','sets','seconds']);
    foreach (workout_import_list($a['entry_ids']??null) as $id) workout_import_id($id);
    workout_planner_int($a['sets']??null,0,PHP_INT_MAX);workout_import_number($a['seconds']??null,0,1000000000);
}
function workout_import_planner(array $s): void {
    workout_import_object($s,['schema','revision','settings','queue','active','history']);
    workout_planner_state([$s]);workout_planner_int($s['revision'],1,1000000000);
    if ($s['active']!==null) throw new InvalidArgumentException('Finish the active workout plan before restoring.');
    workout_import_object($s['settings'],array_keys(workout_planner_default()['settings']));
    $seen=[];
    foreach ($s['queue'] as $q) {
        workout_import_object($q,['id','template','not_before','carry']);$seen[$q['id']]=true;
    }
    foreach (workout_import_list($s['history']) as $h) {
        workout_import_object($h,['id','template','date','status','reason','note','items','visit_id','duration','intensity','home','omitted','estimated_minutes','completed_at']);
        $id=workout_import_id($h['id']??null);if (isset($seen[$id])) throw new InvalidArgumentException('Duplicate plan ID in backup.');$seen[$id]=true;
        if (!is_string($h['template']??null)||!isset(workout_planner_templates()[$h['template']])||!in_array($h['status']??null,['skipped','partial','completed'],true)) throw new InvalidArgumentException('Invalid completed plan.');
        workout_planner_day($h['date']??null);workout_planner_reason($h['reason']??null);workout_import_text($h['note']??null,500);
        $items=workout_import_list($h['items']??null,12);
        if ($h['status']==='skipped') {if ($items) throw new InvalidArgumentException('Invalid skipped plan.');continue;}
        workout_import_id($h['visit_id']??null);workout_import_timestamp($h['completed_at']??null);
        workout_planner_int($h['duration']??null,15,120);workout_planner_int($h['estimated_minutes']??null,0,10000);workout_import_bool($h['home']??null);
        if (isset($h['intensity'])) workout_planner_int($h['intensity'],0,3);
        $itemIds=[];foreach ($items as $i) {workout_import_planner_item($i);if (isset($itemIds[$i['id']])) throw new InvalidArgumentException('Duplicate plan item.');$itemIds[$i['id']]=true;}
        foreach (workout_import_list($h['omitted']??null,12) as $o) {workout_import_object($o,['exercise','reason']);workout_import_text($o['exercise']??null,80);workout_import_text($o['reason']??null,200);}
    }
}
function workout_import_validate(string $component,array $rows,string $today): void {
    workout_import_list($rows);
    if (in_array($component,['workouts','visits'],true)) {
        $seen=[];$ops=[];
        foreach ($rows as $r) {
            if (!is_array($r)) throw new InvalidArgumentException('Invalid record.');
            if ($component==='workouts') workout_import_entry($r);else workout_import_visit($r);
            if (isset($seen[$r['id']])) throw new InvalidArgumentException('Duplicate record ID in backup.');$seen[$r['id']]=true;
            foreach ($r['live_set_operations']??[] as $op=>$hash) {if (isset($ops[$op])) throw new InvalidArgumentException('Duplicate live-set receipt.');$ops[$op]=true;}
        }
    } else {
        if (count($rows)>1) throw new InvalidArgumentException('Invalid settings backup.');
        if (!$rows) return;
        $r=$rows[0];if (!is_array($r)) throw new InvalidArgumentException('Invalid settings record.');
        if ($component==='membership') {
            workout_import_object($r,array_keys(workout_validate_membership($r)));
            foreach ($r['corrections']??[] as $c) workout_import_object($c,['month','date','cents','confirmed']);
        } elseif ($component==='planner') workout_import_planner($r);
        elseif ($component==='dashboard') {
            workout_import_object($r,['schema','revision','layout','units','profile','measurements']);
            workout_dashboard_state([$r]);workout_planner_int($r['revision'],1,1000000000);
            foreach ($r['layout'] as $c) workout_import_object($c,['id','visible']);
            workout_import_object($r['profile'],['birth_date','height']);workout_dashboard_profile($r['profile'],$today);
            if (isset($r['profile']['height'])) workout_import_object($r['profile']['height'],['value','unit']);
            $seen=[];foreach (workout_import_list($r['measurements']) as $m) {
                workout_import_measurement($m,$today);if (isset($seen[$m['id']])) throw new InvalidArgumentException('Duplicate body measurement.');$seen[$m['id']]=true;
            }
        } else throw new InvalidArgumentException('Unknown backup component.');
    }
}
function workout_import_decode(string $raw,string $today): array {
    if (strlen($raw)>WORKOUT_IMPORT_LIMIT||$raw==='') throw new InvalidArgumentException('Choose a JSON backup up to 8 MiB.');
    try {$doc=json_decode($raw,true,64,JSON_THROW_ON_ERROR);}
    catch (JsonException $e) {throw new InvalidArgumentException('Invalid JSON backup.');}
    if (!is_array($doc)) throw new InvalidArgumentException('Invalid JSON backup.');
    if (($doc['format']??null)==='workout-tracker-json'&&($doc['version']??null)===1) {
        workout_import_object($doc,['format','version','components']);
        $components=workout_import_object($doc['components']??null,WORKOUT_IMPORT_KEYS);
    } elseif (($doc['schemaVersion']??null)===1) $components=['workouts'=>$doc];
    else throw new InvalidArgumentException('Unsupported workout backup format or version.');
    $result=[];
    foreach ($components as $key=>$envelope) {
        workout_import_object($envelope,['schemaVersion','updatedAt','records']);
        if (($envelope['schemaVersion']??null)!==1) throw new InvalidArgumentException('Unsupported component schema.');
        $rows=workout_import_list($envelope['records']??null);
        try {workout_import_validate($key,$rows,$today);}
        catch (RuntimeException|TypeError $e) {throw new InvalidArgumentException('Invalid '.$key.' backup schema.');}
        $result[$key]=$rows;
    }
    return $result;
}
function workout_import_export(array $snapshot): array {
    return ['format'=>'workout-tracker-json','version'=>1,'components'=>array_map(static fn($rows)=>['schemaVersion'=>1,'records'=>$rows],$snapshot)];
}
function workout_import_snapshot(array $paths): array {
    return array_map(static fn($path)=>JsonStore::read($path)['records'],$paths);
}
function workout_import_hash(mixed $v): string {
    // JSON objects can be reordered without changing meaning. List order matters.
    $sort=static function($value) use (&$sort) {if (!is_array($value)) return $value;if (!array_is_list($value)) ksort($value,SORT_STRING);foreach ($value as &$child) $child=$sort($child);unset($child);return $value;};
    return hash('sha256',json_encode($sort($v),JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES));
}
function workout_import_equal(string $component,array $a,array $b): bool {
    if (in_array($component,['visits','planner','dashboard'],true)) {unset($a['revision'],$b['revision']);}
    return workout_import_hash($a)===workout_import_hash($b);
}
function workout_import_plan(array $before,array $incoming,string $mode,string $scope): array {
    if (!in_array($mode,['merge','replace'],true)) throw new InvalidArgumentException('Choose merge or replace.');
    if (workout_visit_current($before['visits'])!==null||!empty($before['planner'][0]['active'])) throw new WorkoutEditConflict('Finish your current visit and plan before importing.');
    $after=$before;$summary=[];$conflicts=0;
    foreach ($incoming as $key=>$rows) {
        $singleton=!in_array($key,['workouts','visits'],true);
        $lookup=static function(array $records) use($singleton): array {$out=[];foreach ($records as $r) {$id=$singleton?'settings':$r['id'];if (isset($out[$id])) throw new RuntimeException('Duplicate existing record.');$out[$id]=$r;}return $out;};
        $old=$lookup($before[$key]);$new=$lookup($rows);$merged=$old;$added=0;$duplicate=0;$changed=0;$ids=[];
        foreach ($new as $id=>$r) {
            if (!isset($old[$id])) {$merged[$id]=$r;$added++;}
            elseif (workout_import_equal($key,$old[$id],$r)) {$duplicate++;$new[$id]=$old[$id];}
            else {$changed++;if (count($ids)<20) $ids[]=$id;}
        }
        $removed=$mode==='replace'?count(array_diff_key($old,$new)):0;
        $after[$key]=$mode==='replace'?array_values($new):array_values($merged);
        $summary[$key]=['existing'=>count($old),'incoming'=>count($new),'new'=>$added,'duplicates'=>$duplicate,'conflicts'=>$changed,'removed'=>$removed,'final'=>count($after[$key]),'conflict_ids'=>$ids];
        $conflicts+=$changed;
    }
    $canCommit=$mode==='replace'||$conflicts===0;
    $token=workout_import_hash([$scope,$before,$incoming,$mode]);
    return ['summary'=>$summary,'can_commit'=>$canCommit,'token'=>$token,'after'=>$after];
}
// The account lock serializes all reads, photo access and writes for this app,
// including recovery. The journal is a durable before image, never client data.
function workout_import_lock(string $path) {
    $lock=fopen($path.'.account.lock','c');
    if (!$lock||!flock($lock,LOCK_EX)) throw new RuntimeException('Account lock unavailable.');
    return $lock;
}
function workout_import_recover(string $journal,array $paths): void {
    if (!is_file($journal)) return;
    $rows=JsonStore::read($journal)['records'];$before=$rows[0]['before']??null;
    if (count($rows)!==1||!is_array($before)||array_keys($before)!==array_keys($paths)) throw new RuntimeException('Import recovery unavailable.');
    foreach ($paths as $key=>$path) {if (!is_array($before[$key])||!array_is_list($before[$key])) throw new RuntimeException('Invalid recovery journal.');}
    foreach ($paths as $key=>$path) JsonStore::update($path,static fn($unused)=>$before[$key]);
    if (!unlink($journal)) throw new RuntimeException('Unable to complete import recovery.');
}
function workout_import_apply(array $paths,array $before,array $after,string $journal,string $backupPrefix,?callable $write=null): ?string {
    if (workout_import_hash($before)===workout_import_hash($after)) return null;
    // An imported revision may be older or equal to a stale browser's value.
    // Advance changed numeric revisions without rewriting untouched records.
    foreach (['planner','dashboard'] as $key) if ($after[$key]&&workout_import_hash($before[$key])!==workout_import_hash($after[$key]))
        $after[$key][0]['revision']=max($before[$key][0]['revision']??0,$after[$key][0]['revision'])+1;
    $oldVisits=array_column($before['visits'],null,'id');
    foreach ($after['visits'] as &$v) if (isset($oldVisits[$v['id']])&&!workout_import_equal('visits',$v,$oldVisits[$v['id']]))
        $v['revision']=max($v['revision'],$oldVisits[$v['id']]['revision'])+1;
    unset($v);
    $backup=bin2hex(random_bytes(16));
    JsonStore::update($backupPrefix.$backup.'.json',static fn($unused)=>[['snapshot'=>workout_import_export($before),'created_at'=>gmdate('c')]]);
    JsonStore::update($journal,static fn($unused)=>[['before'=>$before]]);
    $write??=static fn($path,$rows)=>JsonStore::update($path,static fn($unused)=>$rows);
    try {
        foreach ($paths as $key=>$path) if (workout_import_hash($before[$key])!==workout_import_hash($after[$key])) $write($path,$after[$key]);
        if (!unlink($journal)) throw new RuntimeException('Unable to finalize restoration.');
    } catch (Throwable $e) {
        workout_import_recover($journal,$paths);
        throw new RuntimeException('Import failed; previous account records restored.',0,$e);
    }
    return $backup;
}
