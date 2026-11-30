<?php
$revision = '1.0.0';
$modified = '2026-11-30';
$links = [
    ['label' => 'Portfolio', 'description' => 'Projects and code on GitHub', 'url' => 'https://github.com/jasrasr'],
    ['label' => 'Latest writing', 'description' => 'Notes on technology and systems', 'url' => 'https://jasonlamb.me'],
    ['label' => 'Contact', 'description' => 'Start a conversation', 'url' => 'https://jasonlamb.me/contact'],
];
?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="Jason Lamb — industrial technology, thoughtful systems, useful links.">
    <title>Jason Lamb — Links</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <main class="page-shell">
        <section class="profile" aria-labelledby="profile-name">
            <div class="avatar" aria-hidden="true">JL</div>
            <h1 id="profile-name">Jason Lamb</h1>
            <p class="intro">Industrial technology, thoughtful systems, useful links.</p>
        </section>

        <section class="domains" aria-labelledby="domains-title">
            <h2 id="domains-title" class="domain-title">My Domains</h2>
            <div class="domain-links">
                <a href="https://jasonlamb.me" target="_blank" rel="noreferrer">jasonlamb.me</a>
                <a href="https://jasr.me" target="_blank" rel="noreferrer">jasr.me</a>
                <a href="https://jasonlamb.co" target="_blank" rel="noreferrer">jasonlamb.co</a>
                <a href="https://jasrasr.com" target="_blank" rel="noreferrer">jasrasr.com</a>
                <a href="https://icwnow.com" target="_blank" rel="noreferrer">icwnow.com</a>
                <a href="https://icwnow.net" target="_blank" rel="noreferrer">icwnow.net</a>
                <a href="https://justjason.fyi" target="_blank" rel="noreferrer">justjason.fyi</a>
            </div>
        </section>

        <nav class="link-list" aria-label="Primary links">
            <?php foreach ($links as $link): ?>
                <a class="link-card" href="<?= htmlspecialchars($link['url'], ENT_QUOTES, 'UTF-8') ?>" <?= str_starts_with($link['url'], 'http') ? 'target="_blank" rel="noreferrer"' : '' ?>>
                    <span>
                        <strong><?= htmlspecialchars($link['label'], ENT_QUOTES, 'UTF-8') ?></strong>
                        <small><?= htmlspecialchars($link['description'], ENT_QUOTES, 'UTF-8') ?></small>
                    </span>
                    <span class="arrow" aria-hidden="true">↗</span>
                </a>
            <?php endforeach; ?>
        </nav>

        <footer class="footer">
            <div class="social-links" aria-label="Social links">
                <a href="https://github.com/jasrasr" target="_blank" rel="noreferrer" aria-label="GitHub">GH</a>
                <a href="https://facebook.com/jasrasr" target="_blank" rel="noreferrer" aria-label="Facebook">FB</a>
                <a href="https://youtube.com/jasrasr" target="_blank" rel="noreferrer" aria-label="YouTube">YT</a>
                <a href="https://twitter.com/jasrasr" target="_blank" rel="noreferrer" aria-label="X / Twitter">X</a>
                <a href="https://instagram.com/jasrasr" target="_blank" rel="noreferrer" aria-label="Instagram">IG</a>
                <a href="https://jasonlamb.me" target="_blank" rel="noreferrer" aria-label="JasonLamb.me">WEB</a>
                <a href="https://www.linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn">IN</a>
            </div>
            <p>Built with intention <span aria-hidden="true">·</span> <span id="year"></span></p>
            <p class="revision">Rev <?= htmlspecialchars($revision, ENT_QUOTES, 'UTF-8') ?> <span aria-hidden="true">·</span> Modified <?= htmlspecialchars($modified, ENT_QUOTES, 'UTF-8') ?></p>
        </footer>
    </main>
    <script src="script.js"></script>
</body>
</html>
