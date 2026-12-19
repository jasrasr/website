<?php
declare(strict_types=1);
// Run with: php fs/tests/event-activity-test.php  (synthetic data only; no network)
require_once __DIR__ . '/../lib/EventActivity.php';

final class FakeClient
{
    public array $queries = [];
    public int $statsCalls = 0;
    public function __construct(private array $byQuery, private array $stats, private bool $failStats = false) {}
    public function searchTickets(string $query): array
    {
        $this->queries[] = $query;
        foreach ($this->byQuery as $needle => $tickets) if (str_contains($query, $needle)) return $tickets;
        return [];
    }
    public function getTicketStats(int $id): ?array
    {
        $this->statsCalls++;
        return $this->failStats ? null : ($this->stats[$id] ?? null);
    }
}

function check(bool $ok, string $label): void
{
    echo ($ok ? 'PASS ' : 'FAIL ') . $label . PHP_EOL;
    if (!$ok) exit(1);
}

$tz = new DateTimeZone('America/New_York');
$now = new DateTimeImmutable('2026-12-18 15:00:00', $tz);
$created = [
    ['id' => 1, 'created_at' => '2026-12-18T14:00:00Z'],   // Dec 18 09:00 ET
    ['id' => 2, 'created_at' => '2026-12-18T03:00:00Z'],   // Dec 17 22:00 ET: late evening stays on Dec 17
    ['id' => 3, 'created_at' => '2026-12-10T12:00:00Z'],   // outside window
];
$done4 = [['id' => 10, 'updated_at' => 'u10'], ['id' => 11, 'updated_at' => 'u11']];
$done5 = [['id' => 12, 'updated_at' => 'u12'], ['id' => 13, 'updated_at' => 'u13']];
$stats = [
    10 => ['resolvedAt' => '2026-12-18T15:00:00Z', 'closedAt' => null],
    11 => ['resolvedAt' => '2026-12-17T15:00:00Z', 'closedAt' => '2026-12-18T15:00:00Z'], // resolved then closed: once, on Dec 17
    12 => ['resolvedAt' => null, 'closedAt' => '2026-12-18T16:00:00Z'],                   // closed without resolve
    13 => ['resolvedAt' => '2026-12-01T15:00:00Z', 'closedAt' => '2026-12-02T15:00:00Z'], // outside window
];
$client = new FakeClient(['created_at' => $created, 'status:4' => $done4, 'status:5' => $done5], $stats);
$run = EventActivity::collect($client, 7, $tz, $now, 7, []);
$days = $run['result']['days'];
check($run['result']['ok'] === true, 'collector reports ok');
check(count($days) === 7 && array_key_last($days) === '2026-12-18', 'seven day Eastern window ending today');
check($days['2026-12-18']['new'] === 1 && $days['2026-12-17']['new'] === 1, 'new counted on the Eastern created day');
check($days['2026-12-18']['resolved'] === 1 && $days['2026-12-18']['closed'] === 1 && $days['2026-12-18']['completed'] === 2, 'resolved and never-resolved closed counted on event day');
check($days['2026-12-17']['resolved'] === 1 && $days['2026-12-17']['completed'] === 1, 'resolved-then-closed counted once, on resolved day');
check(str_contains($client->queries[0], "created_at:>'2026-12-11'"), 'date bound sits one day before the window');

$client2 = new FakeClient(['created_at' => $created, 'status:4' => $done4, 'status:5' => $done5], $stats);
$second = EventActivity::collect($client2, 7, $tz, $now, 7, $run['cache']);
check($client2->statsCalls === 0 && $second['result']['days'] == $days, 'unchanged tickets reuse cached stats with no extra API calls');

$client3 = new FakeClient(['status:4' => $done4, 'status:5' => $done5], $stats);
$capped = EventActivity::collect($client3, 7, $tz, $now, 7, [], 2);
check($capped['result']['completedComplete'] === false && $capped['result']['days']['2026-12-18']['completed'] === null, 'call cap leaves completed blank instead of an undercount');

$client4 = new FakeClient(['status:4' => $done4], $stats, true);
$failed = EventActivity::collect($client4, 7, $tz, $now, 7, []);
check($failed['result']['completedComplete'] === false && $failed['result']['days']['2026-12-18']['completed'] === null, 'failed stats lookup leaves completed blank');

final class ThrowingClient
{
    public function searchTickets(string $q): array { throw new RuntimeException('Freshservice returned HTTP 500'); }
    public function getTicketStats(int $id): ?array { return null; }
}
$bad = EventActivity::collect(new ThrowingClient(), 7, $tz, $now, 7, ['5' => ['updatedAt' => 'x']]);
check($bad['result']['ok'] === false && isset($bad['result']['error']) && !isset($bad['result']['days']) && isset($bad['cache']['5']), 'API failure is contained and keeps the cache');
echo 'All event activity checks passed.' . PHP_EOL;
