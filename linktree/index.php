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
                <a href="https://github.com/jasrasr" target="_blank" rel="noreferrer" aria-label="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.1-1.47-1.1-1.47-.9-.62.07-.61.07-.61 1 .07 1.53 1.04 1.53 1.04.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 7.9a9.6 9.6 0 0 1 2.5.34c1.9-1.29 2.74-1.02 2.74-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg></a>
                <a href="https://facebook.com/jasrasr" target="_blank" rel="noreferrer" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4.5c-.52-.07-1.7-.15-3.25-.15-3.2 0-5.4 1.95-5.4 5.55V13H5v3.9h3.35V22h4.1v-5.1h3.4l.54-3.9h-3.94V10.3c0-1.13.3-2.3 1.55-2.3Z"/></svg></a>
                <a href="https://youtube.com/jasrasr" target="_blank" rel="noreferrer" aria-label="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 7.2a2.8 2.8 0 0 0-1.96-1.98C17.91 4.75 12 4.75 12 4.75s-5.91 0-7.64.47A2.8 2.8 0 0 0 2.4 7.2 29 29 0 0 0 1.93 12c0 1.65.2 3.3.47 4.8a2.8 2.8 0 0 0 1.96 1.98c1.73.47 7.64.47 7.64.47s5.91 0 7.64-.47a2.8 2.8 0 0 0 1.96-1.98c.27-1.5.47-3.15.47-4.8s-.2-3.3-.47-4.8ZM10 15.25v-6.5L15.5 12 10 15.25Z"/></svg></a>
                <a href="https://twitter.com/jasrasr" target="_blank" rel="noreferrer" aria-label="X / Twitter"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.24l-4.89-6.39L6.48 22H3.36l7.24-8.28L2.8 2h6.4l4.42 5.84L18.9 2Zm-1.1 17.9h1.73L8.27 3.98H6.41L17.8 19.9Z"/></svg></a>
                <a href="https://instagram.com/jasrasr" target="_blank" rel="noreferrer" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.7" r="1" class="icon-dot"/></svg></a>
                <a href="https://jasonlamb.me" target="_blank" rel="noreferrer" aria-label="JasonLamb.me"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.8 12h18.4M12 2.5c2.2 2.6 3.3 5.8 3.3 9.5s-1.1 6.9-3.3 9.5c-2.2-2.6-3.3-5.8-3.3-9.5S9.8 5.1 12 2.5Z"/></svg></a>
                <a href="https://www.linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 8.1H2V22h3.2V8.1ZM3.6 2A1.9 1.9 0 1 0 3.6 5.8 1.9 1.9 0 0 0 3.6 2ZM22 13.8c0-4.18-2.23-6.13-5.2-6.13-2.4 0-3.48 1.32-4.08 2.25V8.1H9.5V22h3.22v-6.88c0-1.81.34-3.57 2.59-3.57 2.22 0 2.25 2.08 2.25 3.7V22H22v-8.2Z"/></svg></a>
            </div>
            <p>Built with intention <span aria-hidden="true">·</span> <span id="year"></span></p>
            <p class="revision">Rev <?= htmlspecialchars($revision, ENT_QUOTES, 'UTF-8') ?> <span aria-hidden="true">·</span> Modified <?= htmlspecialchars($modified, ENT_QUOTES, 'UTF-8') ?></p>
        </footer>
    </main>
    <script src="script.js"></script>
</body>
</html>
