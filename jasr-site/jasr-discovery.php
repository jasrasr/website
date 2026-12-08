<?php
declare(strict_types=1);

require_once __DIR__ . '/jasr-site-data.php';

$path = explode('?', $_SERVER['REQUEST_URI'] ?? '/', 2)[0];
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($path === '/mcp' || $path === '/mcp/server-card' || str_starts_with($path, '/.well-known/')) {
    require __DIR__ . '/jasr-mcp.php';
    return;
}

if (!in_array($path, ['/', '/index.html', '/index.md', '/about', '/about/', '/terms', '/terms/', '/sitemap.xml', '/llms.txt'], true)) {
    http_response_code(404);
    return;
}
if (!in_array($method, ['GET', 'HEAD'], true)) {
    header('Allow: GET, HEAD');
    http_response_code(405);
    return;
}
if (in_array($path, ['/index.html', '/about/', '/terms/'], true)) {
    header('Location: ' . ($path === '/index.html' ? '/' : rtrim($path, '/')), true, 301);
    return;
}

function markdownRequested(string $accept): bool
{
    $weights = [];
    foreach (explode(',', strtolower($accept)) as $range) {
        [$mediaType, $parameters] = array_pad(explode(';', $range, 2), 2, '');
        $quality = 1.0;
        if (preg_match('/(?:^|;)\s*q\s*=\s*([^;\s]+)/', $parameters, $match)) {
            $quality = is_numeric($match[1]) && (float) $match[1] <= 1 ? (float) $match[1] : 0.0;
        }
        $mediaType = trim($mediaType);
        $weights[$mediaType] = max($weights[$mediaType] ?? 0.0, $quality);
    }

    $markdown = $weights['text/markdown'] ?? 0.0;
    $html = $weights['text/html'] ?? $weights['text/*'] ?? $weights['*/*'] ?? 0.0;
    return $markdown > 0 && $markdown >= $html;
}

function publicLinksMarkdown(array $pages): string
{
    return implode("\n", array_map(
        static fn (array $page): string => sprintf('- [%s](%s%s): %s', $page[1], SITE_ORIGIN, $page[0], $page[2]),
        $pages
    ));
}

function contactMarkdown(): string
{
    return '- [Contact Jason](https://jasr.me/contact): General inquiries and feedback.' . "\n"
        . '- [Privacy policy](' . PRIVACY_PAGE . '): Privacy information and the privacy contact address.';
}

function homepageMarkdown(string $homepage): string
{
    $document = new DOMDocument();
    $document->loadHTML('<?xml encoding="UTF-8">' . $homepage, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_NONET);
    $xpath = new DOMXPath($document);
    $sections = [];
    $paths = [
        'Projects' => '//main//div[contains(concat(" ", normalize-space(@class), " "), " card ")]/a',
        'Short links' => '//main//tbody/tr/td/a',
    ];
    foreach ($paths as $heading => $query) {
        $lines = [];
        foreach ($xpath->query($query) as $link) {
            $href = $link->getAttribute('href');
            $labelNode = $heading === 'Projects' ? $link : $xpath->query('../../td[2]', $link)->item(0);
            $label = trim($labelNode?->textContent ?? $link->textContent);
            $label = str_replace(['\\', '[', ']'], ['\\\\', '\[', '\]'], $label);
            if (str_starts_with($href, '/') && !str_starts_with($href, '//')) {
                $lines[] = "- [$label](<" . SITE_ORIGIN . "$href>)";
            } elseif ($heading === 'Projects' && $href === '#') {
                $lines[] = "- $label";
            }
        }
        $sections[] = "## $heading\n\n" . implode("\n", $lines);
    }

    return '# ' . SITE_TITLE . "\n\n" . SITE_DESCRIPTION
        . "\n\n" . implode("\n\n", $sections)
        . "\n\n## Project catalogue\n\n" . publicLinksMarkdown(array_slice(PUBLIC_PAGES, 4))
        . "\n\n## Site information\n\n" . publicLinksMarkdown(array_slice(PUBLIC_PAGES, 1, 3))
        . "\n" . contactMarkdown() . "\n";
}

