<?php
/*
===========================================================
 File Name: admin/locations.php
 Author: Jason Lamb (with help from Claude)
 Created Date: 2026-12-24
 Modified Date: 2026-12-24
 Revision: 1.0.0

 Description:
   Add, rename, recolor and delete the logged-in user's box locations.

 Changelog:
   Rev 1.0.0 - Initial locations page.
===========================================================
*/

require_once __DIR__ . '/../lib/auth.php';
$user = box_require_user('member');

require_once __DIR__ . '/../lib/data.php';
require_once __DIR__ . '/../lib/labels.php';

$owner = box_new_owner($user);
$error = '';
$entry = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    box_require_post();
    $action = $_POST['action'] ?? '';
    $id = is_string($_POST['id'] ?? null) ? $_POST['id'] : '';
    $name = box_location_name($_POST['name'] ?? '');
    $color = $_POST['color'] ?? '';
    $status = 200;
    $saved = updateBoxData(static function (array $data) use ($action, $id, $name, $color, $owner, $user, &$error, &$status): array {
        if ($action !== 'add' && !isset($data['locations'][$owner][$id])) {
            $error = 'Location not found.';
            $status = 404;
            return $data;
        }
        if ($action === 'delete') {
            unset($data['locations'][$owner][$id]);
            foreach ($data['boxes'] as &$box) {
                if (box_owned_by($box, $user) && ($box['location'] ?? '') === $id) {
                    unset($box['location']);
                }
            }
            unset($box);
            return $data;
        }
        $existing = box_find_location(box_locations($data, $owner), $name);
        if ($name === '') {
            $error = 'Enter a location name.';
        } elseif (!box_is_color($color)) {
            $error = 'Choose a color from the list.';
        } elseif ($existing !== null && ($action === 'add' || $existing !== $id)) {
            $error = 'You already have a location with that name.';
        } elseif ($action === 'add') {
            box_add_location($data, $owner, $name, $color);
        } elseif ($action === 'save') {
            $data['locations'][$owner][$id] = ['name' => $name, 'color' => $color];
        }
        return $data;
    });

    if (!$saved) {
        $error = 'Could not save. Try again.';
        $status = 500;
    }
    if ($error === '') {
        header('Location: locations.php', true, 303);
        exit;
    }
    http_response_code($status === 200 ? 422 : $status);
    $entry = $action === 'add' ? $name : '';
}

$data = loadBoxData();
$locations = box_locations($data, $owner);
$counts = [];
foreach ($data['boxes'] as $box) {
    if (box_owned_by($box, $user) && isset($box['location'])) {
        $counts[$box['location']] = ($counts[$box['location']] ?? 0) + 1;
    }
}
$csrf = box_h(box_auth()->csrf());
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Box Locations</title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="container mt-4" style="max-width: 720px">

<a href="index.php" class="d-inline-block fw-semibold text-decoration-none mb-3">&larr; Back to dashboard</a>
<h2>Locations</h2>
<p class="text-body-secondary">Boxes use their location's label color unless you give a box its own color.</p>

<?php if ($error): ?>
  <div class="alert alert-danger" role="alert"><?=box_h($error)?></div>
<?php endif; ?>

<form method="post" class="row g-2 mb-4">
  <input type="hidden" name="csrf" value="<?=$csrf?>">
  <input type="hidden" name="action" value="add">
  <div class="col-12 col-sm">
    <input name="name" class="form-control" maxlength="<?=BOX_LOCATION_MAX?>" placeholder="Garage, shelf 3" aria-label="New location name" value="<?=box_h($entry)?>" required>
  </div>
  <div class="col-8 col-sm-4">
    <select name="color" class="form-select" aria-label="New location color"><?=box_color_options('', 'White (no color)')?></select>
  </div>
  <div class="col-4 col-sm-auto"><button class="btn btn-success w-100">Add</button></div>
</form>

<?php if (!$locations): ?>
  <div class="alert alert-secondary">No locations yet.</div>
<?php endif; ?>

<?php foreach ($locations as $id => $location): ?>
  <div class="card mb-2">
    <div class="card-body p-2">
      <form method="post" class="row g-2 align-items-center">
        <input type="hidden" name="csrf" value="<?=$csrf?>">
        <input type="hidden" name="id" value="<?=box_h((string) $id)?>">
        <div class="col-auto"><?=box_swatch($location['color'])?></div>
        <div class="col">
          <input name="name" class="form-control" maxlength="<?=BOX_LOCATION_MAX?>" aria-label="Location name" value="<?=box_h($location['name'])?>" required>
        </div>
        <div class="col-12 col-sm-3">
          <select name="color" class="form-select" aria-label="Location color"><?=box_color_options($location['color'], 'White (no color)')?></select>
        </div>
        <div class="col-auto"><?=$counts[$id] ?? 0?> boxes</div>
        <div class="col-auto ms-auto">
          <button name="action" value="save" class="btn btn-primary btn-sm">Save</button>
          <button name="action" value="delete" class="btn btn-outline-danger btn-sm" formnovalidate onclick="return confirm('Delete this location? Its boxes are kept.');">Delete</button>
        </div>
      </form>
    </div>
  </div>
<?php endforeach; ?>

<p class="text-body-secondary small mt-3">Version 1.0.0 · Updated 2026-12-24</p>

</body>
</html>
