<?php
/*
    License Plate Photo Logger
    Revision: 1.2.34
    Description: Delete-password verification and content-based image upload validation.
*/

declare(strict_types=1);

// Returns null when the password is correct, otherwise the message to show.
// Fails closed: with no hash configured, nothing can be deleted.
// Each wrong password locks that IP address out for twice as long as the last: 1s, 2s, 4s, 8s...
// Attempts made while locked out are refused without checking the password. A correct one resets.
function deletePasswordError(mixed $password, ?int $now = null, ?int &$retryAfter = null): ?string
{
    $hash = defined('DELETE_PASSWORD_HASH') ? (string)constant('DELETE_PASSWORD_HASH') : '';
    if ($hash === '') {
        return 'Deleting is disabled until DELETE_PASSWORD_HASH is set in secrets.php.';
    }

    // The exclusive lock is held across the check so parallel requests cannot slip past the lockout.
    $handle = @fopen(DATA_DIR . '/delete-attempts.json', 'c+');
    if ($handle === false || !flock($handle, LOCK_EX)) {
        return 'Deleting is unavailable: the attempt log in data/ is not writable.';
    }

    try {
        $now ??= time();
        $attempts = json_decode((string)stream_get_contents($handle), true);
        $attempts = is_array($attempts) ? $attempts : [];
        $client = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');

        $wait = (int)($attempts[$client]['locked_until'] ?? 0) - $now;
        if ($wait > 0) {
            $retryAfter = $wait;
            return 'Too many wrong passwords. Try again in ' . formatWait($wait) . '.';
        }

        if (is_string($password) && $password !== '' && password_verify($password, $hash)) {
            unset($attempts[$client]);
            $error = null;
        } else {
            $failures = (int)($attempts[$client]['failures'] ?? 0) + 1;
            $delay = 2 ** min($failures - 1, 30); // exponent capped only to keep the number an integer
            $retryAfter = $delay;
            $attempts[$client] = ['failures' => $failures, 'locked_until' => $now + $delay];
            $error = 'Incorrect delete password. Try again in ' . formatWait($delay) . '.';
        }

        ftruncate($handle, 0);
        rewind($handle);
        fwrite($handle, (string)json_encode($attempts, JSON_PRETTY_PRINT));
        return $error;
    } finally {
        fclose($handle); // also releases the lock
    }
}

function formatWait(int $seconds): string
{
    if ($seconds < 60) {
        return $seconds . 's';
    }
    if ($seconds < 3600) {
        return intdiv($seconds, 60) . 'm ' . ($seconds % 60) . 's';
    }
    return intdiv($seconds, 3600) . 'h ' . intdiv($seconds % 3600, 60) . 'm';
}

// Identifies an image from the file's own bytes, never from the client-supplied name or type.
// Returns ['mime' => ..., 'extension' => ...] or null when the file is not an accepted image.
function detectImageType(string $path): ?array
{
    $header = (string)@file_get_contents($path, false, null, 0, 12);

    // HEIC/HEIF: getimagesize() cannot read these before PHP 8.5, so check the ISO "ftyp" brand.
    if (substr($header, 4, 4) === 'ftyp') {
        $brand = substr($header, 8, 4);
        if (in_array($brand, ['heic', 'heix', 'hevc', 'hevx'], true)) {
            return ['mime' => 'image/heic', 'extension' => 'heic'];
        }
        if (in_array($brand, ['mif1', 'msf1', 'heif'], true)) {
            return ['mime' => 'image/heif', 'extension' => 'heif'];
        }
        return null;
    }

    $info = @getimagesize($path);
    if ($info === false || $info[0] < 1 || $info[1] < 1) {
        return null;
    }

    return match ($info[2]) {
        IMAGETYPE_JPEG => ['mime' => 'image/jpeg', 'extension' => 'jpg'],
        IMAGETYPE_PNG => ['mime' => 'image/png', 'extension' => 'png'],
        IMAGETYPE_WEBP => ['mime' => 'image/webp', 'extension' => 'webp'],
        default => null,
    };
}
