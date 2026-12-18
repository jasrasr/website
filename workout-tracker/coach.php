<?php
/* File Name: coach.php
Author: Jason Lamb (with help from ChatGPT)
Description: Deterministic, conservative, local workout target recommendations.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
declare(strict_types=1);

function workout_coach_catalog(): array {
    return [
        'stationary bike'=>['kind'=>'cardio','group'=>'cardio','equipment'=>'bike'],
        'recumbent bike'=>['kind'=>'cardio','group'=>'cardio','equipment'=>'recumbent bike'],
        'treadmill'=>['kind'=>'cardio','group'=>'cardio','equipment'=>'treadmill'],
        'walking'=>['kind'=>'cardio','group'=>'cardio','equipment'=>'none'],
        'leg press'=>['kind'=>'weighted','group'=>'lower','equipment'=>'leg press machine'],
        'chair squat'=>['kind'=>'bodyweight','group'=>'lower','equipment'=>'none'],
        'chest press'=>['kind'=>'weighted','group'=>'push','equipment'=>'chest press machine'],
        'wall push up'=>['kind'=>'bodyweight','group'=>'push','equipment'=>'none'],
        'seated row'=>['kind'=>'weighted','group'=>'pull','equipment'=>'row machine'],
        'lat pulldown'=>['kind'=>'weighted','group'=>'pull','equipment'=>'pulldown machine'],
        'standing band row'=>['kind'=>'weighted','group'=>'pull','equipment'=>'resistance band'],
        'glute bridge'=>['kind'=>'bodyweight','group'=>'hips','equipment'=>'none'],
        'leg curl'=>['kind'=>'weighted','group'=>'hips','equipment'=>'leg curl machine'],
    ];
}
function workout_coach_name(mixed $name): string {
    if (!is_string($name)) return '';
    $name=strtolower(trim(preg_replace('/[ _-]+/',' ',$name)));
    return ['bike'=>'stationary bike','exercise bike'=>'stationary bike','recumbent bike'=>'recumbent bike',
        'leg press machine'=>'leg press','chest press machine'=>'chest press','seated row machine'=>'seated row',
        'lat pull down'=>'lat pulldown','wall pushups'=>'wall push up','wall push ups'=>'wall push up'][$name]??$name;
}
function workout_coach_number(mixed $v, float $max=100000): ?float {
    return is_numeric($v)&&is_finite((float)$v)&&(float)$v>=0&&(float)$v<=$max?(float)$v:null;
}
function workout_coach_resistance(array $r): ?array {
    $found=null;
    foreach ($r['custom_metrics']??[] as $m) {
        if (!is_array($m)||!in_array(strtolower(trim((string)($m['name']??''))),['resistance','resistance level'],true)) continue;
        $v=workout_coach_number($m['value']??null,10000);
        $unit=$m['unit']??'';
        if ($v===null||!is_string($unit)||strlen($unit)>30||$found!==null) return null;
        $found=['value'=>$v,'unit'=>$unit];
    }
    return $found;
}
function workout_coach_seconds(array $r): ?float {
    $m=workout_coach_number($r['duration_minutes']??null);
    $s=workout_coach_number($r['duration_seconds']??null,59);
    if ($m===null&&$s===null) return null;
    return ($m??0)*60+($s??0);
}
// Use the same exercise, grouped by actual visit/session; never count each set
// as a session. Missing legacy identities conservatively share a day.
function workout_coach_sessions(string $exercise, string $kind, array $records, array $history, string $today, ?string $excludeVisit=null): array {
    $feedback=[];
    foreach ($history as $plan) foreach ($plan['items']??[] as $item) {
        if (workout_coach_name($item['exercise']??'')!==$exercise) continue;
        $key=$plan['visit_id']??'';
        if ($key==='') continue;
        $old=$feedback[$key]??[];
        $reason=$item['reason']??'';
        $effort=$item['effort']??'';
        // Multiple matching items should not erase a cautionary observation.
        if (($old['reason']??'')==='discomfort'||$reason==='discomfort') $reason='discomfort';
        elseif (in_array($old['reason']??'',['exhaustion','unable'],true)) $reason=$old['reason'];
        if (($old['effort']??'')==='hard') $effort='hard';
        $feedback[$key]=['reason'=>$reason,'effort'=>$effort,'status'=>$item['status']??'pending'];
    }
    $groups=[];
    foreach ($records as $r) {
        if (!is_array($r)||!empty($r['deleted_at'])||!empty($r['deleted'])||workout_coach_name($r['exercise']??'')!==$exercise) continue;
        $day=$r['date']??'';
        if (!is_string($day)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)||$day>$today) continue;
        $validDate=DateTimeImmutable::createFromFormat('!Y-m-d',$day);
        if (!$validDate||$validDate->format('Y-m-d')!==$day) continue;
        $visit=$r['visit_id']??null;
        if ($excludeVisit!==null&&$visit===$excludeVisit) continue;
        $id=is_string($visit)&&$visit!==''?$visit:($r['session_id']??$day);
        if (!is_string($id)||$id==='') $id=$day;
        $g=$groups[$id]??['date'=>$day,'timestamp'=>'','sets'=>[],'cardio'=>[],'feedback'=>$feedback[$id]??[]];
        if ($day>$g['date']) $g['date']=$day;
        $timestamp=$r['performed_at']??$r['created_at']??'';
        if (is_string($timestamp)&&$timestamp>$g['timestamp']) $g['timestamp']=$timestamp;
        if ($kind==='cardio') {
            $seconds=workout_coach_seconds($r);
            if ($seconds!==null&&$seconds>0) {
                $g['cardio'][]=['seconds'=>$seconds,'speed_mph'=>workout_coach_number($r['speed_mph']??null),
                    'incline_percent'=>workout_coach_number($r['incline_percent']??null,100),
                    'distance_miles'=>workout_coach_number($r['distance_miles']??null),'resistance'=>workout_coach_resistance($r)];
            }
        } else {
            $details=$r['sets_detail']??[];
            if (is_array($details)&&count($details)>0) {
                foreach ($details as $s) {
                    if (!is_array($s)) continue;
                    $reps=workout_coach_number($s['reps']??null,1000);
                    if ($reps!==null&&$reps>=1) $g['sets'][]=['reps'=>$reps,'weight_lb'=>workout_coach_number($s['weight_lb']??null,10000)];
                }
            } else {
                $reps=workout_coach_number($r['reps']??null,1000);
                $sets=workout_coach_number($r['sets']??null,100);
                if ($reps!==null&&$reps>=1&&$sets!==null&&$sets>=1&&floor($sets)===$sets)
                    for ($i=0;$i<$sets;$i++) $g['sets'][]=['reps'=>$reps,'weight_lb'=>workout_coach_number($r['weight_lb']??null,10000)];
            }
        }
        $groups[$id]=$g;
    }
    $sessions=[];
    foreach ($groups as $id=>$g) {
        $s=['id'=>$id,'date'=>$g['date'],'timestamp'=>$g['timestamp'],'effort'=>$g['feedback']['effort']??'',
            'reason'=>$g['feedback']['reason']??'','status'=>$g['feedback']['status']??'unknown'];
        if ($kind==='cardio') {
            if (count($g['cardio'])!==1) continue; // multiple bouts are not comparable to one continuous bout
            $s+=$g['cardio'][0];
        } else {
            if (!$g['sets']) continue;
            $s['sets']=count($g['sets']);$s['reps']=min(array_column($g['sets'],'reps'));
            $weights=array_column($g['sets'],'weight_lb');
            $s['weight_lb']=in_array(null,$weights,true)?null:min($weights);
            $s['uniform']=count(array_unique(array_column($g['sets'],'reps'),SORT_REGULAR))===1
                &&($kind==='bodyweight'||($s['weight_lb']!==null&&count(array_unique($weights,SORT_REGULAR))===1));
        }
        $sessions[]=$s;
    }
    usort($sessions,static fn($a,$b)=>strcmp($b['date'],$a['date'])?:strcmp($b['timestamp'],$a['timestamp'])?:strcmp($b['id'],$a['id']));
    return $sessions;
}
function workout_coach_target(string $exercise, array $settings, array $records, array $history, string $today, ?string $excludeVisit=null, ?int $override=null): array {
    $kind=workout_coach_catalog()[$exercise]['kind'];
    $preferred=$override??$settings['exercise_intensity'][$exercise]??$settings['intensity'];
    $sessions=workout_coach_sessions($exercise,$kind,$records,$history,$today,$excludeVisit);
    $recent=array_slice($sessions,0,$settings['lookback']);
    $target=$kind==='cardio'?['minutes'=>8,'speed_mph'=>null,'incline_percent'=>null,'resistance'=>null]:['sets'=>2,'reps'=>8,'weight_lb'=>null];
    $reason='Introductory target. Choose a comfortable effort; no maximum-effort test.';
    $effective=0;
    $last=$recent[0]??null;
    // Discomfort matters even if there is no comparable completed measurement.
    // Consider the latest explicitly attempted plan item independently of records.
    $latestFeedback=null;
    foreach (array_reverse($history) as $p) {
        foreach ($p['items']??[] as $i) if (workout_coach_name($i['exercise']??'')===$exercise &&
            (($i['effort']??'')!==''||in_array($i['reason']??'',['discomfort','exhaustion','unable'],true)||($i['status']??'')==='done')) {
            $latestFeedback=['date'=>$p['date']??'','reason'=>$i['reason']??'','effort'=>$i['effort']??''];break 2;
        }
    }
    $caution=($last['reason']??'')==='discomfort'||(($latestFeedback['reason']??'')==='discomfort');
    if ($last!==null) {
        if ($kind==='cardio') {
            $target=['minutes'=>max(1,min(60,(int)floor($last['seconds']/60))), 'speed_mph'=>$last['speed_mph'],'incline_percent'=>$last['incline_percent'],'resistance'=>$last['resistance']];
        } else {
            $target=['sets'=>max(1,min(4,$last['sets'])),'reps'=>max(1,min(15,(int)$last['reps'])),'weight_lb'=>$kind==='weighted'?$last['weight_lb']:null];
        }
        $reason='Hold a conservative baseline from your latest comparable actual workout.';
        $gap=(new DateTimeImmutable($today))->diff(new DateTimeImmutable($last['date']))->days;
        $difficulty=($last['effort']??'')==='hard'||in_array($last['reason']??'',['exhaustion','unable'],true)||
            (($latestFeedback['date']??'')>=($last['date']??'')&&(($latestFeedback['effort']??'')==='hard'||in_array($latestFeedback['reason']??'',['exhaustion','unable'],true)));
        if ($caution) {
            $reason='Discomfort reported: pause this exercise and choose an appropriate alternative or get professional guidance before resuming.';
        } elseif ($difficulty||$gap>=21) {
            if ($kind==='cardio') $target['minutes']=max(1,(int)floor($target['minutes']*0.8));
            elseif ($target['sets']>1) $target['sets']--;
            else $target['reps']=max(1,$target['reps']-2);
            $reason=$difficulty?'Recent difficulty: reduce workload, then reassess comfortably.':'Long gap: return gradually with lower workload.';
        } elseif ($preferred>0&&count($recent)===$settings['lookback']) {
            $consistent=true;$easy=0;
            foreach ($recent as $s) {
                if ($s['effort']==='easy') $easy++;
                if ($s['status']!=='done'||!in_array($s['effort'],['easy','appropriate'],true)||$s['reason']!=='') {$consistent=false;break;}
                if ($kind==='cardio') {
                    if (abs($s['seconds']-$last['seconds'])>30||$s['speed_mph']!==$last['speed_mph']||$s['incline_percent']!==$last['incline_percent']||$s['resistance']!==$last['resistance']) {$consistent=false;break;}
                } elseif (!$s['uniform']||$s['sets']!==$last['sets']||$s['reps']!==$last['reps']||$s['weight_lb']!==$last['weight_lb']) {$consistent=false;break;}
            }
            // Light requires an explicitly easy session; moderate allows consistently
            // appropriate effort. Higher intensity only adds a second small step
            // after all comparable reports are easy. Neither level forces load.
            if ($preferred===1&&$easy===0) $consistent=false;
            // Do not increase another dimension if baseline was already capped.
            if ($kind==='cardio'&&$last['seconds']>=3660) $consistent=false;
            if ($kind!=='cardio'&&($last['sets']!==$target['sets']||(int)$last['reps']!==$target['reps'])) $consistent=false;
            if ($consistent) {
                $step=$preferred===3&&$easy===count($recent)?2:1;
                if ($kind==='cardio'&&$target['minutes']>=5&&$target['minutes']<60) {
                    $step=$target['minutes']>=20?$step:1;
                    $target['minutes']=min(60,$target['minutes']+$step);$effective=$preferred;
                } elseif ($kind!=='cardio'&&$target['reps']<15&&($kind==='bodyweight'||$target['weight_lb']!==null)) {
                    $step=$target['reps']<=10?$step:1;
                    $target['reps']=min(15,$target['reps']+$step);$effective=$preferred;
                }
                if ($effective) $reason='Consistent comfortable comparable sessions: add '.($step===1?'one':'two').' '.($kind==='cardio'?($step===1?'minute':'minutes'):($step===1?'rep per set':'reps per set')).'; other targets stay unchanged.';
                else $reason='Comfortable history: hold at the conservative progression ceiling; reevaluate before changing load.';
            } else $reason='Hold: comparable performance or explicit comfortable effort is not yet consistent.';
        } elseif ($preferred>0) $reason='Hold until enough comparable sessions with reported effort are available.';
    }
    if ($caution) {
        $reason='Discomfort reported: pause this exercise and choose an appropriate alternative or get professional guidance before resuming.';
        $effective=0;
    }
    return ['kind'=>$kind,'target'=>$target,'preferred'=>$preferred,'effective'=>$effective,'explanation'=>$reason,'prior'=>$recent,'caution'=>$caution];
}
