<?php
/* File Name: demo.php
Author: Jason Lamb (with help from ChatGPT)
Description: Explicitly enabled, public synthetic Workout Tracker demonstration.
Revision: 1.0.0 | Created/modified 2026-12-18 */
declare(strict_types=1);
require_once __DIR__.'/demo-session.php';
header('Cache-Control: private, no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
function workout_demo_response(int $status,string $message): never {
    http_response_code($status);
    if (isset($_GET['api'])) {header('Content-Type: application/json');echo json_encode(['error'=>$message],JSON_THROW_ON_ERROR);}
    else {header('Content-Type: text/plain; charset=utf-8');echo $message;}
    exit;
}
if (!workout_demo_enabled()) workout_demo_response(404,'The public Workout Tracker demo is not enabled.');
if (isset($_GET['photo'])) workout_demo_response(404,'Photos are not available in the demo.');
if (!in_array($_SERVER['REQUEST_METHOD'],['GET','POST'],true)) workout_demo_response(405,'Method not allowed.');
if ((int)($_SERVER['CONTENT_LENGTH']??0)>200000) workout_demo_response(413,'Demo requests are limited to 200 KB.');
// Cross-site login/reset requests must not create or replace demo sessions.
if ($_SERVER['REQUEST_METHOD']==='POST'&&in_array($_SERVER['HTTP_SEC_FETCH_SITE']??'',['cross-site','same-site'],true))
    workout_demo_response(403,'Open the demo directly before submitting a request.');
require_once dirname(__DIR__).'/1-Framework/bootstrap.php';
require_once __DIR__.'/entries.php';
require_once __DIR__.'/measurements.php';
require_once __DIR__.'/photo.php';
require_once __DIR__.'/membership.php';
require_once __DIR__.'/visits.php';
require_once __DIR__.'/planner.php';
require_once __DIR__.'/dashboard.php';
require_once __DIR__.'/import.php';

function workout_demo_cookie(string $token,int $expires): void {
    // Exact demo route scope. The main project and User Management never receive this cookie.
    $script=$_SERVER['SCRIPT_NAME']??'';
    if (!is_string($script)||!preg_match('~^/[A-Za-z0-9_/.%-]*demo\.php$~D',$script)) throw new RuntimeException('Invalid demo route.');
    if (!setcookie(WORKOUT_DEMO_COOKIE,$token,['expires'=>$expires,'path'=>$script,'secure'=>true,'httponly'=>true,'samesite'=>'Strict']))
        throw new RuntimeException('Unable to set demo cookie.');
}
$demoRoot=__DIR__.'/storage/demo';
$fixture=__DIR__.'/fixtures/demo-seed.json';
$now=time();$error='';
try {
    $workoutDemoSession=workout_demo_open($demoRoot,$_COOKIE[WORKOUT_DEMO_COOKIE]??null,$now);
    $action=$_POST['action']??'';
    if ($_SERVER['REQUEST_METHOD']==='POST'&&!isset($_GET['api'])) {
        if ($action==='demo_login'&&$workoutDemoSession===null) {
            if (!workout_demo_authenticate($_POST['username']??null,$_POST['password']??null)) {
                $error='Use the public demonstration credentials shown below.';http_response_code(401);
            } else {
                $new=workout_demo_create($demoRoot,$fixture,$now);
                workout_demo_cookie($new['token'],$new['meta']['expires']);
                header('Location: demo.php',true,303);exit;
            }
        } elseif (in_array($action,['demo_reset','demo_logout'],true)&&$workoutDemoSession!==null) {
            $identity=new WorkoutDemoIdentity($workoutDemoSession);
            if (!$identity->validCsrf(is_string($_POST['csrf']??null)?$_POST['csrf']:null)) {
                workout_demo_unlock($workoutDemoSession['lock']);
                workout_demo_response(403,'Invalid demo session confirmation.');
            }
            workout_demo_revoke($workoutDemoSession);
            workout_demo_unlock($workoutDemoSession['lock']);$workoutDemoSession=null;
            workout_demo_cookie('',1);
            if ($action==='demo_reset') {
                $new=workout_demo_create($demoRoot,$fixture,$now);
                workout_demo_cookie($new['token'],$new['meta']['expires']);
            }
            header('Location: demo.php',true,303);exit;
        } elseif ($workoutDemoSession===null) workout_demo_response(401,'This demo session expired. Sign in again.');
        else {
            workout_demo_unlock($workoutDemoSession['lock']);
            workout_demo_response(400,'Unknown demo session action.');
        }
    }
    if ($workoutDemoSession!==null) {
        // All per-session file access is serialized, even between browser tabs.
        $sessionLock=$workoutDemoSession['lock'];
        register_shutdown_function(static function() use ($sessionLock):void {workout_demo_unlock($sessionLock);});
        define('WORKOUT_DEMO_MODE',true);
        require __DIR__.'/index.php';
        exit;
    }
    if (isset($_GET['api'])) workout_demo_response(401,'This demo session expired. Reopen demo.php and sign in.');
} catch (OverflowException $e) {
    workout_demo_response(429,'The demo is at capacity. Try again later.');
} catch (Throwable $e) {
    error_log('Workout demo session unavailable.');
    workout_demo_response(503,'The demo is temporarily unavailable.');
}
?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Workout Tracker · Demo</title><link rel="stylesheet" href="app.css?v=2.4.0"></head>
<body><main>
<header class="hero"><div><div class="eyebrow">Workout Tracker</div><h1>Try the demo.</h1><p class="subtitle">Explore six months of fictional workouts, visits, plans and membership costs in your own temporary session.</p></div></header>
<section class="panel"><h2>Demo sign-in</h2>
<p class="muted">Public credentials: <strong>Demo</strong> / <strong>demo</strong>. Your demo changes are isolated for 24 hours. Please do not enter real personal information. AI, photo uploads, offline mode and restore are disabled.</p>
<?php if ($error!==''): ?><p role="alert"><?= htmlspecialchars($error,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8') ?></p><?php endif; ?>
<form method="post" action="demo.php"><input type="hidden" name="action" value="demo_login">
<div class="field-grid"><label class="field"><span>Username</span><input name="username" value="Demo" autocomplete="off" required maxlength="20"></label>
<label class="field"><span>Password</span><input name="password" type="password" autocomplete="off" required maxlength="20"></label></div>
<button type="submit" class="primary">Open demo</button></form>
<p><a href="./">Go to my own Workout Tracker</a></p></section>
</main></body></html>
