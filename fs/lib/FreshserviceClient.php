<?php
declare(strict_types=1);

final class FreshserviceClient
{
    private readonly string $baseUrl;

    public function __construct(
        string $domain,
        private readonly string $apiKey,
        private readonly int $workspaceId = 0
    ) {
        if (!function_exists('curl_init')) {
            throw new RuntimeException('The PHP cURL extension is required.');
        }

        $candidate = trim($domain);
        if (!preg_match('#^https?://#i', $candidate)) {
            $candidate = 'https://' . $candidate;
        }
        $parts = parse_url($candidate);
        $host = is_array($parts) ? (string) ($parts['host'] ?? '') : '';
        if ($host === '') {
            throw new RuntimeException('Invalid Freshservice domain. Use tenant.freshservice.com.');
        }
        $this->baseUrl = 'https://' . $host . (isset($parts['port']) ? ':' . (int) $parts['port'] : '');
    }

    /**
     * Note: deliberately queries one agent at a time. Freshservice's ticket-filter endpoint
     * silently caps any single query at 10,000 results; combining several agents into one
     * "agent_id:A OR agent_id:B" query multiplies matched history and can blow past that cap,
     * likely dropping recent tickets from the truncated result. Callers tracking several
     * agents should call this once per agent and merge, not build a combined-agent query.
     * @return array<int, array<string, mixed>>
     */
    public function listTicketsForAgent(int $agentId): array
    {
        return $this->searchTickets(sprintf('"agent_id:%d"', $agentId));
    }

    /**
     * Run a ticket-filter query and return every page. $query must already be wrapped in double
     * quotes as the filter endpoint requires, e.g. "agent_id:5 AND created_at:>'2026-12-15'".
     * Shares the 10,000-result cap described above, so keep event-date queries narrow.
     * @return array<int, array<string, mixed>>
     */
    public function searchTickets(string $query): array
    {
        $tickets = [];
        $page = 1;
        $perPage = 100;

        do {
            $params = [
                'query' => $query,
                'page' => $page,
                'per_page' => $perPage,
            ];
            $params['workspace_id'] = $this->workspaceId;

            $response = $this->get('/api/v2/tickets/filter?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986));
            $batch = isset($response['tickets']) && is_array($response['tickets']) ? $response['tickets'] : [];
            foreach ($batch as $ticket) {
                if (is_array($ticket)) {
                    $tickets[] = $ticket;
                }
            }
            $total = max(count($tickets), (int) ($response['total'] ?? count($tickets)));
            $page++;
        } while ($batch !== [] && count($tickets) < $total);

        return $tickets;
    }

    /**
     * Event timestamps for one ticket. The filter endpoint does not return stats, so this is one
     * call per ticket; callers must cache results and bound the number of calls.
     * @return array{resolvedAt: ?string, closedAt: ?string}|null null when the lookup failed
     */
    public function getTicketStats(int $ticketId): ?array
    {
        try {
            $response = $this->get('/api/v2/tickets/' . $ticketId . '?' . http_build_query([
                'include' => 'stats',
            ], '', '&', PHP_QUERY_RFC3986));
        } catch (RuntimeException) {
            return null;
        }

        $ticket = isset($response['ticket']) && is_array($response['ticket']) ? $response['ticket'] : null;
        if ($ticket === null) return null;
        $stats = isset($ticket['stats']) && is_array($ticket['stats']) ? $ticket['stats'] : [];
        $text = static fn(mixed $value): ?string => is_string($value) && trim($value) !== '' ? $value : null;
        return ['resolvedAt' => $text($stats['resolved_at'] ?? null), 'closedAt' => $text($stats['closed_at'] ?? null)];
    }

    /** @return array<string, mixed>|null */
    public function getTicket(int $ticketId): ?array
    {
        try {
            $response = $this->get('/api/v2/tickets/' . $ticketId);
            return isset($response['ticket']) && is_array($response['ticket']) ? $response['ticket'] : null;
        } catch (RuntimeException $exception) {
            if (str_contains($exception->getMessage(), 'HTTP 404')) {
                return null;
            }
            throw $exception;
        }
    }

    /**
     * The /api/v2/tickets/filter endpoint used by listTicketsForAgent() does not support
     * ?include=requester, unlike the single-ticket endpoint. Fetch the requester's email
     * with one extra call per ticket, so callers should restrict this to tickets that
     * actually need it (e.g. tickets new to local state) rather than the full ticket list.
     */
    public function getTicketRequesterEmail(int $ticketId): ?string
    {
        try {
            $response = $this->get('/api/v2/tickets/' . $ticketId . '?' . http_build_query([
                'include' => 'requester',
            ], '', '&', PHP_QUERY_RFC3986));
        } catch (RuntimeException) {
            return null;
        }

        $ticket = isset($response['ticket']) && is_array($response['ticket']) ? $response['ticket'] : null;
        $email = $ticket['requester']['email'] ?? null;
        return is_string($email) && $email !== '' ? $email : null;
    }

    /** @return array<int, string> */
    public function getStatusLabels(): array
    {
        try {
            $response = $this->get('/api/v2/ticket_form_fields?' . http_build_query([
                'workspace_id' => $this->workspaceId,
            ], '', '&', PHP_QUERY_RFC3986));
        } catch (RuntimeException) {
            return [];
        }

        $labels = [];
        $fields = isset($response['ticket_fields']) && is_array($response['ticket_fields']) ? $response['ticket_fields'] : [];
        foreach ($fields as $field) {
            if (!is_array($field) || (($field['name'] ?? '') !== 'status' && ($field['field_type'] ?? '') !== 'default_status')) continue;
            foreach ((array) ($field['choices'] ?? []) as $choice) {
                if (!is_array($choice)) continue;
                $id = (int) ($choice['id'] ?? 0);
                $value = trim((string) ($choice['value'] ?? ''));
                if ($id > 0 && $value !== '') $labels[$id] = $value;
            }
            if ($labels) break;
        }
        return $labels;
    }

    /** @return array<string, mixed> */
    private function get(string $path): array
    {
        $url = $this->baseUrl . $path;
        $handle = curl_init($url);
        curl_setopt_array($handle, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_USERPWD => $this->apiKey . ':X',
            CURLOPT_HTTPAUTH => CURLAUTH_BASIC,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 60,
            CURLOPT_FOLLOWLOCATION => false,
        ]);

        $body = curl_exec($handle);
        $status = (int) curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $error = curl_error($handle);
        curl_close($handle);

        if ($body === false || $error !== '') {
            throw new RuntimeException('Freshservice request failed: ' . $error);
        }
        if ($status < 200 || $status >= 300) {
            $endpoint = (string) (parse_url($path, PHP_URL_PATH) ?: $path);
            $hint = $status === 404
                ? ' Verify that domain is your tenant hostname, such as tenant.freshservice.com.'
                : '';
            throw new RuntimeException(sprintf('Freshservice returned HTTP %d for %s.%s', $status, $endpoint, $hint));
        }

        $decoded = json_decode($body, true);
        if (!is_array($decoded)) {
            throw new RuntimeException('Freshservice returned invalid JSON.');
        }

        return $decoded;
    }
}
