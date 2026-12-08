<?php
declare(strict_types=1);

const MCP_VERSION = '2026-07-28';
const MCP_LEGACY_VERSION = '2025-11-25';
const MCP_SERVER = [
    'name' => 'me.jasr/public-projects',
    'title' => 'jasr.me Public Projects',
    'version' => '1.0.0',
    'description' => 'Read-only access to the public jasr.me project catalogue.',
    'websiteUrl' => SITE_ORIGIN . '/',
];
const MCP_TOOL_NAME = 'list_public_projects';
const MCP_CARD_TYPE = 'application/mcp-server-card+json';

function mcpCapabilities(): array
{
    return ['tools' => (object) []];
}

function mcpError(int $status, int $code, string $message, int|string|null $id = null, ?array $data = null): never
{
    http_response_code($status);
    $error = ['code' => $code, 'message' => $message];
    if ($data !== null) {
        $error['data'] = $data;
    }
    echo siteJson(['jsonrpc' => '2.0', 'id' => $id, 'error' => $error]);
    exit;
}

if ($path !== '/mcp') {
    if (!in_array($path, ['/mcp/server-card', '/.well-known/ai-catalog.json', '/.well-known/mcp/server-card.json'], true)) {
        http_response_code(404);
        return;
    }
    if (!in_array($method, ['GET', 'HEAD'], true)) {
        header('Allow: GET, HEAD');
        http_response_code(405);
        return;
    }
    header('Access-Control-Allow-Origin: *');
    header('Cache-Control: public, max-age=300');

    $type = 'application/json';
    $card = MCP_SERVER + [
        'remotes' => [[
            'type' => 'streamable-http',
            'url' => SITE_ORIGIN . '/mcp',
            'supportedProtocolVersions' => [MCP_VERSION, MCP_LEGACY_VERSION],
        ]],
    ];
    if ($path === '/.well-known/ai-catalog.json') {
        $type = 'application/ai-catalog+json';
        $card = [
            'specVersion' => '1.0',
            'entries' => [[
                'identifier' => 'urn:air:jasr.me:mcp:public-projects',
                'type' => MCP_CARD_TYPE,
                'url' => SITE_ORIGIN . '/mcp/server-card',
            ]],
        ];
    } elseif ($path === '/mcp/server-card') {
        $type = MCP_CARD_TYPE;
    } else {
        // Keep the requested older discovery path usable for SEP-1649 consumers.
        $card += [
            'protocolVersion' => MCP_LEGACY_VERSION,
            'serverInfo' => MCP_SERVER,
            'transport' => ['type' => 'streamable-http', 'endpoint' => SITE_ORIGIN . '/mcp'],
            'capabilities' => mcpCapabilities(),
        ];
    }

    header("Content-Type: $type");
    if ($method === 'GET') {
        echo siteJson($card) . "\n";
    }
    return;
}

header('Content-Type: application/json');
header('Cache-Control: no-store');
$origin = $_SERVER['HTTP_ORIGIN'] ?? null;
if ($origin !== null && $origin !== SITE_ORIGIN) {
    mcpError(403, -32600, 'Origin is not allowed.');
}
if ($method !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    return;
}
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '', 2)[0])) !== 'application/json') {
    mcpError(415, -32600, 'Send JSON using Content-Type: application/json.');
}

$maxBytes = 16384;
$raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
if ($raw === false || strlen($raw) > $maxBytes) {
    mcpError(413, -32600, 'Request body exceeds 16 KiB.');
}
try {
    $request = json_decode($raw, false, 32, JSON_THROW_ON_ERROR);
} catch (JsonException) {
    mcpError(400, -32700, 'Parse error.');
}
if (!$request instanceof stdClass || ($request->jsonrpc ?? null) !== '2.0' || !is_string($request->method ?? null)) {
    mcpError(400, -32600, 'Invalid request.');
}

$id = $request->id ?? null;
$notification = !property_exists($request, 'id');
$rpc = $request->method;
$params = $request->params ?? new stdClass();
if ((!$notification && !is_string($id) && !is_int($id)) || !$params instanceof stdClass) {
    mcpError(400, -32600, 'Invalid request.');
}

$headerVersion = $_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? null;
$modern = $headerVersion === MCP_VERSION || isset($params->_meta->{'io.modelcontextprotocol/protocolVersion'});
if ($headerVersion !== null && !in_array($headerVersion, [MCP_VERSION, MCP_LEGACY_VERSION], true)) {
    mcpError(400, -32022, 'Unsupported protocol version', $id, [
        'supported' => [MCP_VERSION, MCP_LEGACY_VERSION],
        'requested' => $headerVersion,
    ]);
}
if ($modern) {
    $bodyVersion = $params->_meta->{'io.modelcontextprotocol/protocolVersion'} ?? null;
    $headersMatch = $headerVersion === MCP_VERSION && $bodyVersion === $headerVersion
        && ($_SERVER['HTTP_MCP_METHOD'] ?? null) === $rpc
        && ($rpc !== 'tools/call' || ($_SERVER['HTTP_MCP_NAME'] ?? '') === ($params->name ?? null));
    if (!$headersMatch) {
        mcpError(400, -32020, 'MCP routing headers must match the request body.', $id);
    }
}
if ($notification) {
    $accepted = !$modern && in_array($rpc, ['notifications/initialized', 'notifications/cancelled'], true);
    http_response_code($accepted ? 202 : 400);
    return;
}

switch ($rpc) {
    case 'server/discover':
        if (!$modern) {
            mcpError(200, -32601, 'Method not found.', $id);
        }
        $result = [
            'supportedVersions' => [MCP_VERSION, MCP_LEGACY_VERSION],
            'capabilities' => mcpCapabilities(),
        ];
        break;
    case 'initialize':
        if ($modern) {
            mcpError(404, -32601, 'Method not found.', $id);
        }
        $result = [
            'protocolVersion' => MCP_LEGACY_VERSION,
            'serverInfo' => MCP_SERVER,
            'capabilities' => mcpCapabilities(),
        ];
        break;
    case 'ping':
        $result = [];
        break;
    case 'tools/list':
        $result = ['tools' => [[
            'name' => MCP_TOOL_NAME,
            'description' => 'List the featured public projects on jasr.me with their descriptions and canonical URLs.',
            'inputSchema' => ['type' => 'object', 'properties' => (object) [], 'additionalProperties' => false],
            'annotations' => ['readOnlyHint' => true, 'openWorldHint' => false],
        ]]];
        break;
    case 'tools/call':
        if (($params->name ?? null) !== MCP_TOOL_NAME) {
            mcpError(200, -32602, 'Unknown tool.', $id);
        }
        $arguments = $params->arguments ?? new stdClass();
        if (!$arguments instanceof stdClass || get_object_vars($arguments) !== []) {
            $result = [
                'content' => [['type' => 'text', 'text' => 'This tool takes no arguments.']],
                'isError' => true,
            ];
            break;
        }
        $projects = ['projects' => siteProjects()];
        $result = [
            'content' => [['type' => 'text', 'text' => siteJson($projects)]],
            'structuredContent' => $projects,
        ];
        break;
    default:
        mcpError($modern ? 404 : 200, -32601, 'Method not found.', $id);
}

if ($modern) {
    $result['resultType'] = 'complete';
    $result['_meta'] = ['io.modelcontextprotocol/serverInfo' => MCP_SERVER];
}
echo siteJson(['jsonrpc' => '2.0', 'id' => $id, 'result' => (object) $result]);
