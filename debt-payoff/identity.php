<?php
declare(strict_types=1);

function debtPayoffIdentityConfig(): ?array
{
    static $loaded = false;
    static $config = null;
    if (!$loaded) {
        $path = DATA_DIR . '/identity.json';
        if (!is_file($path)) {
            $loaded = true;
            $bootstrap = dirname(__DIR__) . '/user-management/bootstrap.php';
            if (!is_file($bootstrap)) {
                return null;
            }
            require_once $bootstrap;
            $dataPath = jasr_users_config()['data_path'];
            if (!is_dir($dataPath) && ($_GET['shared'] ?? '') !== '1') {
                return null;
            }
            $directory = new \Jasr\Users\Directory($dataPath);
            $state = $directory->read();
            $links = $state['accountLinks']['debt-payoff']['links'] ?? [];
            if (isset($state['projects']['debt-payoff']) && ($links !== [] || ($_GET['shared'] ?? '') === '1')) {
                $config = ['central' => true, 'links' => $links];
            }
            return $config;
        }
        $contents = file_get_contents($path);
        $config = $contents === false ? null : json_decode($contents, true);
        if (!is_array($config) || !is_array($config['links'] ?? null)) {
            http_response_code(503);
            exit('Debt Payoff identity configuration is invalid.');
        }
        $loaded = true;
    }
    return $config;
}

function debtPayoffSharedAuth(): \Jasr\Users\Auth
{
    require_once dirname(__DIR__) . '/user-management/bootstrap.php';
    return jasr_users_auth();
}

function debtPayoffSharedAccount(): array
{
    $user = debtPayoffSharedAuth()->requireProject('debt-payoff', 'member');
    if (!empty($user['demo'])) {
        http_response_code(403);
        exit('Debt Payoff requires a personal User Management account.');
    }

    $config = debtPayoffIdentityConfig();
    $links = $config['links'];
    if (!empty($config['central'])) {
        $link = $links[$user['id']] ?? [];
        $username = ($link['role'] ?? null) === 'member' ? ($link['legacyId'] ?? null) : null;
        $links = array_column($links, 'legacyId');
    } else {
        $username = $links[$user['id']] ?? null;
    }
    if (!is_string($username) || $username === '' || cleanUsername($username) !== $username
        || count(array_keys($links, $username, true)) !== 1
        || findAccount($username) === null || !is_file(userDataPath($username))) {
        http_response_code(403);
        $url = debtPayoffSharedAuth()->portal() . 'links.php?project=debt-payoff';
        exit('Ask the site administrator to link your existing Debt Payoff plan in <a href="' . h($url) . '">User Management</a>.');
    }

    // Local identifiers remain the keys for plans, backups, audit entries and shares.
    return ['username' => $username, 'role' => 'user'];
}

function debtPayoffCsrfField(): string
{
    if (debtPayoffIdentityConfig() === null) {
        return '';
    }
    return '<input type="hidden" name="csrf" value="' . h(debtPayoffSharedAuth()->csrf()) . '">';
}

function debtPayoffStorageLock(string $directory, callable $callback): mixed
{
    $lock = fopen($directory . '/.storage.lock', 'c');
    if ($lock === false) {
        throw new RuntimeException('Debt Payoff storage is unavailable.');
    }
    try {
        if (!flock($lock, LOCK_EX)) {
            throw new RuntimeException('Cannot lock Debt Payoff storage.');
        }
        return $callback();
    } finally {
        fclose($lock);
    }
}
