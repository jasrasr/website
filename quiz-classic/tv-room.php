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

function savedRoom(array $rooms, string $room, string $setupKey, string $mode, int $now): array
{
    $record = $rooms[$room] ?? null;
    if (!$record || $record['expires'] <= $now || $record['mode'] !== $mode
        || !isset($record['setupHash']) || !hash_equals($record['setupHash'], hash('sha256', $setupKey))) {
        throw new DomainException('Private host link expired or unavailable.');
    }
    return $record;
}

function editedBoard(array $board, array $edits): array
{
    foreach ($edits as $edit) {
        if (array_key_exists('theme', $edit)) {
            if (!in_array($edit['theme'], ['year-round', 'christmas'], true)) {
                throw new InvalidArgumentException('Choose a valid theme.');
            }
            $board['theme'] = $edit['theme'];
            continue;
        }
        $column = $edit['column'] ?? null;
        if (array_key_exists('title', $edit)) {
            $title = $edit['title'];
            if (!is_int($column) || !isset($board['columns'][$column]) || !is_string($title)
                || trim($title) === '' || strlen($title) > 240) {
                throw new InvalidArgumentException('Enter a column title with up to 60 characters.');
            }
            $board['columns'][$column]['title'] = trim($title);
            continue;
        }
        $row = $edit['row'] ?? null;
        if (($edit['final'] ?? false) === true && isset($board['finalTile']['q'])) {
            $question = &$board['finalTile']['q'];
        } elseif (is_int($column) && is_int($row) && isset($board['columns'][$column]['tiles'][$row]['q'])) {
            $question = &$board['columns'][$column]['tiles'][$row]['q'];
        } else {
            throw new InvalidArgumentException('That clue is no longer on the saved board.');
        }
        $answer = $edit['answer'] ?? null;
        $note = $edit['note'] ?? null;
        $prompt = $edit['question'] ?? null;
        if (!is_string($answer) || trim($answer) === '' || strlen($answer) > 4000
            || !is_string($note) || strlen($note) > 4000
            || ($question['id'] >= 0 && (!is_string($prompt) || trim($prompt) === '' || strlen($prompt) > 4000))) {
            throw new InvalidArgumentException('Enter a question and answer of up to 4,000 bytes each.');
        }
        if ($question['id'] < 0) {
            $question['pictureAnswer'] = trim($answer);
            $question['pictureNote'] = trim($note);
        } else {
            $question['question'] = trim($prompt);
            $question['answers'][$question['correct']] = trim($answer);
            $question['explanation'] = trim($note);
        }
        unset($question);
    }
    return $board;
}

