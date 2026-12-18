<?php
declare(strict_types=1);

/**
 * Event-timestamp ticket counts, recorded ALONGSIDE the snapshot-diff counts in collect.php.
 *
 * New       = tickets currently assigned to the agent whose created_at falls on the Eastern day.
 * Completed = tickets currently assigned to the agent whose first completion falls on the day:
 *             resolved_at, or closed_at when the ticket was never resolved. A later
 *             resolved-to-closed change is not counted again.
 *
 * Known limits: tickets reassigned away from the agent are not seen; a reopened ticket that is
 * completed again is counted on its latest completion only.
 */
final class EventActivity
{
    /**
     * @param object $client needs searchTickets(string): array and getTicketStats(int): ?array
     * @param array<string, array<string, mixed>> $statsCache ticket id => cached stats, reused while updatedAt is unchanged
     * @return array{result: array<string, mixed>, cache: array<string, array<string, mixed>>}
     */
    public static function collect(
        object $client,
        int $agentId,
        DateTimeZone $timezone,
        DateTimeImmutable $now,
        int $windowDays,
        array $statsCache,
        int $maxStatsCalls = 80
    ): array {
        $windowDays = max(1, min(31, $windowDays));
        $today = $now->setTimezone($timezone)->setTime(0, 0);
        $days = [];
        for ($i = $windowDays - 1; $i >= 0; $i--) {
            $days[$today->modify("-{$i} days")->format('Y-m-d')] = ['new' => 0, 'resolved' => 0, 'closed' => 0, 'completed' => 0];
        }
        // One extra day absorbs the time-zone difference in the API's date comparison; exact
        // filtering by timestamp happens below.
        $bound = $today->modify('-' . $windowDays . ' days')->format('Y-m-d');
        $dayOf = static function (?string $stamp) use ($timezone): ?string {
            if ($stamp === null || trim($stamp) === '') return null;
            try {
                return (new DateTimeImmutable($stamp))->setTimezone($timezone)->format('Y-m-d');
            } catch (Throwable) {
                return null;
            }
        };

        $result = ['method' => 'event-timestamps', 'ok' => false, 'window' => array_keys($days), 'days' => $days];
        try {
            foreach ($client->searchTickets(sprintf('"agent_id:%d AND created_at:>\'%s\'"', $agentId, $bound)) as $ticket) {
                $day = $dayOf((string) ($ticket['created_at'] ?? ''));
                if ($day !== null && isset($days[$day])) $days[$day]['new']++;
            }

            $candidates = [];
            foreach ([4, 5] as $status) {
                $query = sprintf('"agent_id:%d AND status:%d AND updated_at:>\'%s\'"', $agentId, $status, $bound);
                foreach ($client->searchTickets($query) as $ticket) {
                    $id = (int) ($ticket['id'] ?? 0);
                    if ($id > 0) $candidates[(string) $id] = (string) ($ticket['updated_at'] ?? '');
                }
            }

            $newCache = [];
            $calls = 0;
            $complete = true;
            foreach ($candidates as $id => $updatedAt) {
                $cached = $statsCache[$id] ?? null;
                if (is_array($cached) && ($cached['updatedAt'] ?? null) === $updatedAt) {
                    $stats = $cached;
                } elseif ($calls >= $maxStatsCalls) {
                    $complete = false; // Cache fills over later pulls; never publish an undercount.
                    continue;
                } else {
                    $calls++;
                    $fetched = $client->getTicketStats((int) $id);
                    if ($fetched === null) { $complete = false; continue; }
                    $stats = ['updatedAt' => $updatedAt] + $fetched;
                }
                $newCache[$id] = $stats;

                $resolvedDay = $dayOf($stats['resolvedAt'] ?? null);
                $closedDay = $dayOf($stats['closedAt'] ?? null);
                if ($resolvedDay !== null) {
                    if (isset($days[$resolvedDay])) { $days[$resolvedDay]['resolved']++; $days[$resolvedDay]['completed']++; }
                } elseif ($closedDay !== null && isset($days[$closedDay])) {
                    $days[$closedDay]['closed']++; $days[$closedDay]['completed']++;
                }
            }

            if (!$complete) {
                foreach ($days as $day => $counts) $days[$day] = ['new' => $counts['new'], 'resolved' => null, 'closed' => null, 'completed' => null];
            }
            $result['days'] = $days;
            $result['ok'] = true;
            $result['completedComplete'] = $complete;
            $result['statsCalls'] = $calls;
            return ['result' => $result, 'cache' => $newCache];
        } catch (Throwable $exception) {
            $result['error'] = substr($exception->getMessage(), 0, 200);
            unset($result['days']);
            return ['result' => $result, 'cache' => $statsCache];
        }
    }
}
