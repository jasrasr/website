<?php
/* File Name: portability.php
Author: Jason Lamb (with help from ChatGPT)
Description: Private read-only exercise CSV export, preserving structured measurements.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
declare(strict_types=1);

// Neutralize spreadsheet formulas in user-controlled text (including leading
// whitespace/control characters). Keep numeric fields numeric and blanks blank.
function workout_csv_text(mixed $value): string {
    if (!is_scalar($value)) return '';
    $text=(string)$value;
    if (preg_match('/^[\s\x00-\x20]*[=+\-@]/u',$text)||preg_match('/^[\t\r\n]/',$text)) return "'".$text;
    return $text;
}
function workout_csv_write($fp,array $records): void {
    $cols=['id','date','performed_at','visit_id','session_id','home_workout','exercise','tag','notes',
        'distance_miles','duration_minutes','duration_seconds','speed_mph','incline_percent','reps','sets','weight_lb',
        'calories_kcal','heart_rate_bpm','sets_detail_json','custom_metrics_json','source_units_json','deleted_at'];
    if (fputcsv($fp,$cols,',','"','')===false) throw new RuntimeException('CSV write failed.');
    foreach ($records as $r) {
        if (!is_array($r)) continue;
        $data=[];
        foreach ($cols as $key) {
            if (in_array($key,['sets_detail_json','custom_metrics_json','source_units_json'],true)) {
                $value=$r[substr($key,0,-5)]??null;
                $data[]=$value===null?'':workout_csv_text(json_encode($value,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES));
            } elseif ($key==='home_workout') $data[]=isset($r[$key])?($r[$key]?'home':'gym'):'';
            elseif (in_array($key,['distance_miles','duration_minutes','duration_seconds','speed_mph','incline_percent','reps','sets','weight_lb','calories_kcal','heart_rate_bpm'],true))
                $data[]=is_numeric($r[$key]??null)&&is_finite((float)$r[$key])?$r[$key]:'';
            else $data[]=workout_csv_text($r[$key]??null);
        }
        if (fputcsv($fp,$data,',','"','')===false) throw new RuntimeException('CSV write failed.');
    }
}
