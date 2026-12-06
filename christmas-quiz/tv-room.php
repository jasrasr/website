<?php
declare(strict_types=1);

use Jasr\Framework\JsonStore;

require_once __DIR__.'/../1-Framework/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit;
}

function roomId(mixed $value): bool
{
    return is_string($value) && preg_match('/\A[a-f0-9]{32}\z/', $value) === 1;
}

$path = __DIR__.'/storage/tv-rooms.json';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$now = time();
$serverTime = (int) floor(microtime(true) * 1000);

try {
    if ($method === 'GET') {
        $room = $_GET['room'] ?? null;
        if (!roomId($room)) respond(400, ['error' => 'Invalid TV link.']);
        $record = JsonStore::read($path)['records'][$room] ?? null;
        if (!$record || $record['expires'] <= $now || $record['mode'] !== ($_GET['mode'] ?? null)) {
            respond(404, ['error' => 'TV link expired or unavailable. Ask the host for a new link.']);
        }
        respond(200, [
            'state' => $record['state'],
            'revision' => $record['revision'],
            'serverTime' => $serverTime,
        ]);
    }

    if ($method !== 'POST') {
        header('Allow: GET, POST');
        respond(405, ['error' => 'Method not allowed.']);
    }
    if (($_SERVER['HTTP_X_QUIZ_TV'] ?? '') !== '1'
        || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site'
        || strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        respond(403, ['error' => 'Invalid TV request.']);
    }

    $raw = file_get_contents('php://input', false, null, 0, 1000001);
    if ($raw === false || strlen($raw) > 1000000) respond(413, ['error' => 'TV state is too large.']);
    $body = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
    $mode = $body['mode'] ?? null;
    if (!is_array($body) || !in_array($mode, ['classic', 'jeopardy'], true)) {
        respond(422, ['error' => 'Invalid game mode.']);
    }
    $action = $body['action'] ?? 'publish';
    if ($action === 'launch' || ($action === 'resume' && $mode === 'jeopardy')) {
        $resume = $action === 'resume';
        $local = $body['recovery'] ?? null;
        $room = $body['room'] ?? null;
        $setupKey = $body['setupKey'] ?? null;
        if (!roomId($room) || !is_string($setupKey) || !preg_match('/\A[a-f0-9]{64}\z/', $setupKey)) {
            respond(403, ['error' => 'Invalid private host link.']);
        }
        $hostKey = bin2hex(random_bytes(32));
        $rooms = JsonStore::update($path, static function (array $rooms) use ($room, $setupKey, $mode, $now, $hostKey, $resume, $local, $serverTime): array {
            $record = $rooms[$room] ?? null;
            if (!$record || $record['expires'] <= $now || $record['mode'] !== $mode
                || !isset($record['setupHash']) || !hash_equals($record['setupHash'], hash('sha256', $setupKey))) {
                throw new DomainException('Private host link expired or unavailable.');
            }
            if ($resume) {
                $state = $record['state'];
                $remaining = null;
                // Recover unsent moves only from the current writer, never from an older host.
                if (is_array($local) && is_string($local['hostKey'] ?? null)
                    && isset($record['hostHash']) && hash_equals($record['hostHash'], hash('sha256', $local['hostKey']))
                    && is_int($local['revision'] ?? null) && $local['revision'] > $record['revision']
                    && is_array($local['state'] ?? null) && !empty($local['state']['columns'])) {
                    $state = $local['state'];
                    $remaining = $local['timerMs'] ?? null;
                    $record['revision'] = $local['revision'];
                }
                if (!is_array($state) || empty($state['columns'])) {
                    throw new UnderflowException('No game progress yet. Choose Start saved game.');
                }
                if (($state['running'] ?? false) === true) {
                    $remaining = is_int($remaining) ? $remaining : ($state['deadline'] ?? $serverTime) - $serverTime;
                    $duration = ($state['active']['final'] ?? false)
                        ? ($state['finalSeconds'] ?? $state['seconds'] * 2) : $state['seconds'];
                    $state['remaining'] = (int) ceil(max(0, min($duration * 1000, $remaining)) / 1000);
                    $state['running'] = false;
                    $state['deadline'] = 0;
                }
                $record['state'] = $state;
            } else {
                $record['state'] = null;
            }
            $record['hostHash'] = hash('sha256', $hostKey);
            $record['revision']++;
            $rooms[$room] = $record;
            return $rooms;
        });
        respond(200, [
            'room' => $room,
            'hostKey' => $hostKey,
            'revision' => $rooms[$room]['revision'],
            'setup' => $rooms[$room]['setup'],
            'state' => $rooms[$room]['state'],
        ]);
    }

    $saved = $action === 'save';
    $setup = $body['setup'] ?? null;
    if ($saved) {
        if (!is_array($setup) || isset($body['room'])
            || ($mode === 'classic' && (empty($setup['round']) || !is_int($setup['duration'] ?? null)))
            || ($mode === 'jeopardy' && empty($setup['board']['columns']))) {
            respond(422, ['error' => 'Invalid game setup.']);
        }
        $state = null;
    } elseif ($action === 'publish' && array_key_exists('state', $body)
        && ($body['state'] === null || is_array($body['state']))) {
        $state = $body['state'];
    } else {
        respond(422, ['error' => 'Invalid TV state.']);
    }

    if (($state['running'] ?? false) === true) {
        $remaining = $body['timerMs'] ?? null;
        $timerLimit = $mode === 'jeopardy' && ($state['active']['final'] ?? false) === true ? 601000 : 301000;
        if (!is_int($remaining) || $remaining < 0 || $remaining > $timerLimit) {
            respond(422, ['error' => 'Invalid TV timer.']);
        }
        $state['deadline'] = $serverTime + $remaining;
    }

    if (!isset($body['room'])) {
        $room = bin2hex(random_bytes(16));
        $hostKey = bin2hex(random_bytes(32));
        JsonStore::update($path, static function (array $rooms) use ($room, $hostKey, $now, $mode, $state, $saved, $setup): array {
            $rooms = array_filter($rooms, static fn(array $record): bool => $record['expires'] > $now);
            if (count(array_filter($rooms, static fn(array $record): bool => isset($record['setupHash']) === $saved)) >= 32) throw new OverflowException();
            $rooms[$room] = [
                'mode' => $mode,
                'hostHash' => $saved ? null : hash('sha256', $hostKey),
                'expires' => $now + ($saved ? 30 * 86400 : 86400),
                'revision' => 0,
                'state' => $state,
            ];
            if ($saved) {
                $rooms[$room]['setupHash'] = hash('sha256', $hostKey);
                $rooms[$room]['setup'] = $setup;
            }
            return $rooms;
        });
        respond(201, ['room' => $room, $saved ? 'setupKey' : 'hostKey' => $hostKey]);
    }

    $room = $body['room'];
    $hostKey = $body['hostKey'] ?? null;
    $revision = $body['revision'] ?? null;
    if (!roomId($room) || !is_string($hostKey) || !preg_match('/\A[a-f0-9]{64}\z/', $hostKey)
        || !is_int($revision) || $revision < 1) {
        respond(403, ['error' => 'Host credentials required.']);
    }
    JsonStore::update($path, static function (array $rooms) use ($room, $hostKey, $now, $mode, $state, $revision): array {
        $record = $rooms[$room] ?? null;
        if (!$record || $record['expires'] <= $now
            || $record['mode'] !== $mode || !isset($record['hostHash']) || !hash_equals($record['hostHash'], hash('sha256', $hostKey))) {
            throw new DomainException();
        }
        if ($revision > $record['revision']) {
            $record['revision'] = $revision;
            $record['state'] = $state;
            $rooms[$room] = $record;
        }
        return $rooms;
    });
    respond(200, ['ok' => true]);
} catch (JsonException) {
    respond(400, ['error' => 'Invalid TV request.']);
} catch (DomainException $error) {
    respond(403, ['error' => $error->getMessage() ?: 'TV host access expired or moved to another device.']);
} catch (UnderflowException $error) {
    respond(409, ['error' => $error->getMessage()]);
} catch (OverflowException) {
    respond(503, ['error' => 'Shared TV sessions are busy. Try again later.']);
} catch (Throwable $e) {
    error_log('Christmas quiz TV: '.$e->getMessage());
    respond(500, ['error' => 'Shared TV is temporarily unavailable.']);
}
