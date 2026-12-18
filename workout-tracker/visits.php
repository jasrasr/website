<?php
/* File Name: visits.php
Author: Jason Lamb (with help from ChatGPT)
Description: Private visit lifecycle, revision checks and exercise attachment.
Revision: 1.1.0 | Created 2026-12-17 | Modified 2026-12-18 */
declare(strict_types=1);

const WORKOUT_VISIT_IDLE_SECONDS = 7200;

function workout_visit_guard(string $path, callable $callback): mixed {
    $lock=fopen($path.'.guard.lock','c');
    if (!$lock) throw new RuntimeException('Visit lock unavailable.');
    try {
        if (!flock($lock,LOCK_EX)) throw new RuntimeException('Visit lock unavailable.');
        return $callback();
    } finally { flock($lock,LOCK_UN); fclose($lock); }
}

function workout_visit_read(string $path): array {
    $records=\Jasr\Framework\JsonStore::read($path)['records'];
    if (!array_is_list($records)) throw new RuntimeException('Invalid visits storage.');
    $ids=[];$unfinished=0;
    foreach ($records as $v) {
        if (!is_array($v)||!is_string($v['id']??null)||!preg_match('/^[a-f0-9]{24}$/D',$v['id'])||isset($ids[$v['id']])
            ||!is_int($v['revision']??null)||$v['revision']<1||!is_bool($v['home_workout']??null)
            ||!in_array($v['status']??null,['active','paused','finished'],true)
            ||!is_int($v['started_at']??null)||!is_int($v['last_activity']??null)||!is_int($v['elapsed_seconds']??null)
            ||$v['elapsed_seconds']<0||$v['last_activity']<$v['started_at']
            ||!array_key_exists('running_since',$v)||!array_key_exists('ended_at',$v)
            ||($v['status']==='active'?!is_int($v['running_since']):$v['running_since']!==null)
            ||($v['status']==='finished'?!is_int($v['ended_at']):$v['ended_at']!==null)
            ||!is_array($v['history']??null)||!is_string($v['date']??null)) throw new RuntimeException('Invalid visit record.');
        if (workout_membership_date($v['date'])!==$v['date']) throw new RuntimeException('Invalid visit date.');
        $ids[$v['id']]=true;
        if ($v['status']!=='finished'&&++$unfinished>1) throw new RuntimeException('Multiple unfinished visits.');
    }
    return $records;
}

function workout_visit_find(array $visits, string $id): ?array {
    foreach ($visits as $v) if ($v['id']===$id) return $v;
    return null;
}

function workout_visit_current(array $visits): ?array {
    foreach ($visits as $v) if ($v['status']!=='finished') return $v;
    return null;
}

// Saved exercises are activity evidence, not extra visits. UTC server timestamps
// prevent phone clocks and background throttling from extending a visit.
function workout_visit_activity(array $v, array $entries, int $now): int {
    $last=$v['last_activity'];
    foreach ($entries as $e) {
        if (($e['visit_id']??null)!==$v['id']) continue;
        $t=is_string($e['created_at']??null)?strtotime($e['created_at']):false;
        if ($t!==false&&$t<=$now) $last=max($last,$t);
        $setTime=$e['live_set_at']??null;
        if (is_int($setTime)&&$setTime<=$now) $last=max($last,$setTime);
    }
    return $last;
}
function workout_visit_view(array $v,array $entries,int $now): array {
    $last=workout_visit_activity($v,$entries,$now);
    $stale=$v['status']==='active'&&$now-$last>=WORKOUT_VISIT_IDLE_SECONDS;
    $elapsed=$v['elapsed_seconds'];
    if ($v['status']==='active') $elapsed+=max(0,($stale?$last:$now)-$v['running_since']);
    return $v+['stale'=>$stale,'display_seconds'=>$elapsed,'activity_at'=>$last,'server_now'=>$now];
}

