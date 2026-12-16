<?php
declare(strict_types=1);

function fetchPage(string $url): array
{
    if (!extension_loaded('curl')) {
        throw new RuntimeException('URL inspection is unavailable. The server needs PHP cURL.');
    }

    $deadline = microtime(true) + 12;
    for ($hop = 0; $hop <= 4; $hop++) {
        $parts = parse_url($url);
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = strtolower($parts['host'] ?? '');
        $port = $scheme === 'https' ? 443 : 80;
        if (!filter_var($url, FILTER_VALIDATE_URL)
            || !in_array($scheme, ['http', 'https'], true)
            || !preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/D', $host)
            || isset($parts['user']) || isset($parts['pass'])
            || ($parts['port'] ?? $port) !== $port
            || preg_match('/[\x00-\x20\x7f\\\\]/', $url)) {
            throw new RuntimeException('Enter a public HTTP or HTTPS URL with a hostname and standard port.');
        }

        // Pin cURL to a verified address so DNS changes cannot alter the connection target.
        $records = @dns_get_record($host, DNS_A) ?: [];
        $address = null;
        foreach ($records as $record) {
            $ip = $record['ip'] ?? '';
            if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_GLOBAL_RANGE)
                || (int) explode('.', $ip, 2)[0] >= 224) {
                throw new RuntimeException('The hostname resolves to a non-public address.');
            }
            $address ??= $ip;
        }
        $remaining = (int) (($deadline - microtime(true)) * 1000);
        if ($address === null || $remaining <= 0) {
            throw new RuntimeException('The hostname could not be reached over public IPv4.');
        }

        $html = '';
        $limitReached = false;
        $handle = curl_init($url);
        curl_setopt_array($handle, [
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_RESOLVE => ["$host:$port:$address"],
            CURLOPT_PROXY => '',
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT_MS => min(3500, $remaining),
            CURLOPT_TIMEOUT_MS => $remaining,
            CURLOPT_USERAGENT => 'OpenGraphPreview/1.0',
            CURLOPT_ENCODING => '',
            CURLOPT_HTTPHEADER => ['Accept: text/html, application/xhtml+xml'],
            CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$html, &$limitReached): int {
                $remaining = 1024 * 1024 - strlen($html);
                $html .= substr($chunk, 0, $remaining);
                $limitReached = strlen($chunk) > $remaining;
                return $limitReached ? 0 : strlen($chunk);
            },
        ]);
        if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) {
            curl_setopt($handle, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
        }
        $success = curl_exec($handle);
        $status = curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $redirect = curl_getinfo($handle, CURLINFO_REDIRECT_URL);
        $type = curl_getinfo($handle, CURLINFO_CONTENT_TYPE) ?: '';
        unset($handle);

        if ($success === false && !$limitReached) {
            throw new RuntimeException('The page could not be fetched. It may be unavailable or block automated requests.');
        }
        if ($status >= 300 && $status < 400 && $redirect) {
            $url = $redirect;
            continue;
        }
        if ($status < 200 || $status >= 300) {
            throw new RuntimeException("The page returned HTTP $status.");
        }
        if (!preg_match('~^(?:text/html|application/xhtml\+xml)(?:\s*;|$)~i', $type)) {
            throw new RuntimeException('The URL did not return an HTML page.');
        }
        return [$url, $html, $limitReached];
    }

    throw new RuntimeException('The page redirected too many times.');
}

function previewMetadata(string $html): array
{
    $tags = [];
    $document = new DOMDocument();
    if ($html === '') {
        return [$tags, ''];
    }
    @$document->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    foreach ($document->getElementsByTagName('meta') as $meta) {
        $name = strtolower(trim($meta->getAttribute('property') ?: $meta->getAttribute('name')));
        $value = trim($meta->getAttribute('content'));
        if ($value !== '' && ($name === 'description' || preg_match('/^(og|twitter):[a-z0-9:_-]{1,60}$/D', $name))) {
            $tags[$name] ??= substr($value, 0, 4096);
            if (count($tags) >= 80) {
                break;
            }
        }
    }
    return [$tags, trim($document->getElementsByTagName('title')->item(0)?->textContent ?? '')];
}
