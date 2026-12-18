<?php
/* File Name: dashboard.php
Author: Jason Lamb (with help from ChatGPT)
Description: Private dashboard layout, preferences, profile and body-measurement history.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
declare(strict_types=1);

function workout_dashboard_cards(): array {
    return ['planner','recap','stats','attendance','membership','measurements','progress'];
}
function workout_dashboard_default(): array {
    return ['schema'=>1,'revision'=>0,'layout'=>array_map(static fn($id)=>['id'=>$id,'visible'=>true],workout_dashboard_cards()),
        'units'=>'us','profile'=>['birth_date'=>null,'height'=>null],'measurements'=>[]];
}
function workout_dashboard_state(array $rows): array {
    if (!$rows) return workout_dashboard_default();
    if (count($rows)!==1||!is_array($rows[0]??null)) throw new RuntimeException('Invalid dashboard storage.');
    $s=$rows[0];
    if (($s['schema']??null)!==1||!is_int($s['revision']??null)||$s['revision']<1||!is_array($s['layout']??null)||
        !in_array($s['units']??null,['us','metric'],true)||!is_array($s['profile']??null)||
        !is_array($s['measurements']??null)||!array_is_list($s['measurements'])) throw new RuntimeException('Invalid dashboard storage.');
    workout_dashboard_layout($s['layout']);
    return $s;
}
function workout_dashboard_read(string $path): array {
    return workout_dashboard_state(\Jasr\Framework\JsonStore::read($path)['records']);
}
function workout_dashboard_layout(mixed $layout): array {
    $known=workout_dashboard_cards();$seen=[];$result=[];
    if (!is_array($layout)||!array_is_list($layout)||count($layout)!==count($known)) throw new InvalidArgumentException('Include every dashboard card once.');
    foreach ($layout as $card) {
        if (!is_array($card)||!is_string($card['id']??null)||!in_array($card['id'],$known,true)||isset($seen[$card['id']])||!is_bool($card['visible']??null))
            throw new InvalidArgumentException('Invalid dashboard card order.');
        $seen[$card['id']]=true;$result[]=['id'=>$card['id'],'visible'=>$card['visible']];
    }
    return $result;
}
function workout_dashboard_number(mixed $value,float $min,float $max): float {
    if ((!is_int($value)&&!is_float($value))||!is_finite((float)$value)||$value<$min||$value>$max) throw new InvalidArgumentException('Check the measurement value.');
    return (float)$value;
}
function workout_dashboard_measure(mixed $raw,string $kind): ?array {
    if ($raw===null) return null;
    if (!is_array($raw)||!is_string($raw['unit']??null)) throw new InvalidArgumentException('Choose the measurement unit.');
    $bounds=$kind==='height'?['in'=>[12,120],'cm'=>[30,305]]:['lb'=>[1,1500],'kg'=>[0.45,681]];
    $unit=$raw['unit'];if (!isset($bounds[$unit])) throw new InvalidArgumentException('Choose a supported measurement unit.');
    return ['value'=>workout_dashboard_number($raw['value']??null,...$bounds[$unit]),'unit'=>$unit];
}
function workout_dashboard_profile(array $profile,string $today): array {
    $dob=$profile['birth_date']??null;
    if ($dob!==null) {
        $dob=workout_planner_day($dob);
        if ($dob<'1900-01-01'||$dob>$today) throw new InvalidArgumentException('Choose a valid past birth date.');
    }
    return ['birth_date'=>$dob,'height'=>workout_dashboard_measure($profile['height']??null,'height')];
}
function workout_dashboard_values(array $input,string $today): array {
    $date=workout_planner_day($input['date']??null);
    if ($date>$today||$date<'1900-01-01') throw new InvalidArgumentException('Choose today or a past measurement date.');
    $values=['date'=>$date,'weight'=>workout_dashboard_measure($input['weight']??null,'weight')];
    foreach (['body_fat_percent','muscle_percent','water_percent'] as $key) $values[$key]=($input[$key]??null)===null?null:workout_dashboard_number($input[$key],0,100);
    if ($values['weight']===null&&$values['body_fat_percent']===null&&$values['muscle_percent']===null&&$values['water_percent']===null)
        throw new InvalidArgumentException('Enter at least one measurement.');
    return $values;
}
function workout_dashboard_transition(array $s,array $i,string $today): array {
    if (($i['revision']??null)!==$s['revision']) throw new WorkoutEditConflict('Dashboard changed elsewhere. Refresh before saving.');
    $action=$i['transition']??null;
    if ($action==='layout') {
        $s['layout']=workout_dashboard_layout($i['layout']??null);
        if (!in_array($i['units']??null,['us','metric'],true)) throw new InvalidArgumentException('Choose display units.');
        $s['units']=$i['units'];
    } elseif ($action==='profile') {
        if (!is_array($i['profile']??null)) throw new InvalidArgumentException('Invalid profile.');
        $s['profile']=workout_dashboard_profile($i['profile'],$today);
    } elseif ($action==='add_measurement') {
        if (!is_array($i['measurement']??null)) throw new InvalidArgumentException('Invalid measurement.');
        $values=workout_dashboard_values($i['measurement'],$today);
        $s['measurements'][]=['id'=>bin2hex(random_bytes(12)),'created_at'=>gmdate('c'),'deleted_at'=>null,'history'=>[]]+$values;
    } elseif (in_array($action,['edit_measurement','delete_measurement','restore_measurement'],true)) {
        $found=false;
        foreach ($s['measurements'] as &$m) if (($m['id']??null)===($i['id']??null)) {
            $previous=$m;unset($previous['history']);
            if ($action==='edit_measurement') {
                if ($m['deleted_at']!==null) throw new InvalidArgumentException('Restore the measurement before editing.');
                if (!is_array($i['measurement']??null)) throw new InvalidArgumentException('Invalid measurement.');
                $m=array_replace($m,workout_dashboard_values($i['measurement'],$today));
            } elseif ($action==='delete_measurement') {
                if ($m['deleted_at']!==null) throw new InvalidArgumentException('Measurement already deleted.');
                $m['deleted_at']=gmdate('c');
            } else {
                if ($m['deleted_at']===null) throw new InvalidArgumentException('Measurement is not deleted.');
                $m['deleted_at']=null;
            }
            $m['history'][]=['action'=>$action,'at'=>gmdate('c'),'previous'=>$previous];$found=true;break;
        }
        unset($m);if (!$found) throw new InvalidArgumentException('Measurement not found.');
    } else throw new InvalidArgumentException('Unknown dashboard action.');
    $s['revision']++;
    return $s;
}