function workout_visit_transition(array $visits,array $entries,array $input,int $now): array {
    $action=$input['transition']??null;
    $current=workout_visit_current($visits);
    if ($action==='start') {
        if ($current!==null) throw new WorkoutEditConflict('A visit is already open. Reload and continue that visit.');
        $day=workout_membership_date($input['date']??null);
        // A submitted local date may be one calendar day either side of UTC.
        if ($day<gmdate('Y-m-d',$now-86400)||$day>gmdate('Y-m-d',$now+86400)) throw new InvalidArgumentException('Start a live visit on today’s date.');
        $home=$input['home_workout']??null;
        if (!is_bool($home)) throw new InvalidArgumentException('Choose gym or home.');
        $visits[]=['id'=>bin2hex(random_bytes(12)),'revision'=>1,'date'=>$day,'home_workout'=>$home,
            'status'=>'active','started_at'=>$now,'last_activity'=>$now,'running_since'=>$now,
            'elapsed_seconds'=>0,'ended_at'=>null,'history'=>[]];
        return $visits;
    }
    if (!in_array($action,['pause','resume','finish','correct_duration'],true)) throw new InvalidArgumentException('Unknown visit action.');
    $id=$input['id']??null;$revision=$input['revision']??null;
    if (!is_string($id)||!is_int($revision)) throw new InvalidArgumentException('Missing visit revision.');
    foreach ($visits as $i=>$v) {
        if ($v['id']!==$id) continue;
        if ($v['revision']!==$revision) throw new WorkoutEditConflict('This visit changed elsewhere. Reload and try again.');
        $view=workout_visit_view($v,$entries,$now);
        $duration=$input['duration_seconds']??null;
        if ($duration!==null&&(!is_int($duration)||$duration<0||$duration>86400)) throw new InvalidArgumentException('Duration must be between 0 and 1,440 minutes.');
        if ($action==='correct_duration') {
            if ($v['status']!=='finished'||$duration===null) throw new InvalidArgumentException('Finish the visit before correcting its duration.');
            $v['elapsed_seconds']=$duration;
        } else {
            if ($v['status']==='finished') throw new WorkoutEditConflict('This visit is already finished.');
            if ($action==='pause'&&$v['status']!=='active') throw new WorkoutEditConflict('This visit is not running.');
            if ($action==='resume'&&$v['status']!=='paused'&&!$view['stale']) throw new WorkoutEditConflict('This visit is already running.');
            $v['elapsed_seconds']=$view['display_seconds'];
            $v['running_since']=$action==='resume'?$now:null;
            $v['status']=$action==='resume'?'active':($action==='finish'?'finished':'paused');
            $v['last_activity']=$now;
            if ($action==='finish') {
                // A forgotten timer stops at the last confirmed activity by default.
                $v['ended_at']=$view['stale']?$view['activity_at']:$now;
                if ($duration!==null) $v['elapsed_seconds']=$duration;
            }
        }
        $prior=$visits[$i];unset($prior['history']);
        $v['history'][]=['changed_at'=>$now,'action'=>$action,'previous'=>$prior];
        $v['revision']++;
        $visits[$i]=$v;
        return $visits;
    }
    throw new WorkoutEditConflict('Visit not found. Reload your workouts.');
}

function workout_visit_attach(array $visits, string $id, array $saved, array $entries, int $now): array {
    $v=workout_visit_find($visits,$id);
    if ($v===null||$v['status']==='finished') throw new WorkoutEditConflict('The selected visit is no longer open. Reload before saving.');
    if (workout_visit_view($v,$entries,$now)['stale']) throw new WorkoutEditConflict('Confirm or resume the forgotten visit before adding an exercise.');
    foreach ($saved as &$row) {
        if ($row['date']!==$v['date']||$row['home_workout']!==$v['home_workout'])
            throw new InvalidArgumentException('Exercises added to this visit must use its date and location.');
        $row['visit_id']=$id;
    }
    unset($row);
    return $saved;
}
