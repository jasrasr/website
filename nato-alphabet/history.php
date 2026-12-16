<?php
/*
File Name     : nato-alphabet/history.php
Author        : Jason Lamb (with help from ChatGPT)
Description   : Read and save private NATO converter session history.
Revision      : 1.0.0
Created Date  : 2026-12-16
Modified Date : 2026-12-16
Changelog     :
  Rev 1.0.0 - Add session-scoped JSON history with atomic writes.
*/
declare(strict_types=1);

use Jasr\Framework\JsonStore;
use Jasr\Framework\Response;

ini_set('display_errors', '0');
require_once dirname(__DIR__) . '/1-Framework/bootstrap.php';

const HISTORY_TTL = 86400;
const MAX_HISTORY_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = 32768;
const MAX_SESSION_ENTRIES = 100;

header('Cache-Control: private, no-store, max-age=0');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method !== 'GET' && $method !== 'POST') {
    header('Allow: GET, POST');
    Response::json(405, 'Use GET or POST.');
}

$token = $_SERVER['HTTP_X_NATO_SESSION'] ?? '';
if (preg_match('/\A[a-f0-9]{64}\z/', $token) !== 1) {
    Response::json(400, 'A valid converter session is required.');
}

$key = hash('sha256', $token);
$path = __DIR__ . '/storage/history.json';
$now = time();
$cutoff = $now - HISTORY_TTL;

try {
    if ($method === 'GET') {
        $session = JsonStore::read($path)['records'][$key] ?? [];
        $entries = ($session['lastSaved'] ?? 0) > $cutoff ? array_values($session['entries']) : [];
        Response::json(200, 'Session history loaded.', ['entries' => $entries]);
    }

    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0]));
    if ($contentType !== 'application/json') {
        Response::json(415, 'Send a JSON conversion entry.');
    }
    $body = file_get_contents('php://input', false, null, 0, MAX_REQUEST_BYTES + 1);
    if ($body === false || strlen($body) > MAX_REQUEST_BYTES) {
        Response::json(413, 'This conversion is too large to save.');
    }

    try {
        $payload = json_decode($body, true, 4, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        Response::json(400, 'The conversion entry was not valid JSON.');
    }

    $id = $payload['id'] ?? null;
    $input = $payload['input'] ?? null;
    $output = $payload['output'] ?? null;
    $savedAt = $payload['savedAt'] ?? null;
    if (!is_string($id) || preg_match('/\A[a-f0-9]{32}\z/', $id) !== 1
        || !is_string($input) || trim($input) === '' || strlen($input) > 2048
        || !is_string($output) || $output === '' || strlen($output) > 20000
        || !is_string($savedAt) || preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\z/', $savedAt) !== 1
    ) {
        Response::json(422, 'The conversion entry could not be saved.');
    }

    $entry = compact('id', 'input', 'output', 'savedAt');
    JsonStore::update($path, static function (array $sessions) use ($entry, $key, $now, $cutoff): array {
        $sessions = array_filter($sessions, static fn(array $session): bool => $session['lastSaved'] > $cutoff);
        $entries = $sessions[$key]['entries'] ?? [];
        $entries[$entry['id']] ??= $entry;
        uasort($entries, static fn(array $a, array $b): int => strcmp($a['savedAt'], $b['savedAt']));
        $sessions[$key] = [
            'lastSaved' => $now,
            'entries' => array_slice($entries, -MAX_SESSION_ENTRIES, null, true),
        ];
        if (strlen(json_encode($sessions, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES)) > MAX_HISTORY_BYTES) {
            throw new OverflowException('History storage is full.');
        }
        return $sessions;
    });

    Response::json(200, 'Conversion saved.');
} catch (Throwable) {
    Response::json(503, 'Server history is temporarily unavailable.');
}
