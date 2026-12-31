<?php
/* File Name: parse.php
Author: Jason Lamb (with help from ChatGPT)
Description: API-key-free natural-language extraction for workout tracking.
Revision: 1.7.0
Created Date: 2026-10-21
Modified Date: 2026-12-31
Changelog: 1.6.0 - Exact explicit metric conversion and original values. 1.5.0 - Parse precise mm:ss treadmill duration instead of interpreting seconds as minutes. 1.4.0 - Extract explicit BPM/heart-rate/HR values without mistaking pulse for treadmill speed. 1.3.0 - Recognize explicit calories and ordered varying weight-rep pairs. 1.2.0 - Extract optional tracking tags and treadmill incline percentage. 1.1.0 - Extract workout activities, dates, and metrics without external services. */
declare(strict_types=1);

/** Recognize common exercise descriptions conservatively; never invent missing measurements. */
function workout_parse_text(string $note, string $today): array
{
    $note = trim(preg_replace('/\s+/u', ' ', $note) ?? $note);
    if ($note === '' || strlen($note) > 4000) throw new InvalidArgumentException('Describe your workout in up to 4,000 characters.');
    $reference = DateTimeImmutable::createFromFormat('!Y-m-d', $today);
    if (!$reference || $reference->format('Y-m-d') !== $today) throw new InvalidArgumentException('Invalid local date.');
    $date = workout_parse_date($note, $reference);
    $pattern = '~\b(?:stationary\s+bik(?:e|ing)|bench\s+press(?:es)?|jumping\s+jacks?|push[\s-]?ups?|sit[\s-]?ups?|weight\s*(?:lifting|training)|tread\s?mill|elliptical|walk(?:ed|ing|s)?|hik(?:e|ed|ing)|runn?ing|ran|runs?|jogg?(?:ed|ing)?|cycl(?:e|ed|ing)|bik(?:e|ed|ing)|row(?:ed|ing)?(?:[ -]machine)?|rower|sw(?:im|am|imming)|squat(?:s|ted|ting)?|lunge(?:s|d)?|crunch(?:es)?|plank(?:s)?|deadlift(?:s|ed|ing)?|stair(?:s|master)?|yoga)\b~i';
    preg_match_all($pattern, $note, $matches, PREG_OFFSET_CAPTURE);
    $found = $matches[0];
    // "Walked on the treadmill" describes one activity, not separate walking and treadmill records.
    foreach ($found as $i => $match) {
        $next = $found[$i + 1] ?? null;
        if (!$next || !in_array(workout_exercise_name($match[0]), ['walking', 'running'], true) || workout_exercise_name($next[0]) !== 'treadmill') continue;
        $between = substr($note, $match[1] + strlen($match[0]), $next[1] - $match[1] - strlen($match[0]));
        if (!preg_match('~\b(?:and|then|afterwards?)\b|[;,]~i', $between)) unset($found[$i]);
    }
    $found = array_values($found);
    if ($found === []) throw new InvalidArgumentException('I could not identify an exercise. Try “treadmill 1 mile for 20 minutes” or “20 push-ups”.');
    if (count($found) > 20) throw new InvalidArgumentException('Limit each entry to 20 exercises.');
    $entries = [];
    $start = 0;
    foreach ($found as $i => [$alias, $position]) {
        if ($i > 0 && $position < $start) continue;
        $next = $found[$i + 1][1] ?? strlen($note);
        $end = $next;
        if ($i + 1 < count($found)) {
            $between = substr($note, $position + strlen($alias), $next - $position - strlen($alias));
            preg_match_all('~\b(?:and\s+then|then|afterwards?|and)\b|[,;]~i', $between, $separators, PREG_OFFSET_CAPTURE);
            if ($separators[0] !== []) {
                $last = end($separators[0]);
                $end = $position + strlen($alias) + $last[1];
                $startNext = $end + strlen($last[0]);
            } else {
                $startNext = $next;
            }
        }
        $segment = trim(substr($note, $start, max(0, $end - $start)), " \t\n\r,;.-");
        if ($segment !== '') $entries[] = workout_parse_segment($segment, workout_exercise_name($alias), $date);
        $start = $startNext ?? $end;
        unset($startNext);
    }
    if ($entries === []) throw new InvalidArgumentException('Could not extract an exercise.');
    return $entries;
}

