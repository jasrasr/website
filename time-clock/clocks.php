<?php
/**
 * Filename   : clocks.php
 * Revision   : 1.0.0
 * Description: Clock registry for the time-clock kiosks: heartbeat, listing, naming and per-clock screen messages
 * Author     : Jason Lamb (with help from Claude Code CLI)
 * Created    : 2026-12-22
 * Modified   : 2026-12-22
 * Changelog  :
 * 1.0.0  initial release
 */

const MAX_CLOCKS      = 200;
const UNNAMED_TTL     = 7 * 86400; // unnamed entries (stray browsers) are dropped after this
const ONLINE_SECONDS  = 45;
const MIN_KEY_LENGTH  = 16;
const DATA_GUARD      = "<?php exit; ?>\n"; // stops the data file being read over HTTP

$dataFile   = __DIR__ . '/clocks-data.php';
$configFile = __DIR__ . '/clocks-config.local.php';

header('Content-Type: application/json');
header('Cache-Control: no-store');

function reply(array $body, int $status = 200): never {
    http_response_code($status);
    echo json_encode($body);
    exit;
}

function clean($value, int $max): string {
    if (!is_string($value)) return '';
    $value = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value) ?? '');
    preg_match('/^.{0,' . $max . '}/u', $value, $m);
    return $m[0] ?? '';
}

// Runs $change on the clock list while holding an exclusive lock.
function withClocks(string $file, callable $change) {
    $handle = fopen($file, 'c+');
    if (!$handle || !flock($handle, LOCK_EX)) reply(['error' => 'Storage unavailable'], 500);
    $raw    = stream_get_contents($handle);
    $clocks = $raw === '' ? [] : json_decode(substr($raw, strlen(DATA_GUARD)), true);
    if (!is_array($clocks)) reply(['error' => 'Clock data file is unreadable'], 500);

    $result = $change($clocks);

    rewind($handle);
    ftruncate($handle, 0);
    fwrite($handle, DATA_GUARD . json_encode($clocks, JSON_PRETTY_PRINT) . "\n");
    flock($handle, LOCK_UN);
    fclose($handle);
    return $result;
}

$action = $_GET['action'] ?? '';
$input  = json_decode((string) file_get_contents('php://input', false, null, 0, 4096), true);
$input  = is_array($input) ? $input : [];
$id     = strtoupper(clean($input['id'] ?? '', 32));
$validId = (bool) preg_match('/^[A-Z0-9-]{4,32}$/', $id);

// ── Heartbeat (kiosks, no key) ────────────────────────────────────────────
if ($action === 'heartbeat') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(['error' => 'Method not allowed'], 405);
    if (!$validId) reply(['error' => 'Invalid clock ID'], 400);

    reply(withClocks($dataFile, function (array &$clocks) use ($id, $input) {
        $now = time();
        foreach ($clocks as $key => $c) {
            if (($c['name'] ?? '') === '' && ($c['location'] ?? '') === '' && $now - $c['lastSeen'] > UNNAMED_TTL) {
                unset($clocks[$key]);
            }
        }
        if (!isset($clocks[$id])) {
            if (count($clocks) >= MAX_CLOCKS) return ['ok' => false, 'error' => 'Clock list is full'];
            $clocks[$id] = ['name' => '', 'location' => '', 'firstSeen' => $now, 'message' => null];
        }
        $c = &$clocks[$id];
        $c['lastSeen'] = $now;
        $c['publicIp'] = $_SERVER['REMOTE_ADDR'] ?? '';
        $c['host']     = clean($input['host'] ?? '', 64);
        $c['localIp']  = clean($input['ip'] ?? '', 45);
        $c['screen']   = clean($input['screen'] ?? '', 16);
        $c['agent']    = clean($_SERVER['HTTP_USER_AGENT'] ?? '', 200);

        $message = $c['message'] ?? null;
        if ($message && $message['expiresAt'] <= $now) {
            $message = $c['message'] = null;
        }
        if ($message && ($input['ack'] ?? '') === $message['id']) {
            $message['shownAt'] ??= $now;
            $c['message'] = $message;
        }
        return [
            'ok'      => true,
            'name'    => $c['name'],
            'message' => $message ? [
                'id'        => $message['id'],
                'text'      => $message['text'],
                'identify'  => $message['identify'],
                'remaining' => $message['expiresAt'] - $now,
            ] : null,
        ];
    }));
}

// ── Everything below needs the admin key ──────────────────────────────────
$config   = is_file($configFile) ? require $configFile : [];
$adminKey = (string) ($config['admin_key'] ?? '');
if (strlen($adminKey) < MIN_KEY_LENGTH) {
    reply(['error' => 'Clock portal is not set up. Create clocks-config.local.php on the server (see README).'], 503);
}
if (!hash_equals($adminKey, (string) ($_SERVER['HTTP_X_CLOCK_KEY'] ?? ''))) {
    sleep(1); // slow down guessing
    reply(['error' => 'Wrong admin key'], 401);
}

if ($action === 'list' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    reply(withClocks($dataFile, function (array &$clocks) {
        $now  = time();
        $list = [];
        foreach ($clocks as $clockId => $c) {
            $message = $c['message'] ?? null;
            if ($message && $message['expiresAt'] <= $now) $message = null;
            $list[] = [
                'id'       => (string) $clockId,
                'name'     => $c['name'],
                'location' => $c['location'],
                'online'   => $now - $c['lastSeen'] <= ONLINE_SECONDS,
                'age'      => $now - $c['lastSeen'],
                'lastSeen' => $c['lastSeen'],
                'publicIp' => $c['publicIp'],
                'localIp'  => $c['localIp'],
                'host'     => $c['host'],
                'screen'   => $c['screen'],
                'agent'    => $c['agent'],
                'message'  => $message,
            ];
        }
        return ['ok' => true, 'clocks' => $list];
    }));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(['error' => 'Method not allowed'], 405);
$all = $action === 'send' && ($input['id'] ?? '') === 'all';
if (!$all && !$validId) reply(['error' => 'Invalid clock ID'], 400);

$result = withClocks($dataFile, function (array &$clocks) use ($action, $input, $id, $all) {
    if (!$all && !isset($clocks[$id])) return ['error' => 'Clock not found'];

    switch ($action) {
        case 'rename':
            $clocks[$id]['name']     = clean($input['name'] ?? '', 60);
            $clocks[$id]['location'] = clean($input['location'] ?? '', 120);
            break;
        case 'send':
            $identify = !empty($input['identify']);
            $text     = clean($input['message'] ?? '', 200);
            if (!$identify && $text === '') return ['error' => 'Message is empty'];
            $duration = max(15, min(3600, (int) ($input['duration'] ?? 60)));
            $message  = [
                'id'        => bin2hex(random_bytes(6)),
                'text'      => $text,
                'identify'  => $identify,
                'expiresAt' => time() + $duration,
                'shownAt'   => null,
            ];
            foreach ($all ? array_keys($clocks) : [$id] as $target) {
                $clocks[$target]['message'] = $message;
            }
            break;
        case 'clear':
            $clocks[$id]['message'] = null;
            break;
        case 'remove':
            unset($clocks[$id]);
            break;
        default:
            return ['error' => 'Unknown action'];
    }
    return ['ok' => true];
});

reply($result, isset($result['error']) ? 400 : 200);
