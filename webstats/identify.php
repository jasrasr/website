<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$message = '';
$identified = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $password = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
    if (password_verify($password, config()['password_hash'])) {
        issue_known_device_cookie();
        $identified = true;
    } else {
        $message = 'The password was not accepted.';
    }
}
?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Identify this browser</title>
<style>body{font:16px system-ui,sans-serif;max-width: thirtyrem;max-width:30rem;margin:15vh auto;padding:1rem;background:#f6f7f9;color:#17202a}main{background:white;padding:2rem;border:1px solid #d9dee5;border-radius:12px}input,button{font:inherit;padding:.7rem;margin-top:.5rem;width:100%;box-sizing:border-box}button{cursor:pointer}p{line-height:1.5}</style></head>
<body><main><h1>Identify this browser</h1>
<?php if ($identified): ?><p>This browser is now marked as your known device for Webstats.</p><p>You can close this page.</p>
<?php else: ?><p>Enter the Webstats administrator password to mark this browser as “me”.</p>
<?php if ($message): ?><p role="alert"><?= e($message) ?></p><?php endif; ?>
<form method="post" autocomplete="off"><label for="password">Password</label><input id="password" name="password" type="password" required autofocus><button type="submit">Remember this browser</button></form><?php endif; ?>
</main></body></html>
