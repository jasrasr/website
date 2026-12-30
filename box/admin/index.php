<?php
/*
===========================================================
 File Name: admin/index.php
 Author: Jason Lamb (with help from ChatGPT)
 Created Date: 2026-01-18
 Modified Date: 2026-12-24
 Revision: 1.4.0

 Description:
   Admin dashboard for managing storage boxes.
   Displays all boxes owned by the logged-in user, including
   item count, last updated timestamp (local timezone),
   and available actions (edit, generate QR).

 Changelog:
   Rev 1.4.0 - Group boxes by location, show label colors, choose print color and size.
   Rev 1.3.2 - Label the box editor for names and contents.
   Rev 1.3.1 - Show batch creation results.
   Rev 1.0 - Initial admin dashboard listing boxes
   Rev 1.1 - Added local timezone timestamp formatting
   Rev 1.2 - add links for mulitple print sizes
   Rev 1.3 - add authorization
===========================================================
*/

require_once __DIR__ . '/../lib/auth.php';
$user = box_require_user();
$currentUser = $user['username'];
$canEdit = box_auth()->can('box', 'member');
$csrf = htmlspecialchars(box_auth()->csrf(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

date_default_timezone_set('America/New_York');

require_once __DIR__ . '/../lib/data.php';
require_once __DIR__ . '/../lib/util.php';
require_once __DIR__ . '/../lib/labels.php';


$data = loadBoxData();
$boxes = $data['boxes'] ?? [];
?>
<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Box Dashboard</title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="container mt-4">

<div class="mb-3 text-end">
  Logged in as <strong><?=htmlspecialchars($currentUser)?></strong> |
  <form method="post" action="logout.php" class="d-inline">
    <input type="hidden" name="csrf" value="<?=$csrf?>">
    <button type="submit" class="btn btn-link p-0">Logout</button>
  </form>
</div>


<h2>Your Storage Boxes</h2>

<?php
$created = filter_input(INPUT_GET, 'created', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 50]]);
$missing = filter_input(INPUT_GET, 'missing_qr', FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 50]]);
?>
<?php if ($created): ?>
  <div class="alert alert-success" role="status"><?=$created === 1 ? '1 box created.' : $created . ' boxes created.'?></div>
  <?php if ($missing > 0 && $missing <= $created): ?>
    <div class="alert alert-warning" role="alert">
      Some QR codes could not be generated. Use Generate Missing QR Codes to try again.
    </div>
  <?php endif; ?>
<?php endif; ?>

<?php if ($canEdit): ?><a href="create_box.php" class="btn btn-success mb-3">+ Create Boxes</a><?php endif; ?>

<?php if ($canEdit): ?><a href="locations.php" class="btn btn-outline-success mb-3">Locations</a><?php endif; ?>

<form method="get" action="print_qr_pdf.php" class="d-flex flex-wrap align-items-center gap-2 mb-3">
  <label for="print-color" class="fw-semibold">Print labels in</label>
  <select id="print-color" name="color" class="form-select w-auto">
    <?=box_color_options('', 'Saved colors')?>
    <option value="white">White</option>
  </select>
  <button name="size" value="standard" class="btn btn-primary">2.5&Prime; (12 / page)</button>
  <button name="size" value="small" class="btn btn-outline-primary">Small (16 / page)</button>
  <button name="size" value="medium" class="btn btn-outline-primary">Medium (6 / page)</button>
  <button name="size" value="large" class="btn btn-outline-primary">Large (4 / page)</button>
</form>

<?php if ($canEdit): ?>
<form method="post" action="generate_missing_qr.php">
  <input type="hidden" name="csrf" value="<?=$csrf?>">
  <button class="btn btn-outline-secondary mb-3">Generate Missing QR Codes</button>
</form>
<?php endif; ?>

<?php
$locations = box_locations($data, box_new_owner($user));
$groups = array_fill_keys(array_keys($locations), []) + ['' => []];
foreach ($boxes as $code => $box) {
    if (!box_owned_by($box, $user)) continue;
    $id = $box['location'] ?? '';
    $groups[isset($locations[$id]) ? $id : ''][$code] = $box;
}
?>
<?php foreach ($groups as $id => $group): ?>
  <?php if (!$group) continue; ?>
  <?php [$r, $g, $b] = box_color_rgb($locations[$id]['color'] ?? 'gray'); ?>
  <h3 class="h5 ps-2 py-1" style="border-left: .6rem solid rgb(<?="$r,$g,$b"?>)">
    <?=box_h($locations[$id]['name'] ?? 'No location')?>
  </h3>
  <div class="table-responsive">
  <table class="table table-bordered table-striped">
  <thead>
  <tr>
    <th>Label</th>
    <th>Box Name</th>
    <th>Code</th>
    <th>Items</th>
    <th>Last Updated</th>
    <th>Actions</th>
  </tr>
  </thead>
  <tbody>

  <?php foreach ($group as $code => $box): ?>
    <tr>
      <td><?=box_swatch(box_effective_color($box, $locations))?></td>
      <td><?=htmlspecialchars($box['name'])?></td>
      <td><?=htmlspecialchars($code)?></td>
      <td><?=intval($box['count'])?></td>
      <td><?=htmlspecialchars(formatTimestampLocal($box['updated']))?></td>
      <td>
      <?php if ($canEdit): ?>
        <a href="edit_box.php?c=<?=urlencode($code)?>" class="btn btn-sm btn-primary mb-1">
          Edit Box
        </a>
        <form method="post" action="generate_qr.php" class="d-inline">
          <input type="hidden" name="csrf" value="<?=$csrf?>">
          <input type="hidden" name="code" value="<?=box_h((string) $code)?>">
          <button class="btn btn-sm btn-outline-secondary">Generate QR</button>
        </form>
        <form method="post" action="delete_box.php" class="d-inline" onsubmit="return confirm('Delete this box permanently?');">
          <input type="hidden" name="csrf" value="<?=$csrf?>">
          <input type="hidden" name="code" value="<?=box_h((string) $code)?>">
          <button class="btn btn-sm btn-danger">Delete</button>
        </form>
      <?php endif; ?>
      </td>
    </tr>
  <?php endforeach; ?>

  </tbody>
  </table>
  </div>
<?php endforeach; ?>

</body>
</html>
