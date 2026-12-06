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
    if (!is_array($body) || !in_array($mode, ['classic', 'jeopardy'], true) || !array_key_exists('state', $body)
        || ($body['state'] !== null && !is_array($body['state']))) {
        respond(422, ['error' => 'Invalid TV state.']);
    }

    $state = $body['state'];
    if (($state['running'] ?? false) === true) {
        $remaining = $body['timerMs'] ?? null;
        if (!is_int($remaining) || $remaining < 0 || $remaining > 301000) {
            respond(422, ['error' => 'Invalid TV timer.']);
        }
        $state['deadline'] = $serverTime + $remaining;
    }

    if (!isset($body['room'])) {
        $room = bin2hex(random_bytes(16));
        $hostKey = bin2hex(random_bytes(32));
        JsonStore::update($path, static function (array $rooms) use ($room, $hostKey, $now, $mode, $state): array {
            $rooms = array_filter($rooms, static fn(array $record): bool => $record['expires'] > $now);
            if (count($rooms) >= 32) throw new OverflowException();
            $rooms[$room] = [
                'mode' => $mode,
                'hostHash' => hash('sha256', $hostKey),
                'expires' => $now + 86400,
                'revision' => 0,
                'state' => $state,
            ];
            return $rooms;
        });
        respond(201, ['room' => $room, 'hostKey' => $hostKey]);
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
            || $record['mode'] !== $mode || !hash_equals($record['hostHash'], hash('sha256', $hostKey))) {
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
} catch (DomainException) {
    respond(403, ['error' => 'TV link expired or unavailable. Create a new link.']);
} catch (OverflowException) {
    respond(503, ['error' => 'Shared TV sessions are busy. Try again later.']);
} catch (Throwable $e) {
    error_log('Christmas quiz TV: '.$e->getMessage());
    respond(500, ['error' => 'Shared TV is temporarily unavailable.']);
}
