<?php
/* File Name: planner.php
Author: Jason Lamb (with help from ChatGPT)
Description: Private rotation, agenda, settings and active workout plans.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/coach.php';

function workout_planner_templates(): array {
    return [
        'a'=>['name'=>'Lower body + cardio','exercises'=>['stationary bike','leg press','leg curl','seated row']],
        'b'=>['name'=>'Upper body + cardio','exercises'=>['treadmill','chest press','lat pulldown','glute bridge']],
        'c'=>['name'=>'Full body + cardio','exercises'=>['stationary bike','leg press','chest press','seated row']],
    ];
}
function workout_planner_id(): string {return bin2hex(random_bytes(12));}
function workout_planner_default(): array {
    $queue=[];
    foreach (workout_planner_templates() as $key=>$t) {
        $queue[]=['id'=>substr(hash('sha256','workout-starter-'.$key),0,24),'template'=>$key,'not_before'=>null,'carry'=>[]];
    }
    return ['schema'=>1,'revision'=>0,'settings'=>['duration'=>30,'weekly_goal'=>3,'intensity'=>1,'lookback'=>3,
        'excluded_weekdays'=>[],'excluded_dates'=>[],'excluded_equipment'=>[],'partial'=>'ask','exercise_intensity'=>[],
        'restrictions'=>''],'queue'=>$queue,'active'=>null,'history'=>[]];
}
function workout_planner_int(mixed $v,int $min,int $max): int {
    if (!is_int($v)||$v<$min||$v>$max) throw new InvalidArgumentException('Check planner numeric settings.');
    return $v;
}
function workout_planner_day(mixed $v): string {
    if (!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v)) throw new InvalidArgumentException('Choose a valid date.');
    $d=DateTimeImmutable::createFromFormat('!Y-m-d',$v);
    if (!$d||$d->format('Y-m-d')!==$v) throw new InvalidArgumentException('Choose a valid date.');
    return $v;
}
function workout_planner_today(mixed $v): string {
    $now=gmdate('Y-m-d');
    if ($v===null) return $now;
    $day=workout_planner_day($v);
    if ($day<gmdate('Y-m-d',time()-86400)||$day>gmdate('Y-m-d',time()+86400)) throw new InvalidArgumentException('Reload with the current local date.');
    return $day;
}
function workout_planner_text(mixed $v,int $max): string {
    if (!is_string($v)||strlen($v)>$max||preg_match('//u',$v)!==1) throw new InvalidArgumentException('Check the planner note length.');
    return trim($v);
}
function workout_planner_settings(array $s): array {
    $duration=workout_planner_int($s['duration']??null,15,120);
    if ($duration%15!==0) throw new InvalidArgumentException('Choose a duration in 15-minute steps.');
    $result=['duration'=>$duration,'weekly_goal'=>workout_planner_int($s['weekly_goal']??null,1,7),
        'intensity'=>workout_planner_int($s['intensity']??null,0,3),'lookback'=>workout_planner_int($s['lookback']??null,1,6)];
    $equipment=array_values(array_unique(array_column(workout_coach_catalog(),'equipment')));
    foreach (['excluded_weekdays'=>7,'excluded_dates'=>366,'excluded_equipment'=>count($equipment)] as $key=>$limit) {
        $vals=$s[$key]??null;
        if (!is_array($vals)||!array_is_list($vals)||count($vals)>$limit) throw new InvalidArgumentException('Check availability settings.');
        foreach ($vals as $v) {
            if ($key==='excluded_weekdays') workout_planner_int($v,1,7);
            elseif ($key==='excluded_dates') workout_planner_day($v);
            elseif ($v==='none'||!in_array($v,$equipment,true)) throw new InvalidArgumentException('Unknown equipment.');
        }
        $result[$key]=array_values(array_unique($vals,SORT_REGULAR));
    }
    $partial=$s['partial']??null;
    if (!in_array($partial,['ask','carry','advance'],true)) throw new InvalidArgumentException('Choose how to handle partial workouts.');
    $result['partial']=$partial;
    $overrides=$s['exercise_intensity']??[];
    if (!is_array($overrides)||count($overrides)>count(workout_coach_catalog())) throw new InvalidArgumentException('Check exercise intensities.');
    foreach ($overrides as $name=>$v) {
        if (!isset(workout_coach_catalog()[$name])) throw new InvalidArgumentException('Unknown exercise.');
        workout_planner_int($v,0,3);
    }
    $result['exercise_intensity']=$overrides;
    $result['restrictions']=workout_planner_text($s['restrictions']??'',2000);
    return $result;
}
function workout_planner_state(array $rows): array {
    if (!$rows) return workout_planner_default();
    if (count($rows)!==1||!is_array($rows[0]??null)) throw new RuntimeException('Invalid planner data.');
    $s=$rows[0];
    if (($s['schema']??null)!==1||!is_int($s['revision']??null)||$s['revision']<1||
        !is_array($s['settings']??null)||!is_array($s['queue']??null)||!array_is_list($s['queue'])||
        !array_key_exists('active',$s)||!is_array($s['history']??null)||!array_is_list($s['history']))
        throw new RuntimeException('Invalid planner data.');
    workout_planner_settings($s['settings']);
    $seen=[];
    foreach ($s['queue'] as $q) {
        if (!is_array($q)||!is_string($q['id']??null)||!preg_match('/^[a-f0-9]{24}$/D',$q['id'])||isset($seen[$q['id']])||
            !isset(workout_planner_templates()[$q['template']??''])||!array_key_exists('not_before',$q)||
            !is_array($q['carry']??null)||!array_is_list($q['carry'])) throw new RuntimeException('Invalid planner rotation.');
        $seen[$q['id']]=true;
        if ($q['not_before']!==null) workout_planner_day($q['not_before']);
        foreach ($q['carry'] as $name) if (!is_string($name)||!isset(workout_coach_catalog()[$name])) throw new RuntimeException('Invalid carry-forward exercise.');
    }
    if ($s['active']!==null&&(!is_array($s['active'])||!is_string($s['active']['visit_id']??null)||
        !is_array($s['active']['items']??null)||!isset(workout_planner_templates()[$s['active']['template']??'']))) throw new RuntimeException('Invalid active plan.');
    return $s;
}
function workout_planner_read(string $path): array {
    return workout_planner_state(\Jasr\Framework\JsonStore::read($path)['records']);
}
function workout_planner_available(string $name,array $settings,bool $home=false): bool {
    $equipment=workout_coach_catalog()[$name]['equipment'];
    return (!$home||$equipment==='none'||$equipment==='resistance band')&&!in_array($equipment,$settings['excluded_equipment'],true);
}
function workout_planner_alternatives(string $name,array $settings,bool $home=false): array {
    $catalog=workout_coach_catalog();$group=$catalog[$name]['group'];$choices=[];
    foreach ($catalog as $other=>$meta) if ($other!==$name&&$meta['group']===$group&&workout_planner_available($other,$settings,$home)) $choices[]=$other;
    return $choices;
}
function workout_planner_estimate(array $r): int {
    if ($r['kind']==='cardio') return $r['target']['minutes']+2;
    return max(3,$r['target']['sets']*3+1); // rest + work + setup, not a timer mandate
}
function workout_planner_build(array $card,array $settings,array $records,array $history,string $today,int $duration,bool $home=false,?string $visit=null,?int $override=null): array {
    $names=$card['carry']?:workout_planner_templates()[$card['template']]['exercises'];
    $items=[];$omitted=[];$minutes=0;
    foreach ($names as $original) {
        $name=$original;
        if (!workout_planner_available($name,$settings,$home)) $name=workout_planner_alternatives($name,$settings,$home)[0]??null;
        if ($name===null) {$omitted[]=['exercise'=>$original,'reason'=>'No available alternative'];continue;}
        $recommendation=workout_coach_target($name,$settings,$records,$history,$today,$visit,$override);
        // Fit a first cardio exercise within a short visit without increasing its target.
        if ($recommendation['kind']==='cardio'&&$recommendation['target']['minutes']+2>$duration-$minutes&&$duration-$minutes>=5) {
            $recommendation['target']['minutes']=$duration-$minutes-2;
            $recommendation['explanation'].=' Shortened to fit the visit time budget.';
            $recommendation['effective']=0;
        }
        if ($recommendation['kind']!=='cardio'&&workout_planner_estimate($recommendation)>$duration-$minutes&&$duration-$minutes>=4) {
            $recommendation['target']['sets']=min($recommendation['target']['sets'],intdiv($duration-$minutes-1,3));
            $recommendation['explanation'].=' Fewer sets to fit the visit time budget.';
            $recommendation['effective']=0;
        }
        $cost=workout_planner_estimate($recommendation);
        if ($minutes+$cost>$duration) {$omitted[]=['exercise'=>$original,'reason'=>'Outside time budget'];continue;}
        $items[]=['id'=>workout_planner_id(),'original'=>$original,'exercise'=>$name,'status'=>'pending','effort'=>'','reason'=>'','note'=>'']+$recommendation;
        $minutes+=$cost;
    }
    return ['items'=>$items,'omitted'=>$omitted,'estimated_minutes'=>$minutes];
}
function workout_planner_actual(array $records,string $visit,string $name): array {
    $ids=[];$sets=0;$seconds=0;$kind=workout_coach_catalog()[$name]['kind'];
    foreach ($records as $r) {
        if (!is_array($r)||!empty($r['deleted_at'])||!empty($r['deleted'])||($r['visit_id']??null)!==$visit||workout_coach_name($r['exercise']??'')!==$name) continue;
        $duration=workout_coach_seconds($r);
        if ($kind==='cardio'&&$duration!==null&&$duration>0) {$ids[]=$r['id'];$seconds+=$duration;}
        elseif ($kind!=='cardio') {
            $count=0;
            if (!empty($r['sets_detail'])&&is_array($r['sets_detail'])) {
                foreach ($r['sets_detail'] as $set) if (is_array($set)&&(workout_coach_number($set['reps']??null)??0)>0) $count++;
            } elseif ((workout_coach_number($r['reps']??null)??0)>0) $count=(int)(workout_coach_number($r['sets']??null)??0);
            if ($count>0) {$sets+=$count;$ids[]=$r['id'];}
        }
    }
    return ['entry_ids'=>array_values(array_unique($ids)),'sets'=>$sets,'seconds'=>$seconds];
}
function workout_planner_queue_index(array $s,mixed $id): int {
    foreach ($s['queue'] as $i=>$q) if ($q['id']===$id) return $i;
    throw new InvalidArgumentException('Choose an existing rotation card.');
}
function workout_planner_reason(mixed $v): string {
    if (!in_array($v,['','time','equipment','exhaustion','unable','discomfort','other'],true)) throw new InvalidArgumentException('Choose a workout reason.');
    return $v;
}
function workout_planner_transition(array $s,array $input,array $records,array $visits,string $today): array {
    if (($input['revision']??null)!==$s['revision']) throw new WorkoutEditConflict('Planner changed on another device. Reload before saving.');
    $action=$input['transition']??'';
    if ($action==='settings') {
        if (!is_array($input['settings']??null)) throw new InvalidArgumentException('Check planner settings.');
        $s['settings']=workout_planner_settings($input['settings']);
    } elseif (in_array($action,['push','skip','start'],true)) {
        $idx=workout_planner_queue_index($s,$input['card_id']??null);$card=$s['queue'][$idx];
        if ($action==='push') {
            $day=workout_planner_day($input['date']??null);
            if ($day<$today||$day>(new DateTimeImmutable($today))->modify('+1 year')->format('Y-m-d')) throw new InvalidArgumentException('Choose today or a date within the next year.');
            $s['queue'][$idx]['not_before']=$day;
        } elseif ($action==='skip') {
            array_splice($s['queue'],$idx,1);
            $s['history'][]=['id'=>$card['id'],'template'=>$card['template'],'date'=>$today,'status'=>'skipped','reason'=>workout_planner_reason($input['reason']??''),'note'=>workout_planner_text($input['note']??'',500),'items'=>[]];
            $s['queue'][]=['id'=>workout_planner_id(),'template'=>$card['template'],'not_before'=>null,'carry'=>[]];
        } else {
            if ($s['active']!==null) throw new InvalidArgumentException('Finish or advance the current plan first.');
            $visit=workout_visit_current($visits);
            if ($visit===null||($input['visit_id']??null)!==$visit['id']) throw new WorkoutEditConflict('Start or reload an open visit before selecting a plan.');
            foreach ($s['history'] as $h) if (($h['visit_id']??null)===$visit['id']) throw new InvalidArgumentException('This visit already has a completed plan. Start another visit for a new plan.');
            $duration=workout_planner_int($input['duration']??$s['settings']['duration'],15,120);
            if ($duration%15!==0) throw new InvalidArgumentException('Choose a 15-minute time increment.');
            $override=$input['intensity']??null;
            if ($override!==null) workout_planner_int($override,0,3);
            $build=workout_planner_build($card,$s['settings'],$records,$s['history'],$today,$duration,$visit['home_workout'],$visit['id'],$override);
            if (!$build['items']) throw new InvalidArgumentException('No exercises fit these settings. Change your available equipment or duration.');
            array_splice($s['queue'],$idx,1);
            $s['active']=['id'=>$card['id'],'template'=>$card['template'],'date'=>$visit['date'],'visit_id'=>$visit['id'],
                'duration'=>$duration,'intensity'=>$override,'home'=>$visit['home_workout'],'status'=>'active']+$build;
        }
    } elseif (in_array($action,['item','replace','add','finish'],true)) {
        if ($s['active']===null||($input['plan_id']??null)!==$s['active']['id']) throw new WorkoutEditConflict('Reload your active plan.');
        $a=&$s['active'];$visit=workout_visit_find($visits,$a['visit_id']);
        if ($visit===null) throw new WorkoutEditConflict('The saved visit is unavailable.');
        $catalog=workout_coach_catalog();
        if ($action==='finish') {
            // Retain an immutable target/outcome snapshot, never create exercise records.
            $carry=[];
            $endReason=workout_planner_reason($input['reason']??'');
            foreach ($a['items'] as &$i) {
                $actual=workout_planner_actual($records,$a['visit_id'],$i['exercise']);
                if (in_array($i['status'],['done','partial'],true)&&!$actual['entry_ids']) $i['status']='pending';
                if (in_array($i['status'],['pending','skipped'],true)&&$actual['entry_ids']) $i['status']='partial';
                if ($i['status']==='partial'&&$i['reason']===''&&in_array($endReason,['time','equipment','exhaustion'],true)) $i['reason']=$endReason;
                if ($i['status']!=='done') $carry[]=$i['exercise'];
                $i['actual']=$actual;
            }
            unset($i);
            $choice=$input['partial']??$s['settings']['partial'];
            if ($carry&&!in_array($choice,['carry','advance'],true)) throw new InvalidArgumentException('Choose carry unfinished exercises or advance.');
            $a['status']=$carry?'partial':'completed';$a['reason']=$endReason;
            $a['note']=workout_planner_text($input['note']??'',500);$a['completed_at']=gmdate('c');
            $s['history'][]=$a;
            $next=['id'=>workout_planner_id(),'template'=>$a['template'],'not_before'=>null,'carry'=>[]];
            if ($carry&&$choice==='carry') {$next['carry']=array_values(array_unique($carry));array_unshift($s['queue'],$next);}
            else $s['queue'][]=$next;
            unset($a);$s['active']=null;
        } elseif ($action==='add'||$action==='replace') {
            if ($visit['status']==='finished') throw new InvalidArgumentException('The visit has ended. Review results and finish the plan.');
            $name=$input['exercise']??null;
            if (!is_string($name)||!isset($catalog[$name])||!workout_planner_available($name,$s['settings'],$a['home'])) throw new InvalidArgumentException('Choose an available exercise.');
            foreach ($a['items'] as $i) if ($i['exercise']===$name) throw new InvalidArgumentException('This exercise is already in your plan.');
            $r=workout_coach_target($name,$s['settings'],$records,$s['history'],$today,$a['visit_id'],$a['intensity']);
            $new=['id'=>workout_planner_id(),'original'=>$name,'exercise'=>$name,'status'=>'pending','effort'=>'','reason'=>'','note'=>'']+$r;
            if ($action==='add') {
                if (count($a['items'])>=12) throw new InvalidArgumentException('A plan can include up to 12 exercises.');
                $a['items'][]=$new;
            } else {
                $found=false;
                foreach ($a['items'] as &$i) if ($i['id']===($input['item_id']??null)) {
                    if ($i['status']!=='pending'||workout_planner_actual($records,$a['visit_id'],$i['exercise'])['entry_ids'])
                        throw new InvalidArgumentException('Save the attempted exercise result, then add an alternative.');
                    if (!in_array($name,workout_planner_alternatives($i['exercise'],$s['settings'],$a['home']),true)) throw new InvalidArgumentException('Choose an alternative targeting the same movement.');
                    $new['original']=$i['original'];$new['substituted_for']=$i['exercise'];$new['original_target']=$i['original_target']??$i['target'];$i=$new;$found=true;break;
                }
                unset($i);
                if (!$found) throw new InvalidArgumentException('Choose an exercise to replace.');
            }
            $a['estimated_minutes']=array_sum(array_map('workout_planner_estimate',$a['items']));
        } else {
            $found=false;
            foreach ($a['items'] as &$i) if ($i['id']===($input['item_id']??null)) {
                $status=$input['status']??null;$effort=$input['effort']??'';
                if (!in_array($status,['pending','done','partial','skipped'],true)||!in_array($effort,['','easy','appropriate','hard'],true)) throw new InvalidArgumentException('Choose a valid exercise outcome.');
                $actual=workout_planner_actual($records,$a['visit_id'],$i['exercise']);
                if (in_array($status,['done','partial'],true)&&!$actual['entry_ids']) throw new InvalidArgumentException('Log the actual exercise first (sets/reps or duration).');
                if ($status==='skipped'&&$actual['entry_ids']) throw new InvalidArgumentException('Actual exercise is logged. Mark it completed or partial instead.');
                if ($effort!==''&&!$actual['entry_ids']) throw new InvalidArgumentException('Report effort only after recording attempted work; use a reason otherwise.');
                $i['status']=$status;$i['effort']=$effort;$i['reason']=workout_planner_reason($input['reason']??'');
                $i['note']=workout_planner_text($input['note']??'',500);$found=true;break;
            }
            unset($i);
            if (!$found) throw new InvalidArgumentException('Choose an exercise in this plan.');
        }
    } else throw new InvalidArgumentException('Unknown planner action.');
    $s['revision']++;
    return $s;
}
function workout_planner_agenda(array $s,array $records,array $visits,string $today): array {
    $settings=$s['settings'];$days=[];
    foreach ($visits as $v) if ($v['status']==='finished'&&$v['date']<=$today) $days[$v['date']]=true;
    foreach ($records as $r) if (is_array($r)&&empty($r['deleted_at'])&&empty($r['deleted'])&&is_string($r['date']??null)&&$r['date']<=$today) $days[$r['date']]=true;
    $weekly=[];$previous=null;
    foreach (array_keys($days) as $day) {
        try {$day=workout_planner_day($day);} catch (InvalidArgumentException $e) {continue;}
        $week=(new DateTimeImmutable($day))->format('o-W');
        $weekly[$week]=($weekly[$week]??0)+1;
        if ($previous===null||$day>$previous) $previous=$day;
    }
    $queue=$s['queue'];$result=[];$last=$previous;
    if ($s['active']!==null) {
        $day=$s['active']['date'];$week=(new DateTimeImmutable($day))->format('o-W');
        if (!isset($days[$day])) $weekly[$week]=($weekly[$week]??0)+1;
        if ($last===null||$day>$last) $last=$day;
    }
    for ($d=0;$d<28;$d++) {
        $date=(new DateTimeImmutable($today))->modify('+'.$d.' days');$day=$date->format('Y-m-d');$week=$date->format('o-W');
        if (isset($days[$day])||($weekly[$week]??0)>=$settings['weekly_goal']||in_array((int)$date->format('N'),$settings['excluded_weekdays'],true)||
            in_array($day,$settings['excluded_dates'],true)||($last!==null&&$day<=(new DateTimeImmutable($last))->modify('+1 day')->format('Y-m-d'))) continue;
        if (!$queue) break;
        $card=$queue[0];
        if ($card['not_before']!==null&&$day<$card['not_before']) continue; // push preserves next position
        array_shift($queue);
        $result[]=['date'=>$day,'template'=>$card['template'],'name'=>workout_planner_templates()[$card['template']]['name'],'card_id'=>$card['id']];
        $queue[]=['id'=>null,'template'=>$card['template'],'not_before'=>null,'carry'=>[]];
        $weekly[$week]=($weekly[$week]??0)+1;$last=$day;
    }
    return $result;
}
function workout_planner_view(array $s,array $records,array $visits,string $today): array {
    $active=$s['active'];$visit=workout_visit_current($visits);
    $home=$visit['home_workout']??false;
    $queue=[];
    foreach ($s['queue'] as $card) {
        $b=workout_planner_build($card,$s['settings'],$records,$s['history'],$today,$s['settings']['duration'],$home,$visit['id']??null);
        // Preview item ids are ephemeral; only server-started plans persist IDs.
        $queue[]=$card+['name'=>workout_planner_templates()[$card['template']]['name'],'preview'=>$b];
    }
    if ($active!==null) {
        $active['visit_status']=workout_visit_find($visits,$active['visit_id'])['status']??'missing';
        foreach ($active['items'] as &$i) {
            $i['actual']=workout_planner_actual($records,$active['visit_id'],$i['exercise']);
            $i['alternatives']=workout_planner_alternatives($i['exercise'],$s['settings'],$active['home']);
            if (in_array($i['status'],['done','partial'],true)&&!$i['actual']['entry_ids']) $i['status']='pending';
            if ($i['status']==='skipped'&&$i['actual']['entry_ids']) $i['status']='partial';
        }
        unset($i);
    }
    $canStart=$visit!==null&&$active===null;
    if ($canStart) foreach ($s['history'] as $h) if (($h['visit_id']??null)===$visit['id']) {$canStart=false;break;}
    return ['revision'=>$s['revision'],'settings'=>$s['settings'],'queue'=>$queue,'active'=>$active,'can_start'=>$canStart,
        'open_visit'=>$visit['id']??null,'agenda'=>workout_planner_agenda($s,$records,$visits,$today),'catalog'=>workout_coach_catalog(),
        'history'=>array_reverse(array_slice($s['history'],-20)),'history_count'=>count($s['history'])];
}