function workout_parse_date(string $note, DateTimeImmutable $today): string
{
    if (preg_match('~\b(20\d\d-\d\d-\d\d)\b~', $note, $m)) {
        $d = DateTimeImmutable::createFromFormat('!Y-m-d', $m[1]);
        if (!$d || $d->format('Y-m-d') !== $m[1]) throw new InvalidArgumentException('Invalid workout date.');
        return $d->format('Y-m-d');
    }
    if (preg_match('~\b(\d{1,2})/(\d{1,2})/(20\d{2})\b~', $note, $m)) {
        $d = DateTimeImmutable::createFromFormat('!n/j/Y', "$m[1]/$m[2]/$m[3]");
        if (!$d || $d->format('n/j/Y') !== "$m[1]/$m[2]/$m[3]") throw new InvalidArgumentException('Invalid workout date.');
        return $d->format('Y-m-d');
    }
    if (preg_match('~\b(?:yesterday|last\s+night)\b~i', $note)) return $today->modify('-1 day')->format('Y-m-d');
    if (preg_match('~\b(\d{1,2})\s+days?\s+ago\b~i', $note, $m)) return $today->modify('-'.min((int)$m[1], 60).' days')->format('Y-m-d');
    if (preg_match('~\blast\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b~i', $note, $m)) {
        return $today->modify('last '.strtolower($m[1]))->format('Y-m-d');
    }
    return $today->format('Y-m-d');
}

function workout_exercise_name(string $raw): string
{
    $s = strtolower(preg_replace('/\s+/', ' ', $raw));
    if (preg_match('/tread\s?mill/', $s)) return 'treadmill';
    if (preg_match('/push[\s-]?up/', $s)) return 'push-ups';
    if (preg_match('/sit[\s-]?up/', $s)) return 'sit-ups';
    if (str_contains($s, 'bench')) return 'bench press';
    if (str_contains($s, 'deadlift')) return 'deadlift';
    if (str_contains($s, 'jumping')) return 'jumping jacks';
    if (str_contains($s, 'weight')) return 'weight training';
    if (preg_match('/walk|hik/', $s)) return 'walking';
    if (preg_match('/run|ran|jog/', $s)) return 'running';
    if (preg_match('/bik|cycl/', $s)) return 'cycling';
    if (preg_match('/row/', $s)) return 'rowing';
    if (preg_match('/swim|swam/', $s)) return 'swimming';
    if (preg_match('/squat/', $s)) return 'squats';
    if (preg_match('/lung/', $s)) return 'lunges';
    if (preg_match('/crunch/', $s)) return 'crunches';
    if (preg_match('/plank/', $s)) return 'plank';
    if (preg_match('/stair/', $s)) return 'stairs';
    return $s;
}

