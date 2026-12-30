<?php
/*
===========================================================
 File: admin/print_qr_pdf.php
 Author: Jason Lamb (with help from AI)
 Created: 2026-01-18
 Modified: 2026-12-24
 Revision: 2.0

 Description:
   Generates a printable PDF of QR code labels for all boxes
   owned by the current user. Supports multiple label sizes
   selectable via query string.

 Size Modes (square labels):
   standard = 2.5 in (12 per page)
   small    = 47 mm  (16 per page)
   medium   = 80 mm  (6 per page)
   large    = 95 mm  (4 per page)

 Color:
   ?color=red|orange|...|white overrides the saved colors.

 Changes:
   Rev 1.0 - Initial printable QR label PDF
   Rev 1.1 - Added size modes + fixed column-aware layout
   Rev 1.2 - add authorization
   Rev 2.0 - Solid color square labels with location
===========================================================
*/

require_once __DIR__ . '/../lib/auth.php';
$user = box_require_user();

date_default_timezone_set('America/New_York');

require_once __DIR__ . '/../lib/data.php';
require_once __DIR__ . '/../lib/fpdf.php';
require_once __DIR__ . '/../lib/labels.php';

// size => [label side in mm, columns, rows]
$sizes = [
    'standard' => [63.5, 3, 4],
    'small'    => [47, 4, 4],
    'medium'   => [80, 2, 3],
    'large'    => [95, 2, 2],
];
$sizeMode = $_GET['size'] ?? 'small';
if (!is_string($sizeMode) || !isset($sizes[$sizeMode])) {
    $sizeMode = 'small';
}
[$side, $columns, $rows] = $sizes[$sizeMode];

$override = $_GET['color'] ?? '';
$override = is_string($override) && ($override === 'white' || isset(BOX_COLORS[$override])) ? $override : null;

$data      = loadBoxData();
$locations = box_locations($data, box_new_owner($user));

// Only this user's boxes that have a QR image, ordered by location then name.
$boxes = [];
foreach ($data['boxes'] ?? [] as $code => $box) {
    if (box_owned_by($box, $user) && is_file(__DIR__ . '/../qrcodes/' . $code . '.png')) {
        $box['code'] = (string) $code;
        $box['place'] = $locations[$box['location'] ?? '']['name'] ?? '';
        $boxes[] = $box;
    }
}
usort($boxes, static fn(array $a, array $b): int =>
    [$a['place'] === '', strtolower($a['place']), strtolower($a['name'] ?? '')]
    <=> [$b['place'] === '', strtolower($b['place']), strtolower($b['name'] ?? '')]);

/** Print one centered line, shortened with "..." if it does not fit. */
function box_pdf_line(FPDF $pdf, float $x, float $y, float $width, string $text, float $points, string $style): void
{
    // The built-in PDF fonts are Windows-1252, not UTF-8.
    $converted = function_exists('iconv') ? @iconv('UTF-8', 'windows-1252//TRANSLIT//IGNORE', $text) : false;
    $text = $converted === false ? (string) preg_replace('/[^\x20-\x7E]/', '?', $text) : $converted;

    $pdf->SetFont('Arial', $style, $points);
    if ($pdf->GetStringWidth($text) > $width - 2) {
        while ($text !== '' && $pdf->GetStringWidth($text . '...') > $width - 2) {
            $text = substr($text, 0, -1);
        }
        $text .= '...';
    }
    $pdf->SetXY($x, $y);
    $pdf->Cell($width, $points * 0.4, $text, 0, 0, 'C');
}

$pdf = new FPDF('P', 'mm', 'Letter');
$pdf->SetAutoPageBreak(false);
$pdf->AddPage();

$gap    = 3;
$startX = ($pdf->GetPageWidth() - ($columns * $side + ($columns - 1) * $gap)) / 2;
$startY = ($pdf->GetPageHeight() - ($rows * $side + ($rows - 1) * $gap)) / 2;

foreach ($boxes as $index => $box) {
    $slot = $index % ($columns * $rows);
    if ($index > 0 && $slot === 0) {
        $pdf->AddPage();
    }
    $x = $startX + ($slot % $columns) * ($side + $gap);
    $y = $startY + intdiv($slot, $columns) * ($side + $gap);

    $color = box_effective_color($box, $locations, $override);
    [$r, $g, $b] = box_color_rgb($color);
    $pdf->SetFillColor($r, $g, $b);
    $pdf->SetDrawColor(180, 180, 180);
    // White labels get an outline so there is something to cut along.
    $pdf->Rect($x, $y, $side, $side, $color === '' ? 'D' : 'F');

    // Black or white text, whichever reads better on this fill.
    $ink = (0.299 * $r + 0.587 * $g + 0.114 * $b) > 135 ? 0 : 255;
    $pdf->SetTextColor($ink, $ink, $ink);

    // The QR code stays black on white so it scans on every color.
    $qrSide = $side * 0.62;
    $qrX = $x + ($side - $qrSide) / 2;
    $qrY = $y + $side * 0.17;
    $pdf->SetFillColor(255, 255, 255);
    $pdf->Rect($qrX, $qrY, $qrSide, $qrSide, 'F');
    $pdf->Image(__DIR__ . '/../qrcodes/' . $box['code'] . '.png', $qrX, $qrY, $qrSide, $qrSide);

    box_pdf_line($pdf, $x, $y + $side * 0.05, $side, $box['code'], $side * 0.27, 'B');
    box_pdf_line($pdf, $x, $y + $side * 0.815, $side, $box['name'] ?? 'Unnamed Box', $side * 0.17, 'B');
    if ($box['place'] !== '') {
        box_pdf_line($pdf, $x, $y + $side * 0.905, $side, $box['place'], $side * 0.14, '');
    }
}

$pdf->Output('I', 'storage-box-qr-labels-' . $sizeMode . '.pdf');
