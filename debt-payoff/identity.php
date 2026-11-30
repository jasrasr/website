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
            return null;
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

    $links = debtPayoffIdentityConfig()['links'] ?? [];
    $username = is_array($links) ? ($links[$user['id']] ?? null) : null;
    if (!is_string($username) || $username === '' || cleanUsername($username) !== $username
        || count(array_keys($links, $username, true)) !== 1
        || findAccount($username) === null || !is_file(userDataPath($username))) {
        http_response_code(403);
        exit('Ask the site administrator to link your User Management account to your Debt Payoff plan.');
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
