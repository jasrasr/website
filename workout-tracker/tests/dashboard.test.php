<?php
/* File Name: dashboard.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic dashboard/profile/measurement and CSV integrity tests.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../planner.php';
require_once __DIR__.'/../dashboard.php';
require_once __DIR__.'/../portability.php';
function check(bool $ok,string $msg):void {if (!$ok) throw new RuntimeException($msg);}
function reject(callable $f,string $type=InvalidArgumentException::class):void {
    try {$f();} catch (Throwable $e) {if ($e instanceof $type)return;throw $e;}
    throw new RuntimeException('Expected rejection '.$type);
}
$today='2026-12-18';$s=workout_dashboard_default();
$apply=static fn(array $s,array $i):array=>workout_dashboard_transition($s,$i+['revision'=>$s['revision']],$today);
$layout=array_reverse($s['layout']);$layout[0]['visible']=false;
$s=$apply($s,['transition'=>'layout','layout'=>$layout,'units'=>'metric']);
check($s['layout']===$layout&&$s['units']==='metric','Persist layout and units');
reject(fn()=>$apply($s,['transition'=>'layout','layout'=>array_fill(0,7,$layout[0]),'units'=>'us']));
reject(fn()=>$apply($s,['transition'=>'profile','profile'=>[],'revision'=>0]),WorkoutEditConflict::class);
$s=$apply($s,['transition'=>'profile','profile'=>['birth_date'=>'1980-01-01','height'=>['value'=>70,'unit'=>'in']]]);
check($s['profile']['height']['unit']==='in','Original height unit retained');
reject(fn()=>$apply($s,['transition'=>'profile','profile'=>['birth_date'=>'2027-01-01']]));
$measurement=['date'=>'2026-12-17','weight'=>['value'=>90,'unit'=>'kg'],'body_fat_percent'=>20.2,'muscle_percent'=>null,'water_percent'=>null];
$s=$apply($s,['transition'=>'add_measurement','measurement'=>$measurement]);
$id=$s['measurements'][0]['id'];check($s['measurements'][0]['weight']['unit']==='kg','Original weight unit retained');
reject(fn()=>$apply($s,['transition'=>'add_measurement','measurement'=>array_replace($measurement,['body_fat_percent'=>101])]));
$s=$apply($s,['transition'=>'edit_measurement','id'=>$id,'measurement'=>array_replace($measurement,['weight'=>['value'=>198,'unit'=>'lb']])]);
$m=$s['measurements'][0];check($m['id']===$id&&$m['weight']['unit']==='lb'&&$m['history'][0]['previous']['weight']['unit']==='kg','Correction preserves original measurement and stable ID');
$s=$apply($s,['transition'=>'delete_measurement','id'=>$id]);check($s['measurements'][0]['deleted_at']!==null,'Recoverable delete');
reject(fn()=>$apply($s,['transition'=>'edit_measurement','id'=>$id,'measurement'=>$measurement]));
$s=$apply($s,['transition'=>'restore_measurement','id'=>$id]);
check($s['measurements'][0]['deleted_at']===null&&count($s['measurements'][0]['history'])===3,'Restore retains audit');
$dir=sys_get_temp_dir().'/workout-dashboard-'.bin2hex(random_bytes(8));mkdir($dir,0700);
try {
    $a=$dir.'/a.json';$b=$dir.'/b.json';
    \Jasr\Framework\JsonStore::update($a,fn(array $old):array=>[$s]);
    check(workout_dashboard_read($a)==$s&&workout_dashboard_read($b)===workout_dashboard_default(),'Per-account isolation, no initial writes');
}finally{foreach(glob($dir.'/*') as $path)unlink($path);rmdir($dir);}
$fp=fopen('php://temp','w+');$r=[['id'=>'example','exercise'=>'leg press','notes'=>"  =HYPERLINK(\"bad\")",'tag'=>'@example',
    'weight_lb'=>30,'sets_detail'=>[['reps'=>8,'weight_lb'=>30]],'custom_metrics'=>[['name'=>'resistance','unit'=>'level','value'=>3]],
    'secret'=>'never include','live_set_operations'=>['sensitive receipt'=>'hash']]];
workout_csv_write($fp,$r);rewind($fp);$keys=fgetcsv($fp,0,',','"','');$data=fgetcsv($fp,0,',','"','');fclose($fp);
$row=array_combine($keys,$data);
check($row['notes'][0]==="'"&&$row['tag'][0]==="'"&&$row['weight_lb']==='30','Spreadsheet formula injection neutralized while numeric cells retained');
check(json_decode($row['sets_detail_json'],true)===$r[0]['sets_detail']&&json_decode($row['custom_metrics_json'],true)===$r[0]['custom_metrics'],'Detailed measurements preserved');
check(!isset($row['secret'])&&!isset($row['live_set_operations']),'Whitelisted CSV fields');
$id=str_repeat('a',24);
$entry=['id'=>$id,'visit_id'=>str_repeat('b',24),'exercise'=>'bike','date'=>'2026-12-17','photo'=>'private.jpg','live_set_operations'=>['receipt'=>'hash'],'duration_minutes'=>30];
$rev=workout_record_revision($entry);
reject(fn()=>workout_apply_entry_visibility([$entry],[['id'=>$entry['visit_id'],'status'=>'active']],$id,$rev,true));
$removed=workout_apply_entry_visibility([$entry],[['id'=>$entry['visit_id'],'status'=>'finished']],$id,$rev,true);
check($removed[0]['deleted_at']!==null&&$removed[0]['photo']===$entry['photo']&&$removed[0]['live_set_operations']===$entry['live_set_operations'],'Delete retains photo and receipt');
reject(fn()=>workout_apply_entry_visibility($removed,[],$id,$rev,false),WorkoutEditConflict::class);
reject(fn()=>workout_apply_entry_edit($removed,$id,workout_record_revision($removed[0]),['duration_minutes'=>40]));
$restored=workout_apply_entry_visibility($removed,[],$id,workout_record_revision($removed[0]),false);
check($restored[0]['deleted_at']===null&&$restored[0]['duration_minutes']===30&&count($restored[0]['edit_history'])===2,'Restore retains data and both audit events');
echo "Passed private dashboard layout, units, profile, measurement audit/delete/restore, isolation exercise deletion/restore and CSV formula safety.\n";
