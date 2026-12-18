<?php
/* File Name: live-sets.php
Author: Jason Lamb (with help from ChatGPT)
Description: Immediate, idempotent strength set logging within an authenticated visit.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);

/** Called inside the existing visit guard and JsonStore update lock. */
function workout_log_live_set(array $records, array $visits, array $input, int $now): array {
    $visitId=$input['visit_id']??null;
    $operation=$input['operation_id']??null;
    $exercise=$input['exercise']??null;
    $time=$input['time_local']??null;
    $offset=$input['utc_offset']??null;
    if (!is_string($visitId)||!preg_match('/^[a-f0-9]{24}$/D',$visitId)
        ||!is_string($operation)||!preg_match('/^[a-f0-9]{32}$/D',$operation)
        ||!is_string($exercise)||!is_string($time)||!is_string($offset)
        ||!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D',$time)
        ||!preg_match('/^[+-](?:0\d|1[0-4]):[0-5]\d$/D',$offset)) {
        throw new InvalidArgumentException('Invalid set logging request.');
    }
    $exercise=strtolower(trim($exercise));
    if (!preg_match('/^[a-z0-9][a-z0-9 _-]{1,79}$/D',$exercise)) throw new InvalidArgumentException('Check the exercise name.');
    $set=$input['set']??null;
    if (!is_array($set)||array_is_list($set)) throw new InvalidArgumentException('Enter a completed set.');
    $set=workout_advanced_fields(['sets_detail'=>[$set]])['sets_detail'][0];
    $fingerprint=hash('sha256',json_encode([$visitId,$exercise,$time,$offset,$set],JSON_THROW_ON_ERROR));

    // A replay must succeed even after the visit was finished or the record edited.
    // The original request hash remains separate from editable set measurements.
    foreach ($records as $i=>$row) {
        if (!isset($row['live_set_operations'][$operation])) continue;
        if (!hash_equals($row['live_set_operations'][$operation],$fingerprint)) {
            throw new WorkoutEditConflict('This set request has already been used with different details.');
        }
        return ['records'=>$records,'entry'=>$row,'duplicate'=>true];
    }
    $visit=workout_visit_find($visits,$visitId);
    if ($visit===null||$visit['status']==='finished') throw new WorkoutEditConflict('This visit is no longer open. Reload before logging another set.');
    if (workout_visit_view($visit,$records,$now)['stale']) throw new WorkoutEditConflict('Resume the forgotten visit before logging a set.');

    // Keep ordinary manually saved entries and older records unchanged. Append
    // only to the live strength record for this exercise, date and location.
    $index=null;
    foreach ($records as $i=>$row) {
        if (($row['visit_id']??null)===$visitId && ($row['live_strength']??false)===true
            && ($row['exercise']??null)===$exercise && ($row['date']??null)===$visit['date']
            && ($row['home_workout']??null)===$visit['home_workout']) {
            if ($index!==null) throw new WorkoutEditConflict('Multiple live records match this exercise; use history to review them.');
            $index=$i;
        }
    }
    if ($index===null) {
        $id=bin2hex(random_bytes(12));
        $row=['id'=>$id,'session_id'=>$id,'visit_id'=>$visitId,'date'=>$visit['date'],
            'home_workout'=>$visit['home_workout'],'exercise'=>$exercise,'notes'=>'',
            'performed_at'=>$visit['date'].'T'.$time.':00'.$offset,'created_at'=>gmdate('c',$now),
            'photo'=>null,'tag'=>'','distance_miles'=>null,'duration_minutes'=>null,
            'speed_mph'=>null,'incline_percent'=>null,'reps'=>null,'sets'=>null,'weight_lb'=>null,
            'sets_detail'=>[],'live_strength'=>true,'live_set_operations'=>[]];
    } else {
        $row=$records[$index];
        if (!is_array($row['sets_detail']??null)||!array_is_list($row['sets_detail'])
            ||!is_array($row['live_set_operations']??null)) throw new RuntimeException('Invalid live set history.');
    }
    if (count($row['sets_detail'])>=40||count($row['live_set_operations'])>=1000) {
        throw new InvalidArgumentException('This exercise has reached its live set limit. Save another exercise entry manually.');
    }
    $row['sets_detail'][]=$set;
    $row['live_set_operations'][$operation]=$fingerprint;
    $row['live_set_at']=$now;
    $row['updated_at']=gmdate('c',$now);
    if ($index===null) $records[]=$row; else $records[$index]=$row;
    return ['records'=>$records,'entry'=>$row,'duplicate'=>false];
}
