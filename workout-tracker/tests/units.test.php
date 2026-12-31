<?php
/* File Name: units.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Metric parsing, canonical validation and historical edit preservation.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../parse.php';
function unitCheck(bool $ok,string $message):void {if (!$ok) throw new RuntimeException($message);}
function unitReject(callable $f):void {try {$f();} catch (InvalidArgumentException $e) {return;} throw new RuntimeException('Expected invalid unit rejection.');}
$cardio=workout_parse_text('Treadmill 3 km in 25 min at 8 km/h','2026-12-18')[0];
unitCheck(abs($cardio['distance_miles']-3/1.609344)<1e-12,'Exact distance');
unitCheck(abs($cardio['speed_mph']-8/1.609344)<1e-12,'Exact speed');
unitCheck($cardio['source_units']['distance_miles']===['value'=>3.0,'unit'=>'km'],'Original distance');
unitCheck(workout_parse_text('Treadmill at 8 km/h for 20 min','2026-12-18')[0]['distance_miles']===null,'Speed is not distance');
$sets=workout_parse_text('Bench press 60 kg x 8, 65 kg x 5','2026-12-18')[0];
unitCheck(count($sets['sets_detail'])===2,'Metric set count');
$adv=workout_advanced_fields($sets);
unitCheck(abs($adv['sets_detail'][0]['weight_lb']-60/0.45359237)<1e-12,'Set precision');
unitCheck($adv['sets_detail'][0]['source_weight']===['value'=>60.0,'unit'=>'kg'],'Original set');
unitCheck($sets['weight_lb']===null&&!isset($sets['source_units']['weight_lb']),'No false legacy load');
$record=['id'=>str_repeat('a',24),'exercise'=>'cycling','date'=>'2026-12-18','distance_miles'=>3/1.609344,'source_units'=>['distance_miles'=>['value'=>3.0,'unit'=>'km']]];
$result=workout_apply_entry_edit([$record],$record['id'],workout_record_revision($record),['notes'=>'Updated']);
unitCheck($result[0]['source_units']===$record['source_units'],'Note edit retains original');
$changed=workout_apply_entry_edit([$record],$record['id'],workout_record_revision($record),['distance_miles'=>5]);
unitCheck(!isset($changed[0]['source_units']['distance_miles']),'Legacy edit removes stale source amount');
unitCheck($changed[0]['edit_history'][0]['previous']['source_units']===$record['source_units'],'Audit retains original units');
unitReject(fn()=>workout_advanced_fields(['distance_miles'=>1,'source_units'=>['distance_miles'=>['value'=>99,'unit'=>'km']]]));
unitReject(fn()=>workout_advanced_fields(['sets_detail'=>[['reps'=>5,'weight_lb'=>null,'source_weight'=>['value'=>10,'unit'=>'kg']]]]));
echo "Workout metric PHP tests passed.\n";

$row=workout_parse_text('Row machine 1500 meters in 10 minutes at 150 m/min','2026-12-31')[0];
unitCheck($row['exercise']==='rowing','Row alias');
unitCheck(abs($row['distance_miles']-1500/1609.344)<1e-12,'Row distance');
unitCheck(abs($row['speed_mph']-150/(1609.344/60))<1e-12,'Row speed');
unitCheck($row['duration_minutes']==10,'Row duration');
unitCheck(workout_units_fields($row)['source_units']['speed_mph']===['value'=>150.0,'unit'=>'m/min'],'Original row speed');
unitCheck(workout_parse_text('Rowing at 150 meters per minute','2026-12-31')[0]['distance_miles']===null,'Rate is not distance');
