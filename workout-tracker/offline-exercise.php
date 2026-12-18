<?php
/* File Name: offline-exercise.php
Author: Jason Lamb (with help from ChatGPT)
Description: Idempotent server acceptance of queued timed workouts linked to an existing visit.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
function workout_log_offline_exercise(array $records,array $visits,array $input,int $now): array {
    $visitId=$input['visit_id']??null;$operation=$input['operation_id']??null;$raw=$input['entry']??null;
    if (!is_string($visitId)||!preg_match('/^[a-f0-9]{24}$/D',$visitId)||!is_string($operation)||!preg_match('/^[a-f0-9]{32}$/D',$operation)||
        !is_array($raw)||array_is_list($raw)||array_diff(array_keys($raw),['date','distance_miles','duration_minutes','duration_seconds','speed_mph','incline_percent','calories_kcal','heart_rate_bpm','notes','source_units']))
        throw new InvalidArgumentException('Invalid queued timed workout.');
    $date=workout_membership_date($raw['date']??null);
    if (!is_string($input['time_local']??null)||!is_string($input['utc_offset']??null)) throw new InvalidArgumentException('Missing recording time.');
    $entry=workout_validate_entry_edit($raw+['exercise'=>$input['exercise']??null,'time_local'=>$input['time_local'],'utc_offset'=>$input['utc_offset']]);
    $duration=($entry['duration_minutes']??0)*60+($entry['duration_seconds']??0);
    if ($duration<1||$duration>86400) throw new InvalidArgumentException('Record a timed workout of 1 second to 24 hours.');
    // Namespace the receipt so a set operation can never be mistaken for a timed workout.
    $digest=hash('sha256',json_encode(['offline_exercise',$visitId,$entry],JSON_THROW_ON_ERROR));
    foreach ($records as $r) if (isset($r['live_set_operations'][$operation])) {
        if (!hash_equals($r['live_set_operations'][$operation],$digest)) throw new WorkoutEditConflict('This offline operation ID was already used with different details.');
        return ['records'=>$records,'entry'=>$r,'duplicate'=>true];
    }
    $visit=workout_visit_find($visits,$visitId);
    if ($visit===null||$visit['status']==='finished'||$visit['date']!==$date) throw new WorkoutEditConflict('The original visit is finished or changed. Review pending workout details; no exercise was moved or saved.');
    if (workout_visit_view($visit,$records,$now)['stale']) throw new WorkoutEditConflict('Resume the forgotten visit before retrying the queued workout.');
    $id=bin2hex(random_bytes(12));
    $entry=['id'=>$id,'session_id'=>$id,'visit_id'=>$visitId,'home_workout'=>$visit['home_workout'],'created_at'=>gmdate('c',$now),
        'photo'=>null,'live_set_operations'=>[$operation=>$digest]]+$entry;
    $records[]=$entry;
    return ['records'=>$records,'entry'=>$entry,'duplicate'=>false];
}
