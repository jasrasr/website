<?php
declare(strict_types=1);

require __DIR__ . '/metadata.php';

header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; style-src 'self'; script-src 'self'; img-src https: http:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");

function escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$input = $_POST['url'] ?? '';
$input = is_string($input) ? trim($input) : '';
$error = '';
$result = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if ($input === '' || strlen($input) > 2048) {
            throw new RuntimeException('Enter a public page URL of up to 2,048 bytes.');
        }
        $target = preg_match('~^[a-z][a-z0-9+.-]*://~i', $input) ? $input : 'https://' . $input;
        [$url, $html, $truncated] = fetchPage($target);
        [$tags, $documentTitle] = previewMetadata($html);
        $host = parse_url($url, PHP_URL_HOST);
        $title = $tags['og:title'] ?? $tags['twitter:title'] ?? ($documentTitle ?: $host);
        $description = $tags['og:description'] ?? $tags['twitter:description'] ?? $tags['description'] ?? '';
        $image = $tags['og:image:secure_url'] ?? $tags['og:image'] ?? $tags['og:image:url']
            ?? $tags['twitter:image'] ?? $tags['twitter:image:src'] ?? '';
        $result = true;
    } catch (RuntimeException $exception) {
        $error = $exception->getMessage();
    }
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Open Graph Preview</title>
  <meta name="description" content="Inspect a public URL and see its Open Graph link preview and metadata.">
  <link rel="stylesheet" href="styles.css">
  <script src="preview.js" defer></script>
</head>
<body>
  <main>
    <header class="intro">
      <h1>Open Graph Preview</h1>
      <p>Inspect a public URL to see its share card and the metadata behind it.</p>
      <form method="post" class="inspect-form">
        <label for="url">Page URL</label>
        <div class="controls">
          <input id="url" name="url" type="text" inputmode="url" maxlength="2048" required
            spellcheck="false" placeholder="https://example.com" value="<?= escape($input) ?>">
          <button type="submit">Inspect</button>
        </div>
      </form>
      <?php if ($error !== ''): ?>
        <p class="notice error" role="alert"><?= escape($error) ?></p>
      <?php elseif (!$result): ?>
        <form method="post">
          <button class="example" name="url" value="https://github.com/jasrasr/jl-wp-theme-dark">Try the JL Theme repository</button>
        </form>
      <?php endif; ?>
    </header>

    <?php if ($result): ?>
      <?php if ($truncated): ?><p class="notice">Inspected the first 1 MB of HTML. Some tags may be missing.</p><?php endif; ?>
      <div class="results">
        <section class="panel" aria-labelledby="preview-title">
          <h2 id="preview-title">Preview</h2>
          <article class="card">
            <div class="image-area" data-image="<?= escape($image) ?>" data-base="<?= escape($url) ?>"
              data-alt="<?= escape($tags['og:image:alt'] ?? $tags['twitter:image:alt'] ?? '') ?>">
              <span><?= $image === '' ? 'No share image found' : 'Share image unavailable' ?></span>
            </div>
            <div class="card-copy">
              <p class="domain"><?= escape($host) ?></p>
              <h3><?= escape($title) ?></h3>
              <?php if ($description !== ''): ?><p><?= escape($description) ?></p><?php endif; ?>
            </div>
          </article>
          <p class="caption">An approximate preview. Platforms may crop the image or display different text.</p>
        </section>
        <section class="panel" aria-labelledby="metadata-title">
          <h2 id="metadata-title">Metadata</h2>
          <dl>
            <?php foreach (['og:title', 'og:description', 'og:image', 'og:url', 'og:type', 'twitter:card'] as $key): ?>
              <div><dt><?= escape($key) ?></dt><dd><?= escape($tags[$key] ?? 'Not set') ?></dd></div>
              <?php unset($tags[$key]); ?>
            <?php endforeach; ?>
            <?php foreach ($tags as $key => $value): ?>
              <div><dt><?= escape($key) ?></dt><dd><?= escape($value) ?></dd></div>
            <?php endforeach; ?>
          </dl>
        </section>
      </div>
    <?php endif; ?>
  </main>
</body>
</html>
