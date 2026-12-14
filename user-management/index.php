<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
function e(string $value): string { return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function field(array $input, string $key): string { return is_string($input[$key] ?? null) ? $input[$key] : ''; }
$error = '';
$newCredentials = null;
$returnTo = '';
try {
    $auth = jasr_users_auth();
    $config = jasr_users_config();
    $directory = $auth->directory;
    $returnTo = $auth->safeReturnPath($_SERVER['REQUEST_METHOD'] === 'POST' ? field($_POST, 'return') : field($_GET, 'return'));
    $redirectTo = $auth->portal();
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!$auth->validCsrf($_POST['csrf'] ?? null)) { http_response_code(403); exit('Invalid form token. Reload the page.'); }
        // Reject nested/array values before passing any form data to typed domain methods.
        foreach ($_POST as $value) if (!is_string($value)) throw new InvalidArgumentException('Invalid form data.');
        $action = field($_POST, 'action');
        $user = $auth->user();
        if ($action === 'setup') {
            $key = (string)$config['setup_key'];
            if (strlen($key) < 32 || !hash_equals($key, field($_POST, 'setup_key'))) {
                http_response_code(403); throw new InvalidArgumentException('Setup key is incorrect or browser setup is disabled.');
            }
            if (field($_POST, 'password') !== field($_POST, 'confirm_password')) throw new InvalidArgumentException('Passwords do not match.');
            $directory->setup(field($_POST, 'username'), field($_POST, 'name'), field($_POST, 'password'));
        } elseif ($action === 'login') {
            if (!$auth->login(field($_POST, 'username'), field($_POST, 'password'), field($_POST, 'remember') === 'yes')) {
                http_response_code(401); throw new InvalidArgumentException('Sign-in failed. Check your credentials or wait 15 minutes if attempts were limited.');
            }
            $signedIn = $auth->user();
            if ($returnTo !== '' && is_array($signedIn) && empty($signedIn['mustChangePassword'])) $redirectTo = $returnTo;
        } elseif (in_array($action, ['approve-registration', 'reject-registration'], true) && $user) {
            $directory->reviewRegistration($user['id'], $user['version'], field($_POST, 'id'), $action === 'approve-registration');
        } elseif ($action === 'logout') {
            $auth->logout();
        } elseif ($action === 'change-password' && $user) {
            if (field($_POST, 'password') !== field($_POST, 'confirm_password')) throw new InvalidArgumentException('Passwords do not match.');
            $directory->changePassword($user['id'], $user['version'], field($_POST, 'current_password'), field($_POST, 'password'));
            $auth->logout(); // All browsers must sign in with the new password.
        } elseif ($action === 'project-sort' && $user && !$user['mustChangePassword']) {
            $sort = field($_POST, 'sort');
            if (!in_array($sort, ['most','az','za','recent'], true)) throw new InvalidArgumentException('Invalid project sort.');
            \Jasr\Framework\JsonStore::update($config['data_path'] . '/project-usage.json', static function (array $records) use ($user, $sort): array {
                $records[$user['id']]['sort'] = $sort;
                return $records;
            });
        } elseif ($action === 'open-project' && $user && !$user['mustChangePassword']) {
            $id = field($_POST, 'project');
            $project = $directory->read()['projects'][$id] ?? null;
            if (!$project || !$auth->can($id)) { http_response_code(403); throw new InvalidArgumentException('Project access denied.'); }
            $destination = $auth->safeReturnPath($project['path'] . ($id === 'debt-payoff' ? '?shared=1' : ''));
            if ($destination === '') throw new InvalidArgumentException('Invalid project destination.');
            try {
                \Jasr\Framework\JsonStore::update($config['data_path'] . '/project-usage.json', static function (array $records) use ($user, $id): array {
                    $entry = $records[$user['id']]['projects'][$id] ?? [];
                    $records[$user['id']]['projects'][$id] = ['count' => min(PHP_INT_MAX - 1, (int)($entry['count'] ?? 0)) + 1, 'last' => time()];
                    return $records;
                });
            } catch (Throwable $exception) { error_log('Project usage write failed: ' . $exception->getMessage()); }
            $redirectTo = $destination;
        } elseif ($action === 'profile' && $user) {
            $directory->updateProfile($user['id'], $user['version'], field($_POST, 'name'), field($_POST, 'email'));
        } elseif ($action === 'provision-requested' && $user && $user['admin'] && !$user['mustChangePassword']) {
            if (field($_POST, 'confirm_owner') !== 'yes') throw new InvalidArgumentException('Confirm that the jasrasr account belongs to Jason Lamb.');
            $newCredentials = $directory->provisionRequestedAccounts($user['id'], $user['version']);
        } elseif ($user && $user['admin'] && !$user['mustChangePassword']) {
            if ($action === 'grant' && ($_POST['role'] ?? '') === 'remove') $_POST['role'] = '';
            $directory->administer($user['id'], $user['version'], $action, $_POST);
        } else {
            http_response_code(403); throw new InvalidArgumentException('Access denied.');
        }
        if ($newCredentials === null) { header('Location: ' . $redirectTo, true, 303); exit; }
    }
    $state = $directory->read();
    $user = $auth->user();
} catch (InvalidArgumentException $exception) {
    if (http_response_code() < 400) http_response_code(400);
    $error = $exception->getMessage();
    $state = $directory->read();
    $user = $auth->user();
} catch (Throwable $exception) {
    error_log('User management: ' . $exception->getMessage());
    http_response_code(503);
    if (!empty($config['debug'] ?? false)) {
        exit('User management error: ' . e($exception->getMessage()) . '<br>Client IP: ' . e((string)($_SERVER['REMOTE_ADDR'] ?? 'unknown')));
    }
    exit('User management is unavailable. Check HTTPS, configuration, and private storage permissions.');
}
function form(string $action): void
{
    global $auth;
    echo '<form method="post" action="' . e($auth->portal()) . '"><input type="hidden" name="csrf" value="' . e($auth->csrf()) . '"><input type="hidden" name="action" value="' . e($action) . '">';
}
function passwordFields(): void
{
    echo '<label>New password <input type="password" name="password" minlength="12" maxlength="72" autocomplete="new-password" required></label><label>Confirm password <input type="password" name="confirm_password" minlength="12" maxlength="72" autocomplete="new-password" required></label>';
}
function roleFields(array $account): void
{
    echo '<label>Account role <select name="account_role">';
    foreach (['user' => 'User', 'admin' => 'Admin', 'super_admin' => 'Super Admin'] as $value => $label) {
        echo '<option value="' . $value . '"' . (($account['role'] ?? 'user') === $value ? ' selected' : '') . '>' . $label . '</option>';
    }
    echo '</select></label>';
    if (empty($account['demo'])) {
        echo '<label class="check"><input type="checkbox" name="all_projects"' . (!empty($account['allProjects']) ? ' checked' : '') . '> Access every registered project (including future projects)</label>';
        echo '<label class="check"><input type="checkbox" name="directory_admin"' . (!empty($account['directoryAdmin']) ? ' checked' : '') . '> Manage central accounts and grants (requires Super Admin + all-project access)</label>';
    } else echo '<p>Demo account: explicit project grants only; central directory management is unavailable.</p>';
}
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>User Management · JASR</title><link rel="stylesheet" href="<?= e($auth->portal()) ?>style.css"></head><body><main>
<header><p class="eyebrow">JASR · Shared accounts</p><h1>User Management</h1><p>One account. Access to the projects you need.</p></header>
<?php if ($error !== ''): ?><p class="notice" role="alert"><?= e($error) ?></p><?php endif ?>
<?php if ($newCredentials !== null): ?><section><h2>Requested accounts provisioned</h2><p>Copy these randomly generated temporary passwords now. They are shown only in this response and must be changed on first login. Existing passwords were not reset. If your own account changed, sign in again.</p><?php if (!$newCredentials): ?><p>No new passwords were generated; the accounts already exist.</p><?php endif ?><?php foreach ($newCredentials as $credential): ?><p><strong><?= e($credential['username']) ?></strong>: <code><?= e($credential['password']) ?></code></p><?php endforeach ?></section><?php endif ?>
<?php if (!$state['users']): ?>
<section><h2>Create the first administrator</h2>
<?php if (strlen((string)$config['setup_key']) >= 32): ?>
<p>Use the private setup key configured on your server. This form closes after the first account is created.</p>
<?php form('setup'); ?><label>Setup key <input type="password" name="setup_key" autocomplete="off" required></label><label>Username <input name="username" autocomplete="username" required></label><label>Display name <input name="name" required></label><?php passwordFields(); ?><button>Create administrator</button></form>
<?php else: ?><p>Browser setup is disabled. Set a private setup key in <code>config.local.php</code> or run the CLI setup described in the README.</p><?php endif ?></section>
<?php elseif (!$user): ?>
<section class="compact"><h2>Sign in</h2><p><a href="<?= e($auth->portal()) ?>register.php">Add new user — request an account</a></p><?php form('login'); ?><input type="hidden" name="return" value="<?= e($returnTo) ?>"><label>Username <input name="username" autocomplete="username" maxlength="64" required></label><label>Password <input type="password" name="password" autocomplete="current-password" maxlength="72" required></label><label class="check"><input type="checkbox" name="remember" value="yes" checked> Stay signed in for 7 days on this browser</label><p class="muted">Recommended for your personal phone or computer. Uncheck on a shared device; unchecked sessions expire after 30 minutes of inactivity.</p><button>Sign in</button></form><p>Need a password reset? Ask your site administrator.</p></section>
<?php else: ?>
<div class="account"><p>Signed in as <strong><?= e($user['name']) ?></strong></p><?php form('logout'); ?><button class="secondary">Sign out of all connected projects in this browser</button></form></div>
<?php if ($user['mustChangePassword']): ?><p class="notice">Change your temporary password before opening a project or managing users.</p><?php else: ?>
<section><h2>Your projects</h2>
<?php
$usage = [];
try { $usage = \Jasr\Framework\JsonStore::read($config['data_path'] . '/project-usage.json')['records'][$user['id']] ?? []; }
catch (Throwable $exception) { error_log('Project usage read failed: ' . $exception->getMessage()); }
$sort = $usage['sort'] ?? 'most';
$stats = $usage['projects'] ?? [];
$visible = array_filter($state['projects'], static fn($id) => $auth->can((string)$id), ARRAY_FILTER_USE_KEY);
uksort($visible, static function ($a, $b) use ($visible, $stats, $sort): int {
    $alpha = strnatcasecmp($visible[$a]['name'], $visible[$b]['name']) ?: strcmp((string)$a, (string)$b);
    return match ($sort) {
        'za' => -$alpha,
        'recent' => ((int)($stats[$b]['last'] ?? 0) <=> (int)($stats[$a]['last'] ?? 0)) ?: $alpha,
        'most' => ((int)($stats[$b]['count'] ?? 0) <=> (int)($stats[$a]['count'] ?? 0)) ?: $alpha,
        default => $alpha,
    };
});
?>
<?php form('project-sort'); ?><label>Sort projects <select name="sort"><?php foreach (['most'=>'Most used','recent'=>'Recently opened','az'=>'Name (A–Z)','za'=>'Name (Z–A)'] as $key => $label): ?><option value="<?= e($key) ?>"<?= $sort === $key ? ' selected' : '' ?>><?= e($label) ?></option><?php endforeach ?></select></label><button class="secondary">Apply sort</button></form>
<div class="projects"><?php foreach ($visible as $id => $project): ?>
<?php form('open-project'); ?><input type="hidden" name="project" value="<?= e((string)$id) ?>"><button class="project project-launch" type="submit"><strong><?= e($project['name']) ?></strong><span><?= e(\Jasr\Users\Permissions::projectRole($user, $id) ?? '') ?></span><span><?= (int)($stats[$id]['count'] ?? 0) ?> opens · <?= !empty($stats[$id]['last']) ? e(gmdate('Y-m-d H:i', (int)$stats[$id]['last']) . ' UTC') : 'Never opened' ?></span></button></form>
<?php endforeach ?></div><p class="muted">Counts reflect launches from this portal only. An administrator grants access here. Each project must also install the server-side integration to enforce it.</p></section>
<section><h2>Your shared profile</h2><p>This identity is available to every integrated project you can access. It does not automatically link existing project data.</p><?php form('profile'); ?><label>Username <input value="<?= e($user['username']) ?>" disabled></label><label>Display name <input name="name" value="<?= e($user['name']) ?>" maxlength="120" required></label><label>Contact email (optional) <input type="email" name="email" value="<?= e($user['email']) ?>" maxlength="254"></label><button>Save profile</button></form></section>
<?php endif ?>
<section><h2>Change password</h2><p>Changing your password signs out every browser. Use 12–72 bytes.</p><?php form('change-password'); ?><label>Current password <input type="password" name="current_password" autocomplete="current-password" required></label><?php passwordFields(); ?><button>Change password and sign out</button></form></section>
<?php if ($user['admin'] && !$user['mustChangePassword']): ?>
<section><h2>Link existing project accounts</h2><p>Preview and validate account mappings before enabling shared login. Existing data stays in place.</p><p><a href="<?= e($auth->portal()) ?>links.php">Link a Finances account</a> · <a href="<?= e($auth->portal()) ?>links.php?project=debt-payoff">Link a Debt Payoff account</a></p></section>
<?php if ($user['username'] === 'jasrasr'): ?><section><h2>Pending new users</h2><p>Approval creates a regular user with no project grants. Assign project access separately.</p><?php if (empty($state['registrations'])): ?><p>No pending requests.</p><?php endif ?><?php foreach ($state['registrations'] ?? [] as $id => $request): ?><article><h3><?= e($request['user']['name']) ?></h3><p><?= e($request['user']['username']) ?> · <?= e($request['user']['email']) ?> (unverified email)</p><?php foreach (['approve-registration' => 'Approve', 'reject-registration' => 'Reject'] as $action => $label): form($action); ?><input type="hidden" name="id" value="<?= e($id) ?>"><button><?= e($label) ?></button></form><?php endforeach ?></article><?php endforeach ?></section><?php endif ?>
<section><h2>Jason and demo accounts</h2><p>Provision <strong>jasrasr</strong> (Jason Lamb) as Super Admin with all-project access and central directory management. Provision <strong>demo-user</strong>, <strong>demo-admin</strong>, and <strong>demo-super-admin</strong> with their respective roles and no project access initially. Grant demos access only to projects with isolated demo data.</p><p>An existing jasrasr identity keeps its ID/password and receives the requested permissions. Existing demo accounts are left unchanged; an unrelated account using a demo name blocks provisioning.</p><?php form('provision-requested'); ?><label class="check"><input type="checkbox" name="confirm_owner" value="yes" required> I verified that the existing jasrasr account, if any, belongs to Jason Lamb.</label><button>Provision requested accounts</button></form></section>
<section><h2>Register a project</h2><p>Register its URL, then add the framework guard to its PHP routes. This does not migrate an existing app automatically.</p><?php form('save-project'); ?><label>Project ID <input name="project" placeholder="mpg" pattern="[a-z0-9][a-z0-9_-]{0,63}" required></label><label>Display name <input name="name" placeholder="Fuel log" maxlength="120" required></label><label>Project path <input name="path" placeholder="/mpg/" required></label><button>Save project</button></form><ul><?php foreach ($state['projects'] as $id => $p): ?><li><code><?= e($id) ?></code> — <?= e($p['name']) ?> (<?= e($p['path']) ?>)</li><?php endforeach ?></ul></section>
<section><h2>Add a user</h2><?php form('create-user'); ?><label>Username <input name="username" autocomplete="off" pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}" required></label><label>Display name <input name="name" maxlength="120" required></label><label>Temporary password <input type="password" name="password" minlength="12" maxlength="72" autocomplete="new-password" required></label><?php roleFields([]); ?><button>Create user</button></form></section>
<section><h2>Accounts and access</h2><p>Actual account or permission changes revoke all of the affected user’s sessions. Saving unchanged settings does not sign that user out. If you change your own permissions, sign in again. Disabled accounts retain their ID and data associations.</p>
<?php foreach ($state['users'] as $managed): ?>
<article><h3><?= e($managed['name']) ?> <small>@<?= e($managed['username']) ?></small></h3><p><?= $managed['active'] ? 'Active' : 'Disabled' ?> · <?= e($managed['role']) ?><?= $managed['allProjects'] ? ' · All projects' : ' · Selected projects' ?><?= $managed['admin'] ? ' · Directory manager' : '' ?><?= $managed['demo'] ? ' · Demo' : '' ?><?= $managed['mustChangePassword'] ? ' · Password change required' : '' ?></p>
<?php form('save-user'); ?><input type="hidden" name="id" value="<?= e($managed['id']) ?>"><label class="check"><input type="checkbox" name="active" <?= $managed['active'] ? 'checked' : '' ?>> Active</label><?php roleFields($managed); ?><button>Save account</button></form>
<?php form('grant'); ?><input type="hidden" name="id" value="<?= e($managed['id']) ?>"><label>Project <select name="project" required><option value="">Choose a project</option><?php foreach ($state['projects'] as $id => $p): ?><option value="<?= e($id) ?>"><?= e($p['name']) ?> — <?= e($managed['projects'][$id] ?? 'No access') ?></option><?php endforeach ?></select></label><label>Access <select name="role" required><option value="" disabled selected>Choose an access action</option><option value="remove">Remove explicit grant</option><option value="viewer">Viewer</option><option value="member">Member</option><option value="admin">Project admin</option><option value="super_admin">Project super admin</option></select></label><button>Save access</button></form>
<details><summary>Reset password</summary><?php form('reset-password'); ?><input type="hidden" name="id" value="<?= e($managed['id']) ?>"><label>Temporary password <input type="password" name="password" minlength="12" maxlength="72" autocomplete="new-password" required></label><button>Reset password and revoke sessions</button></form></details></article>
<?php endforeach ?></section>
<?php endif; endif ?>
<footer>User Management · v1.5.0</footer></main></body></html>