function workout_parse_segment(string $segment, string $exercise, string $date): array
{
    $cardio = in_array($exercise, ['treadmill','walking','running','cycling','rowing','swimming','elliptical','stairs'], true);
    $strength = in_array($exercise, ['push-ups','sit-ups','squats','lunges','crunches','plank','bench press','deadlift','jumping jacks','weight training'], true);
    $out = ['exercise' => $exercise, 'date' => $date, 'distance_miles'=>null, 'duration_minutes'=>null, 'duration_seconds'=>null,
        'speed_mph'=>null, 'reps'=>null, 'sets'=>null, 'weight_lb'=>null, 'incline_percent'=>null, 'calories_kcal'=>null, 'heart_rate_bpm'=>null, 'tag'=>'', 'notes'=>$segment];
    if (preg_match('~\b(\d+(?:\.\d+)?)\s*(miles?|mi|kilomet(?:er|re)s?|km)\b(?!\s*/)~i', $segment, $m)) {
        $metric=str_starts_with(strtolower($m[2]),'k');
        $out['distance_miles']=(float)$m[1]/($metric?1.609344:1);
        if ($metric) $out['source_units']['distance_miles']=['value'=>(float)$m[1],'unit'=>'km'];
    }
    if ($exercise==='rowing' && preg_match('~\b(\d+(?:\.\d+)?)\s*(?:m|met(?:er|re)s?)\b(?!\s*(?:/|per\b))~i', $segment, $m)) {
        $out['distance_miles']=(float)$m[1]/1609.344;
        $out['source_units']['distance_miles']=['value'=>(float)$m[1],'unit'=>'m'];
    }
    // Parse "33:18 min:sec" as 33 minutes + 18 seconds. Never let the
    // "18 min" substring become the whole duration. Without a stated unit,
    // only accept colon time with a duration cue or as a standalone cardio
    // value; clock-time "10:15 AM" is not workout duration.
    if (preg_match('~\b(?:(?:for|in|duration|elapsed|time)\s+)?'
        . '(\d{1,4}):(\d{1,2})\s*'
        . '(?:(?:min(?:utes?)?|mm)\s*:\s*(?:sec(?:onds?)?|ss))?\b'
        . '(?!\s*(?:am|pm)\b)~i', $segment, $duration, PREG_OFFSET_CAPTURE)) {
        $matched=$duration[0][0];
        $offset=$duration[0][1];
        $preceding=substr($segment, max(0,$offset-15),min(15,$offset));
        $withCue=preg_match('~^(?:for|in|duration|elapsed|time)\s+~i', $matched)===1
            || preg_match('~(?:for|in|duration|elapsed|time)\s*$~i', $preceding)===1;
        $withUnits=preg_match('~(?:min(?:utes?)?|mm)\s*:\s*(?:sec(?:onds?)?|ss)\s*$~i', $matched)===1;
        $justTime=preg_match('~\b\d{1,4}:\d{1,2}\s*(?:am|pm)\b~i', $matched)===1;
        if (($cardio || $withCue || $withUnits) && !$justTime) {
            $mins=(int)$duration[1][0];
            $secs=(int)$duration[2][0];
            if ($secs>59 || $mins>10000) throw new InvalidArgumentException('Duration seconds must be 00 to 59.');
            $out['duration_minutes']=$mins;
            $out['duration_seconds']=$secs;
        }
    }
    // Units such as "33 minutes 18 seconds", "1 hr 15 minutes", or
    // "60 seconds" are also supported. Keep explicit seconds separate
    // from whole minutes for editing; never round 18/60 prematurely.
    if ($out['duration_minutes']===null
        && preg_match_all('~\b(\d+(?:\.\d+)?)\s*(hours?|hrs?|hr|minutes?|mins?|min|seconds?|secs?|sec)\b~i',
            $segment, $parts, PREG_SET_ORDER)) {
        $totalSeconds=0.0;
        $explicitSeconds=false;
        foreach ($parts as $part) {
            $unit=strtolower($part[2]);
            $totalSeconds+=(float)$part[1] * (str_starts_with($unit,'h')?3600:(str_starts_with($unit,'s')?1:60));
            if (str_starts_with($unit,'s'))$explicitSeconds=true;
        }
        if ($explicitSeconds && floor($totalSeconds)===$totalSeconds && $totalSeconds<=600000) {
            $out['duration_minutes']=floor($totalSeconds/60);
            $out['duration_seconds']=(int)fmod($totalSeconds,60);
        } else {
            $out['duration_minutes']=round($totalSeconds/60, 3);
        }
    }
    if ($exercise==='rowing' && preg_match('~\b(\d+(?:\.\d+)?)\s*(?:m|met(?:er|re)s?)\s*(?:/|per\s+)\s*min(?:ute)?s?\b~i', $segment, $m)) {
        $out['speed_mph']=(float)$m[1]/(1609.344/60);
        $out['source_units']['speed_mph']=['value'=>(float)$m[1],'unit'=>'m/min'];
    } elseif (preg_match('~\b(\d+(?:\.\d+)?)\s*(mph|km/h|kph)\b~i', $segment, $m)) {
        $metric=strtolower($m[2])!=='mph';
        $out['speed_mph']=(float)$m[1]/($metric?1.609344:1);
        if ($metric) $out['source_units']['speed_mph']=['value'=>(float)$m[1],'unit'=>'km/h'];
    } elseif ($cardio && preg_match('~\b(?:at|speed(?:\s+of)?|set(?:\s+to)?)\s*(\d+(?:\.\d+)?)\b(?!\s*(?:m\b|met(?:er|re)|mi|mile|km|h|hour|min|sec|lb|kg|bpm|beats?\s+per\s+min|calor))~i', $segment, $m)) {
        $out['speed_mph']=(float)$m[1];
    }
    if ($strength) {
        if (preg_match('~\b(\d+)\s*(?:sets?\s*(?:of|x|×)\s*|[x×]\s*)(\d+)\b~i', $segment, $m)) {
            $out['sets']=(float)$m[1]; $out['reps']=(float)$m[2];
        } else {
            if (preg_match('~\b(\d+)\s*sets?\b~i', $segment, $m)) $out['sets']=(float)$m[1];
            if (preg_match('~\b(\d+)\s*(?:reps?|repetitions?)\b~i', $segment, $m)) $out['reps']=(float)$m[1];
            elseif (preg_match('~\b(\d+)\s*(?:push[\s-]?ups?|sit[\s-]?ups?|squats?|lunges?|crunches?|jumping\s+jacks?)\b~i', $segment, $m)) $out['reps']=(float)$m[1];
        }
        if (preg_match('~\b(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b~i', $segment, $m)) $out['weight_lb']=(float)$m[1];
        elseif (preg_match('~\b(\d+(?:\.\d+)?)\s*(?:kg|kilograms?)\b~i', $segment, $m)) {
            $out['weight_lb']=(float)$m[1]/0.45359237;
            $out['source_units']['weight_lb']=['value'=>(float)$m[1],'unit'=>'kg'];
        }
    }
    if (preg_match('~\b(\d+(?:\.\d+)?)\s*(?:calories?|kcals?|kcal)\b~i', $segment, $m)
        || preg_match('~\b(?:calories?|kcals?|kcal)\s*(?:burned|of|:)?\s*(\d+(?:\.\d+)?)\b~i', $segment, $m)) {
        $out['calories_kcal'] = (float)$m[1];
    }
    // Heart rate is recorded only when explicitly stated, never inferred from
    // treadmill speed or workout duration. Bare "143 bpm" also qualifies.
    // A duration such as "1 hr 15 minutes" must not be mistaken for HR 15.
    if (
        preg_match('~\b(?:(?:average|avg|mean|maximum|max|peak|resting)\s+)?'
            . '(?:heart[\s-]*rate|pulse|(?<!\d\s)hr)\s*'
            . '(?:(?:was|is|of|at|averaged?)\s*|[:=\-]\s*)?'
            . '(\d{1,3})(?:\s*(?:bpm|beats?\s+per\s+min(?:ute)?))?\b~i', $segment, $m)
        || preg_match('~\b(\d{1,3})\s*(?:bpm|beats?\s+per\s+minute)\b~i', $segment, $m)
    ) {
        $heartRate = (int)$m[1];
        if ($heartRate < 1 || $heartRate > 300) {
            throw new InvalidArgumentException('Heart rate must be between 1 and 300 BPM.');
        }
        $out['heart_rate_bpm'] = $heartRate;
    }
    // Ordered weight/repetition pairs are a single exercise with multiple sets,
    // not separate workout entries. Never calculate an average load.
    if (in_array($exercise, ['bench press','deadlift','weight training'], true)) {
        $detail = [];
        preg_match_all('~\b(\d+(?:\.\d+)?)\s*(lb|lbs|pounds?|kg)\s*(?:[x×]\s*|for\s*)(\d{1,3})\s*(?:reps?)?\b~i', $segment, $pairs, PREG_SET_ORDER);
        foreach ($pairs as $pair) {
            $load=(float)$pair[1];
            if ((int)$pair[3]>0) {
                $metric=strtolower($pair[2])==='kg';
                $canonical=$load/($metric?0.45359237:1);
                if ($canonical<=10000) {
                    $set=['reps'=>(int)$pair[3],'weight_lb'=>$canonical,'note'=>''];
                    if ($metric) $set['source_weight']=['value'=>$load,'unit'=>'kg'];
                    $detail[]=$set;
                }
            }
        }
        if ($detail === []) {
            preg_match_all('~\b(\d{2,4}(?:\.\d+)?)\s*[x×]\s*(\d{1,3})\b~i', $segment, $pairs, PREG_SET_ORDER);
            foreach ($pairs as $pair) {
                if ((float)$pair[1]<=10000 && (int)$pair[2]>0)
                    $detail[]=['reps'=>(int)$pair[2],'weight_lb'=>(float)$pair[1],'note'=>''];
            }
        }
        if ($detail !== [] && count($detail)<=40) {
            $out['sets_detail']=$detail;
            // Scalar reps/weight summarize a single repeated-set value poorly.
            // Keep them unset for freshly parsed mixed-load sessions.
            $out['sets']=null;
            $out['reps']=null;
            $out['weight_lb']=null;
            unset($out['source_units']['weight_lb']);
            if (empty($out['source_units'])) unset($out['source_units']);
        }
    }
    if ($exercise === 'treadmill') {
        // Prioritize "5% incline" before "incline 320 calories": never let the
        // latter consume the calorie figure and mask a valid incline.
        if (preg_match('~\b(\d{1,3}(?:\.\d+)?)\s*%\s*(?:incline|grade)\b~i', $segment, $m)
            && (float)$m[1] <= 100) {
            $out['incline_percent'] = (float)$m[1];
        } elseif (preg_match('~\b(?:incline|grade)\s*(?:at|of|=|:)?\s*(\d{1,3}(?:\.\d+)?)\s*%?~i', $segment, $m)
            && (float)$m[1] <= 100) {
            $out['incline_percent'] = (float)$m[1];
        }
    }
    if (preg_match('~(?:^|\s)#([\p{L}\p{N}][\p{L}\p{N}_-]{0,63})\b~u', $segment, $m)) {
        $out['tag'] = $m[1];
    }
    return $out;
}

