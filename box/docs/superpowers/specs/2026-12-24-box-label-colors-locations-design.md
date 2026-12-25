<!--
File Name     : 2026-12-24-box-label-colors-locations-design.md
Author        : Jason Lamb (with help from Claude)
Description   : Design for colored QR labels and box locations.
Revision      : 1.1.0
Created Date  : 2026-12-24
Modified Date : 2026-12-24
Changelog     :
  Rev 1.1.0 - Approved with more colors; implemented.
  Rev 1.0.0 - Initial design.
-->
# Box: colored labels and locations

## Intent

Print QR labels as solid color squares (like the QRSmartLabels reference photos)
and record where each box is, so a box can be picked out and found at a glance.

## Approaches

| Approach | Trade-off |
| --- | --- |
| A. Color per box, typed location | Flexible, but colors can drift within a location. |
| B. Color follows a saved location | Consistent, but needs a location screen. |
| C. Color picked at print time | Least work, but not saved. |
| **D. All three (chosen by Jason)** | Most flexible; needs a clear priority rule. |

## Color priority

Print-time choice, then the box's own color, then its location's color, then white.

Colors are fixed: red, orange, yellow, green, blue, purple, pink, brown, gray.
White means no color.

## Behavior

- **Locations page (new, members):** add, rename, recolor and delete your own
  locations. Deleting one leaves its boxes with no location.
- **Create and edit box:** pick a saved location or type a new one (a new one
  starts with no color). Pick a box color or "Use location color" (default).
  In batch create, the choice applies to every box in the batch.
- **Dashboard:** boxes grouped by location with a color bar, "No location" last.
  A print color menu offers "Saved colors" (default), red, green, blue, yellow, white.
- **Labels:** color fill, box code on top, QR in a white square, box name and
  location underneath, black text. Long text is cut off with "...".
- **Sizes:** new 2.5 x 2.5 in size (12 per letter page). Small, medium and large
  keep their current labels-per-page (16, 6, 4) in the new style.

## Data

In `data/boxes.json`:

- `locations.<owner>.<id> = { name, color }`
- each box gains optional `location` (id) and `color`

Existing boxes need no migration. Box codes and QR links do not change.

## Constraints and non-goals

- Location and color do not appear on the public box page.
- Each user sees and changes only their own locations; all changes require
  member access and a CSRF token.
- Not included: custom colors, bulk reassignment of existing boxes.

## Verification

- PHP syntax checks.
- Extend `tests/shared-auth.test.cjs` for location ownership, permissions, CSRF
  and the color priority.
- Check the printed PDF and scan a label of each color on the host
  (the local PHP may lack GD).

## Left to the builder

File layout, exact dimensions and color values, README and version updates.