function sitePage(string $path): string
{
    $about = $path === '/about';
    [, $title, $description, $type] = PUBLIC_PAGES[$about ? 1 : 2];
    $url = SITE_ORIGIN . $path;
    $content = $about ? <<<'HTML'
        <p>jasr.me is Jason Lamb’s home for web projects, tools, experiments, and short links. Browse the <a href="/github/projects/">project catalogue</a> for browser utilities, games, and other projects.</p>
        <p>For more about Jason, visit <a href="https://jasonlamb.me/about/">his personal site</a>, <a href="https://github.com/jasrasr">GitHub</a>, or <a href="https://www.linkedin.com/in/jasonnlamb">LinkedIn</a>.</p>
        <p>Use the <a href="/contact">contact form</a> for general inquiries or project feedback.</p>
        HTML
        : <<<'HTML'
        <p>These terms cover the public projects, short links, and agent resources on jasr.me, operated by Jason Lamb.</p>
        <h2>Projects and external links</h2>
        <p>Projects are available as provided and may change. Follow any license published with an individual project for reuse. Short links can open other sites, and those sites have their own terms and privacy practices.</p>
        <h2>Automated access</h2>
        <p>The <a href="/robots.txt">robots.txt</a> file states the site’s content-use preferences. Use public endpoints responsibly and respect access controls.</p>
        <p>See the <a href="https://jasonlamb.me/privacy/">privacy policy</a> for privacy information or use the <a href="/contact">contact form</a> for questions about the site.</p>
        HTML;
    $schema = siteJson([
        '@context' => 'https://schema.org',
        '@type' => $type,
        'name' => $title,
        'description' => $description,
        'url' => $url,
        'isPartOf' => ['@id' => SITE_ORIGIN . '/#website'],
    ]);

    return <<<HTML
        <!doctype html>
        <html lang="en">
        <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>$title · jasr.me</title>
        <meta name="description" content="$description">
        <link rel="canonical" href="$url">
        <script type="application/ld+json">$schema</script>
        <style>
          html { color-scheme: light dark; }
          body { max-width: 42rem; margin: 3rem auto; padding: 0 1.25rem; font: 1rem/1.65 system-ui, sans-serif; }
          nav { display: flex; flex-wrap: wrap; gap: .5rem 1rem; }
        </style>
        </head>
        <body>
        <nav aria-label="Site"><a href="/">Home</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/terms">Terms</a><a href="https://jasonlamb.me/privacy/">Privacy</a></nav>
        <main><h1>$title</h1>$content</main>
        </body>
        </html>
        HTML;
}

$type = 'text/html';
switch ($path) {
    case '/':
    case '/index.md':
        header('Cache-Control: no-store');
        header('Content-Signal: search=yes, ai-input=yes, ai-train=no');
        header('Link: <https://jasr.me/index.md>; rel="alternate"; type="text/markdown", <https://jasr.me/llms.txt>; rel="describedby"; type="text/plain"');
        if ($path === '/') {
            header('Vary: Accept');
        } else {
            header('Link: <https://jasr.me/>; rel="canonical"', false);
        }
        $homepage = file_get_contents(__DIR__ . '/index.html');
        if ($path === '/index.md' || markdownRequested($_SERVER['HTTP_ACCEPT'] ?? '')) {
            $type = 'text/markdown';
            $body = homepageMarkdown($homepage);
        } else {
            $schema = '<script type="application/ld+json" id="jasr-schema">' . siteJson(siteSchema()) . '</script>';
            $body = str_replace('<!-- Structured data -->', $schema, $homepage);
        }
        break;
    case '/sitemap.xml':
        $type = 'application/xml';
        $urls = array_map(
            static fn (array $page): string => '  <url><loc>' . htmlspecialchars(SITE_ORIGIN . $page[0], ENT_XML1, 'UTF-8') . '</loc></url>',
            PUBLIC_PAGES
        );
        $body = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
            . implode("\n", $urls) . "\n</urlset>\n";
        break;
    case '/llms.txt':
        $type = 'text/plain';
        $body = "# jasr.me\n\n> " . SITE_DESCRIPTION
            . "\n\njasr.me is Jason Lamb’s public project hub and short-link directory.\n\n"
            . "## Site information\n\n" . publicLinksMarkdown(array_slice(PUBLIC_PAGES, 0, 4)) . "\n"
            . contactMarkdown() . "\n- [Homepage in Markdown](https://jasr.me/index.md)\n- [Sitemap](https://jasr.me/sitemap.xml)"
            . "\n\n## Public projects\n\n" . publicLinksMarkdown(array_slice(PUBLIC_PAGES, 4))
            . "\n\n## Optional\n\n- [MCP server card](https://jasr.me/.well-known/mcp/server-card.json): Connect to the read-only project catalogue.\n";
        break;
    default:
        $body = sitePage($path);
}

header("Content-Type: $type; charset=utf-8");
if ($method === 'GET') {
    echo $body;
}
