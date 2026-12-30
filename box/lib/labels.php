<?php
/*
===========================================================
 File Name: labels.php
 Author: Jason Lamb (with help from Claude)
 Created Date: 2026-12-24
 Modified Date: 2026-12-24
 Revision: 1.0.0

 Description:
   Label colors and per-user box locations.

 Changelog:
   Rev 1.0.0 - Initial colors, locations and color priority.
===========================================================
*/

declare(strict_types=1);

/** Fixed, easy-to-tell-apart label colors. */
const BOX_COLORS = [
    'red'    => ['name' => 'Red',    'hex' => 'E53935'],
    'orange' => ['name' => 'Orange', 'hex' => 'FB8C00'],
    'yellow' => ['name' => 'Yellow', 'hex' => 'FFD600'],
    'green'  => ['name' => 'Green',  'hex' => '43A047'],
    'blue'   => ['name' => 'Blue',   'hex' => '1E88E5'],
    'purple' => ['name' => 'Purple', 'hex' => '8E24AA'],
    'pink'   => ['name' => 'Pink',   'hex' => 'F8A5C2'],
    'brown'  => ['name' => 'Brown',  'hex' => '795548'],
    'gray'   => ['name' => 'Gray',   'hex' => 'B0B0B0'],
];

const BOX_LOCATION_MAX = 60;

function box_h(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** An empty string means "no color". */
function box_is_color(mixed $color): bool
{
    return $color === '' || (is_string($color) && isset(BOX_COLORS[$color]));
}

/** @return int[] red, green, blue; white when there is no color. */
function box_color_rgb(string $color): array
{
    $hex = BOX_COLORS[$color]['hex'] ?? 'FFFFFF';
    return array_map('hexdec', str_split($hex, 2));
}

/** One owner's locations, sorted by name. */
function box_locations(array $data, string $owner): array
{
    $locations = $data['locations'][$owner] ?? [];
    uasort($locations, static fn(array $a, array $b): int => strnatcasecmp($a['name'], $b['name']));
    return $locations;
}

function box_find_location(array $locations, string $name): ?string
{
    foreach ($locations as $id => $location) {
        if (strcasecmp($location['name'], $name) === 0) {
            return (string) $id;
        }
    }
    return null;
}

/** Trim, collapse whitespace and limit the length of a location name. */
function box_location_name(mixed $name): string
{
    if (!is_string($name)) {
        return '';
    }
    $name = trim((string) preg_replace('/\s+/', ' ', $name));
    preg_match('/^.{0,' . BOX_LOCATION_MAX . '}/u', $name, $match);
    return rtrim($match[0] ?? '');
}

function box_add_location(array &$data, string $owner, string $name, string $color = ''): string
{
    do {
        $id = 'LOC' . strtoupper(bin2hex(random_bytes(3)));
    } while (isset($data['locations'][$owner][$id]));
    $data['locations'][$owner][$id] = ['name' => $name, 'color' => $color];
    return $id;
}

/**
 * Apply the submitted location fields to a box. A typed name wins over the
 * picked one and is created if needed. Returns false for an unknown location.
 */
function box_apply_location(array &$data, array &$box, string $owner, mixed $selected, mixed $typed): bool
{
    $name = box_location_name($typed);
    if ($name !== '') {
        $box['location'] = box_find_location(box_locations($data, $owner), $name)
            ?? box_add_location($data, $owner, $name);
    } elseif ($selected === '') {
        unset($box['location']);
    } elseif ($selected !== null) {
        if (!is_string($selected) || !isset($data['locations'][$owner][$selected])) {
            return false;
        }
        $box['location'] = $selected;
    }
    return true;
}

function box_apply_color(array &$box, string $color): void
{
    if ($color === '') {
        unset($box['color']);
    } else {
        $box['color'] = $color;
    }
}

/**
 * Priority: print-time choice, box color, location color, none.
 * $override is null for "saved colors", or 'white' to force no color.
 */
function box_effective_color(array $box, array $locations, ?string $override = null): string
{
    if ($override === 'white') {
        return '';
    }
    foreach ([$override, $box['color'] ?? '', $locations[$box['location'] ?? '']['color'] ?? ''] as $color) {
        if (is_string($color) && isset(BOX_COLORS[$color])) {
            return $color;
        }
    }
    return '';
}

function box_color_options(string $selected, string $emptyLabel): string
{
    $html = '<option value="">' . box_h($emptyLabel) . '</option>';
    foreach (BOX_COLORS as $key => $color) {
        $html .= '<option value="' . $key . '"' . ($key === $selected ? ' selected' : '') . '>' . $color['name'] . '</option>';
    }
    return $html;
}

function box_swatch(string $color): string
{
    [$r, $g, $b] = box_color_rgb($color);
    $title = BOX_COLORS[$color]['name'] ?? 'White';
    return '<span class="d-inline-block border rounded-1 align-middle" style="width:1em;height:1em;background:rgb('
        . "$r,$g,$b" . ')" title="' . $title . '" role="img" aria-label="' . $title . ' label"></span>';
}
