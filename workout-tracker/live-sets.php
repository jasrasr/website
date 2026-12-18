<?php
/* File Name: live-sets.php
Author: Jason Lamb (with help from ChatGPT)
Description: Immediate, idempotent strength set logging within an authenticated visit.
Revision: 1.1.0 | Created/modified 2026-12-18 */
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
    $rest=$input['rest_seconds']??null;
    if ($rest!==null&&(!is_int($rest)||$rest<15||$rest>600)) throw new InvalidArgumentException('Rest must be 15–600 whole seconds.');
    $digest=[$visitId,$exercise,$time,$offset,$set];
    // Retain the original fingerprint format for existing operation receipts.
    if ($rest!==null) $digest[]=$rest;
    $fingerprint=hash('sha256',json_encode($digest,JSON_THROW_ON_ERROR));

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
    if ($rest!==null) {$row['live_rest_seconds']=$rest;$row['live_rest_at']=$now;}
    $row['updated_at']=gmdate('c',$now);
    if ($index===null) $records[]=$row; else $records[$index]=$row;
    return ['records'=>$records,'entry'=>$row,'duplicate'=>false];
}

/** Correct a single existing set without replacing a concurrently changed list.
 * The operation receipt is retained separately from the editable measurements.
 */
function workout_correct_live_set(array $records,array $visits,array $input,int $now): array {
    $id=$input['entry_id']??null;$visitId=$input['visit_id']??null;$operation=$input['operation_id']??null;
    $revision=$input['expected_revision']??null;$position=$input['set_index']??null;$raw=$input['set']??null;
    if (!is_string($id)||!preg_match('/^[a-f0-9]{24}$/D',$id)||!is_string($visitId)||!preg_match('/^[a-f0-9]{24}$/D',$visitId)
        ||!is_string($operation)||!preg_match('/^[a-f0-9]{32}$/D',$operation)||!is_string($revision)||!preg_match('/^[a-f0-9]{64}$/D',$revision)
        ||!is_int($position)||$position<0||$position>=40||!is_array($raw)||array_is_list($raw))
        throw new InvalidArgumentException('Invalid set correction.');
    $set=workout_advanced_fields(['sets_detail'=>[$raw]])['sets_detail'][0];
    $fingerprint=hash('sha256',json_encode(['correct',$id,$visitId,$revision,$position,$set],JSON_THROW_ON_ERROR));
    foreach($records as $row) {
        if (!isset($row['live_set_operations'][$operation])) continue;
        if (!hash_equals($row['live_set_operations'][$operation],$fingerprint)) throw new WorkoutEditConflict('This set request was already used with different details.');
        return ['records'=>$records,'entry'=>$row,'duplicate'=>true];
    }
    $visit=workout_visit_find($visits,$visitId);
    if ($visit===null||$visit['status']==='finished') throw new WorkoutEditConflict('Visit is no longer open. Use workout history to correct a finished set.');
    foreach($records as $i=>$row) {
        if (($row['id']??null)!==$id) continue;
        if (($row['visit_id']??null)!==$visitId||($row['live_strength']??false)!==true||!isset($row['sets_detail'][$position])||!empty($row['deleted_at']))
            throw new WorkoutEditConflict('This set changed or moved. Reload before correcting it.');
        if (!hash_equals(workout_record_revision($row),$revision)) throw new WorkoutEditConflict('This exercise changed elsewhere. Reload and review before correcting it.');
        if (count($row['live_set_operations']??[])>=1000) throw new InvalidArgumentException('Set correction limit reached. Use workout history.');
        $sets=$row['sets_detail'];$sets[$position]=$set;
        $records=workout_apply_entry_edit($records,$id,$revision,['sets_detail'=>$sets]);
        $records[$i]['live_set_operations'][$operation]=$fingerprint;
        return ['records'=>$records,'entry'=>$records[$i],'duplicate'=>false];
    }
    throw new WorkoutEditConflict('Set not found.');
}