$path = __DIR__.'/../christmas-quiz/storage/tv-rooms.json';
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
            'theme' => $record['state']['theme'] ?? $record['theme'] ?? 'year-round',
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
    if ($mode === 'jeopardy' && in_array($action, ['inspect-setup', 'edit-setup'], true)) {
        $room = $body['room'] ?? null;
        $setupKey = $body['setupKey'] ?? null;
        if (!roomId($room) || !is_string($setupKey) || !preg_match('/\A[a-f0-9]{64}\z/', $setupKey)) {
            respond(403, ['error' => 'Invalid private host link.']);
        }
        if ($action === 'inspect-setup') {
            $record = savedRoom(JsonStore::read($path)['records'], $room, $setupKey, $mode, $now);
            respond(200, ['setup' => $record['setup'], 'revision' => $record['revision']]);
        }
        $edits = $body['edits'] ?? null;
        $expected = $body['revision'] ?? null;
        $hostKey = $body['hostKey'] ?? null;
        if (!is_array($edits) || !array_is_list($edits) || !$edits || count($edits) > 44
            || array_filter($edits, static fn($edit) => !is_array($edit)) || !is_int($expected)) {
            respond(422, ['error' => 'Invalid board changes.']);
        }
        $newHostKey = bin2hex(random_bytes(32));
        $rooms = JsonStore::update($path, static function (array $rooms) use ($room, $setupKey, $mode, $now, $edits, $expected, $hostKey, $newHostKey): array {
            $record = savedRoom($rooms, $room, $setupKey, $mode, $now);
            if ($record['revision'] !== $expected) {
                throw new UnderflowException('The game changed. Close and reopen the editor to load the latest board.');
            }
            if ($record['state'] !== null) {
                if (!is_string($hostKey) || !isset($record['hostHash']) || !hash_equals($record['hostHash'], hash('sha256', $hostKey))) {
                    throw new UnderflowException('Resume the game from this device before editing its active board.');
                }
                if (!empty($record['state']['active'])) {
                    throw new UnderflowException('Return to the board before editing.');
                }
                $record['state'] = editedBoard($record['state'], $edits);
                $record['hostHash'] = hash('sha256', $newHostKey);
            }
            $record['setup']['board'] = editedBoard($record['setup']['board'], $edits);
            if (isset($record['setup']['board']['theme'])) {
                $record['theme'] = $record['setup']['theme'] = $record['setup']['board']['theme'];
            }
            $record['revision']++;
            $rooms[$room] = $record;
            return $rooms;
        });
        $record = $rooms[$room];
        respond(200, [
            'setup' => $record['setup'],
            'state' => $record['state'],
            'revision' => $record['revision'],
            'room' => $room,
            'hostKey' => $record['state'] === null ? null : $newHostKey,
        ]);
    }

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
            $record = savedRoom($rooms, $room, $setupKey, $mode, $now);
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

    $theme = ($setup['theme'] ?? $body['theme'] ?? null) === 'christmas' ? 'christmas' : 'year-round';
    if (!isset($body['room'])) {
        $room = bin2hex(random_bytes(16));
        $hostKey = bin2hex(random_bytes(32));
        JsonStore::update($path, static function (array $rooms) use ($room, $hostKey, $now, $mode, $state, $saved, $setup, $theme): array {
            $rooms = array_filter($rooms, static fn(array $record): bool => $record['expires'] > $now);
            if (count(array_filter($rooms, static fn(array $record): bool => isset($record['setupHash']) === $saved)) >= 32) throw new OverflowException();
            $rooms[$room] = [
                'mode' => $mode,
                'hostHash' => $saved ? null : hash('sha256', $hostKey),
                'expires' => $now + ($saved ? 30 * 86400 : 86400),
                'revision' => 0,
                'theme' => $theme,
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
    JsonStore::update($path, static function (array $rooms) use ($room, $hostKey, $now, $mode, $state, $revision, $theme): array {
        $record = $rooms[$room] ?? null;
        if (!$record || $record['expires'] <= $now
            || $record['mode'] !== $mode || !isset($record['hostHash']) || !hash_equals($record['hostHash'], hash('sha256', $hostKey))) {
            throw new DomainException();
        }
        if ($revision > $record['revision']) {
            $record['revision'] = $revision;
            $record['state'] = $state;
            $record['theme'] = $theme;
            $rooms[$room] = $record;
        }
        return $rooms;
    });
    respond(200, ['ok' => true]);
} catch (JsonException) {
    respond(400, ['error' => 'Invalid TV request.']);
} catch (DomainException $error) {
    respond(403, ['error' => $error->getMessage() ?: 'TV host access expired or moved to another device.']);
} catch (InvalidArgumentException $error) {
    respond(422, ['error' => $error->getMessage()]);
} catch (UnderflowException $error) {
    respond(409, ['error' => $error->getMessage()]);
} catch (OverflowException) {
    respond(503, ['error' => 'Shared TV sessions are busy. Try again later.']);
} catch (Throwable $e) {
    error_log('Christmas quiz TV: '.$e->getMessage());
    respond(500, ['error' => 'Shared TV is temporarily unavailable.']);
}
