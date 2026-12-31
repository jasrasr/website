<?php
/* File Name: units.php
Author: Jason Lamb (with help from ChatGPT)
Description: Validate original measurement units against canonical exercise values.
Revision: 1.1.0 | Created 2026-12-18 | Modified 2026-12-31 */
declare(strict_types=1);

function workout_units_map(): array {
    return ['distance_miles'=>['mi','km',1.609344],
        'speed_mph'=>['mph','km/h',1.609344],
        'weight_lb'=>['lb','kg',0.45359237]];
}
function workout_units_source(string $key,mixed $raw,mixed $canonical,float $max=100000): array {
    $map=workout_units_map()[$key]??null;
    if ($map===null||!is_array($raw)||!isset($raw['value'],$raw['unit'])||
        (!is_int($raw['value'])&&!is_float($raw['value']))||
        !is_finite((float)$raw['value'])||$raw['value']<0||
        !in_array($raw['unit'],array_merge([$map[0],$map[1]],$key==='distance_miles'?['m']:($key==='speed_mph'?['m/min']:[])),true)) throw new InvalidArgumentException('Invalid original measurement units.');
    $expected=(float)$raw['value']/(match($raw['unit']) {'m'=>1609.344,'m/min'=>1609.344/60,default=>$raw['unit']===$map[1]?$map[2]:1});
    if (!is_numeric($canonical)||!is_finite((float)$canonical)||$expected>$max||
        abs($expected-(float)$canonical)>max(1e-8,abs($expected)*1e-10))
        throw new InvalidArgumentException('Original measurement does not match its canonical value.');
    return ['value'=>(float)$raw['value'],'unit'=>$raw['unit']];
}
function workout_units_fields(array $input): array {
    if (!array_key_exists('source_units',$input)) return [];
    $raw=$input['source_units'];
    if (!is_array($raw)||count($raw)>3) throw new InvalidArgumentException('Invalid original measurement list.');
    $sources=[];
    foreach ($raw as $key=>$v) $sources[$key]=workout_units_source((string)$key,$v,$input[$key]??null);
    return ['source_units'=>$sources];
}
