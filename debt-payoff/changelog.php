<?php
/*
    Debt Payoff Planner
    Revision: 1.0.5
    Description: Project changelog page rendered from CHANGELOG.md with shared project revision display and navigation.
*/

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$projectRevision = readProjectRevision();
$projectModifiedAt = readProjectModifiedAt();
$currentAccount = currentUser();
$changelog = changelogHtml();
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Changelog - <?= h(APP_NAME) ?></title>
<link rel="stylesheet" href="style.css">
</head>
<body>
<main class="container">
    <div class="topbar">
        <nav class="nav">
            <a href="index.php">Dashboard</a>
            <?php if ($currentAccount !== null && ($currentAccount['role'] ?? 'user') === 'admin'): ?>
            <a href="admin.php">Admin</a>
            <?php endif; ?>
            <a href="readme.php">Readme</a>
            <a href="changelog.php">Changelog</a>
            <a href="todo.php">Todo</a>
            <?php if ($currentAccount !== null): ?>
            <?php if (debtPayoffIdentityConfig() !== null): ?>
            <a href="<?= h(debtPayoffSharedAuth()->portal()) ?>">User Management</a>
            <?php else: ?>
            <a href="index.php?logout=1" class="nav-button">Logout</a>
            <?php endif; ?>
            <?php endif; ?>
        </nav>
        <div class="top-meta">
            <span><strong>Rev:</strong> <?= h($projectRevision) ?></span>
            <span><strong>Modified:</strong> <?= h($projectModifiedAt) ?></span>
        </div>
    </div>

    <section class="card prose-block">
        <h1>Changelog</h1>
        <?= renderUpdateNotice($projectRevision) ?>
        <?= $changelog ?>
    </section>
</main>
</body>
</html>
