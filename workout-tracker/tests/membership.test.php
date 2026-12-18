<?php
declare(strict_types=1);
require_once __DIR__.'/../../1-Framework/core/JsonStore.php';
require_once __DIR__.'/../entries.php';
require_once __DIR__.'/../membership.php';
function check(bool $ok,string $message):void {if(!$ok)throw new RuntimeException($message);}
$cfg=['start_date'=>'2026-06-10','first_month'=>'2026-07','initial_cents'=>6000,'monthly_cents'=>3000,'billing_day'=>14,
 'legacy_grouping'=>'date','end_date'=>null,'corrections'=>[['month'=>'2026-07','date'=>'2026-07-15','cents'=>3000]]];
$valid=workout_validate_membership($cfg);
check($valid['corrections'][0]['date']==='2026-07-15','actual date');
check(workout_membership_due('2028-02',31)==='2028-02-29','clamp month end');
foreach ([
 array_replace($cfg,['initial_cents'=>'6000']),
 array_replace($cfg,['start_date'=>'2026-02-30']),
 array_replace($cfg,['first_month'=>'2026-06']),
 array_replace($cfg,['corrections'=>[['month'=>'2026-07','date'=>'2026-08-14','cents'=>3000]]]),
 array_replace($cfg,['corrections'=>array_merge($cfg['corrections'],$cfg['corrections'])])
] as $bad){
 try {workout_validate_membership($bad);throw new RuntimeException('Invalid configuration accepted.');}
 catch(InvalidArgumentException $e){}
}
$dir=sys_get_temp_dir().'/workout-membership-'.bin2hex(random_bytes(8));mkdir($dir,0700);
try{
 $a=$dir.'/a.json';$b=$dir.'/b.json';
 check(workout_membership_read($a)===null,'new accounts unconfigured');
 $revision=workout_membership_revision(null);
 workout_membership_save($a,$cfg,$revision);
 check(workout_membership_read($a)===$valid,'round trip');
 check(workout_membership_read($b)===null,'separate users');
 try {workout_membership_save($a,array_replace($cfg,['monthly_cents'=>3500]),$revision);throw new RuntimeException('Stale write accepted.');}
 catch(WorkoutEditConflict $e){}
 check(workout_membership_read($a)===$valid,'stale write did not change membership');
}finally{foreach(glob($dir.'/*') as $f)unlink($f);rmdir($dir);}
echo "Passed membership validation, payment ordering, storage round trip, isolation and stale-write protection.\n";
