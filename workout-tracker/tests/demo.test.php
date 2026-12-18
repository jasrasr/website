<?php
/* File Name: demo.test.php
Author: Jason Lamb (with help from ChatGPT)
Description: Verify the canonical synthetic seed, isolated mutable copies, expiry and resource limits.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../photo.php';
require_once __DIR__.'/../membership.php';
require_once __DIR__.'/../visits.php';
require_once __DIR__.'/../planner.php';
require_once __DIR__.'/../dashboard.php';
require_once __DIR__.'/../import.php';
require_once __DIR__.'/../demo-session.php';
use Jasr\Framework\JsonStore;
function dc(bool $ok,string $message):void {if (!$ok) throw new RuntimeException($message);}
$now=strtotime('2026-12-18T12:00:00Z');
$fixture=__DIR__.'/../fixtures/demo-seed.json';$raw=file_get_contents($fixture);
$seed=workout_import_decode($raw,'2026-12-18');
dc(count($seed['visits'])===70&&count($seed['workouts'])===266,'Expected six-month synthetic history');
$dates=array_column($seed['visits'],'date');
dc(min($dates)==='2026-06-17'&&max($dates)==='2026-12-17','Seed date range');
dc(count(array_filter($seed['visits'],fn($v)=>$v['home_workout']))===8,'Home visits');
dc($seed['membership'][0]['monthly_cents']===3000,'$30 recurring membership');
dc(count($seed['dashboard'][0]['measurements'])===14,'Body measurement history');
$byVisit=array_column($seed['visits'],null,'id');$byEntry=array_column($seed['workouts'],null,'id');
foreach ($seed['workouts'] as $e) dc(isset($byVisit[$e['visit_id']])&&$e['date']===$byVisit[$e['visit_id']]['date']&&$e['home_workout']===$byVisit[$e['visit_id']]['home_workout'],'Exercise matches synthetic visit');
foreach ($seed['planner'][0]['history'] as $h) foreach ($h['items'] as $i) foreach ($i['actual']['entry_ids'] as $id) dc($byEntry[$id]['visit_id']===$h['visit_id']&&$byEntry[$id]['exercise']===$i['exercise'],'Planned outcome references its actual exercise');
$root=sys_get_temp_dir().'/workout-demo-test-'.bin2hex(random_bytes(8));
try {
    dc(workout_demo_authenticate('Demo','demo')&&!workout_demo_authenticate('Demo','bad')&&!workout_demo_authenticate(['Demo'],'demo'),'Only explicit demo credentials');
    $a=workout_demo_create($root,$fixture,$now);$b=workout_demo_create($root,$fixture,$now);
    dc($a['uid']!==$b['uid']&&$a['meta']['csrf']!==$b['meta']['csrf'],'Independent identities and CSRF');
    $aPaths=workout_demo_components($a['folder'],$a['uid']);$bPaths=workout_demo_components($b['folder'],$b['uid']);
    $session=workout_demo_open($root,$a['token'],$now);
    dc($session!==null,'Valid demo cookie');
    dc(workout_demo_open($root,'../'.$a['token'],$now)===null,'Path traversal rejected');
    $auth=new WorkoutDemoIdentity($session);
    dc($auth->validCsrf($a['meta']['csrf'])&&!$auth->validCsrf($b['meta']['csrf']),'Session-bound CSRF');
    JsonStore::update($aPaths['workouts'],fn($rows)=>[]);
    dc(count(JsonStore::read($bPaths['workouts'])['records'])===266&&file_get_contents($fixture)===$raw,'Demo edits do not change another session or seed.');
    foreach (['parse_ai','parse','append_photos','preview_import','commit_import','export_backup','export_recovery','log_offline_exercise','future_action'] as $action) dc(!workout_demo_allowed($action,[]),'Restricted demo action '.$action);
    dc(!workout_demo_allowed('save_batch',['photo'=>['name'=>'not-allowed']])&&workout_demo_allowed('save_batch',[]),'No uploads including via legacy save');
    for ($i=0;$i<30;$i++) dc(workout_demo_reserve($session,$now),'Within rate limit');
    dc(!workout_demo_reserve($session,$now)&&workout_demo_reserve($session,$now+60),'Per-minute limit resets');
    workout_demo_revoke($session);workout_demo_unlock($session['lock']);
    dc(workout_demo_open($root,$a['token'],$now)===null,'Revoked cookie no longer opens');
    $fresh=workout_demo_create($root,$fixture,$now);
    dc(!is_dir($a['folder'])&&$fresh['uid']!==$a['uid']&&count(JsonStore::read(workout_demo_components($fresh['folder'],$fresh['uid'])['workouts'])['records'])===266,'Reset replaces and cleans old session');
    dc(workout_demo_open($root,$b['token'],$now+WORKOUT_DEMO_LIFETIME)===null,'Expired demo token does not open');
    dc(workout_demo_sweep($root,$now+WORKOUT_DEMO_LIFETIME)===0,'Expired demo state cleaned without touching seed');
} finally {
    if (is_dir($root)) {
        workout_demo_sweep($root,$now+WORKOUT_DEMO_LIFETIME+3600);
        if (is_file($root.'/.allocation.lock')) unlink($root.'/.allocation.lock');
        if (count(scandir($root))===2) rmdir($root);
    }
}
echo "Demo seed, per-session isolation, reset, expiry and restrictions passed.\n";
