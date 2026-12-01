<?php
declare(strict_types=1);

namespace Jasr\DebtPayoff;

require_once __DIR__ . '/identity.php';

final class AccountLinkAdapter implements \Jasr\Users\AccountLinkAdapter
{
    private const DATA = __DIR__ . '/data';

    public function project(): string { return 'debt-payoff'; }
    public function storage(): string { return self::DATA . '/identity'; }
    public function supportedRoles(): array { return ['member']; }

    public function sourceRole(array $snapshot): ?string
    {
        return match ($snapshot['account']['role'] ?? '') {
            'admin', 'user' => 'member',
            default => throw new \InvalidArgumentException('Unknown Debt Payoff role.'),
        };
    }

    private function accounts(): array
    {
        $path = self::DATA . '/accounts.json';
        if (!is_file($path)) {
            return [];
        }
        $data = json_decode((string)file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
        return $data['users'];
    }

    private function planPath(string $username): string
    {
        return self::DATA . '/users/' . $username . '.json';
    }

    private function errors(string $username, array $account): array
    {
        if (!preg_match('/^[a-z0-9_-]+$/D', $username)) {
            return ['Invalid existing account name.'];
        }
        if ($username === 'user' && password_verify('test', (string)($account['password_hash'] ?? ''))) {
            return ['The sample account cannot be linked.'];
        }
        if (is_file(self::DATA . '/identity.json')) {
            return ['This installation uses a private mapping file. Review it before creating portal links.'];
        }
        $path = $this->planPath($username);
        if (!is_file($path) || is_link($path)) {
            return ['Existing plan is missing or unavailable.'];
        }
        $plan = json_decode((string)file_get_contents($path), true);
        if (!is_array($plan['loans'] ?? null)) {
            return ['Existing plan is invalid.'];
        }
        return [];
    }

    public function inventory(): array
    {
        $rows = [];
        foreach ($this->accounts() as $account) {
            $username = (string)($account['username'] ?? '');
            $rows[$username] = ['errors' => isset($rows[$username])
                ? ['Duplicate existing account name.']
                : $this->errors($username, $account)];
        }
        return $rows;
    }

    public function withSnapshot(string $legacyId, callable $callback): mixed
    {
        return \debtPayoffStorageLock(self::DATA, function () use ($legacyId, $callback): mixed {
            $matches = array_values(array_filter($this->accounts(),
                fn(array $account): bool => ($account['username'] ?? null) === $legacyId));
            if (count($matches) !== 1 || $this->errors($legacyId, $matches[0])) {
                throw new \InvalidArgumentException('The existing Debt Payoff account cannot be linked. Check the validation report.');
            }
            $plan = file_get_contents($this->planPath($legacyId));
            if ($plan === false) {
                throw new \RuntimeException('Cannot read existing Debt Payoff plan.');
            }
            return $callback(['account' => $matches[0], 'plan' => $plan]);
        });
    }
}
