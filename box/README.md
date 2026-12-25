<!--
File Name: README.md
Author: Jason Lamb (with help from ChatGPT)
Description: QR Box Inventory setup, shared login, storage, and verification.
Revision: 1.1.0
Created Date: 2026-11-19
Modified Date: 2026-12-24
Changelog: 1.1.0 - Document label colors and locations.
  1.0.6 - Add visual examples, hosted application and verified blog links.
  1.0.5 - Document how to rename a box.
  1.0.4 - Document individual item removal and undo.
  1.0.3 - Document batch box creation.
  1.0.2 - Document Create Box layout verification.
  1.0.1 - Document the dashboard link and verification.
  1.0.0 - Document the public lookup page login link and verification.
-->
# QR Box Inventory

Organize physical storage boxes with reusable QR labels and a mobile-friendly contents list. Instead of opening every container to find something, scan its label to see what is inside.

**[Open the hosted application](https://jasr.me/github/box/)** · **[Read the blog post on JasonLamb.me](https://jasonlamb.me/qr-box-inventory-system/)**

## How it works

![Illustrated workflow: storage box label, code lookup and mobile contents list](docs/workflow.svg)

1. Sign in and select **Manage boxes**, then **Create Boxes**.
2. Enter one or more box names (up to 50 at once).
3. Edit each box to add its contents, then print and attach its QR label.
4. Scan the label using a phone camera or enter the box code on the lookup page.
5. Update the contents or rename the box as needed; its existing code and label remain unchanged.

## Inventory dashboard and printable labels

![Illustrated dashboard with example inventory and three label size options](docs/dashboard.svg)

The dashboard displays your own boxes, codes, item counts and last-updated timestamps. Members can create, rename, edit, delete and regenerate QR codes for their own boxes. Viewers can access their own dashboard and print labels.

Labels are squares with the box code, the QR code on white, the box name and its location.

| PDF label option | Labels per page |
| --- | ---: |
| 2.5 x 2.5 in | 12 |
| Small | 16 |
| Medium | 6 |
| Large | 4 |

The illustrations are simplified examples based on the application source, not live screenshots. All inventory shown is fictional, and the illustrated QR symbols are not scannable.

## Locations and label colors

Members can open **Locations** on the dashboard to add, rename, recolor or delete their own locations. Deleting a location keeps its boxes. When creating or editing a box, pick a location or type a new one, and optionally give the box its own color. The dashboard groups boxes by location.

Colors are red, orange, yellow, green, blue, purple, pink, brown and gray. The color of a printed label is the first of these that is set:

1. The **Print labels in** choice on the dashboard (White prints without color).
2. The box's own color.
3. Its location's color.

Otherwise the label is white. Location and color are not shown on the public box page. Color printing is needed, and solid fills use a fair amount of ink.

## Example: seasonal storage

A box named **Christmas Decorations** might contain LED string lights, tree ornaments and stocking holders. Its public contents page displays three items and the last-updated timestamp. The code `BOXAB12CD` illustrates the format; it is not a verified live record.

## Privacy and technology

Public lookup pages are accessible without login. Do not list sensitive or valuable inventory details that you would not want a person with the QR link to see. Editing requires authorized access. The application uses PHP, Bootstrap, JSON file storage and shared User Management; no database server is required.

The repository directory is `box/`. It serves public QR lookup pages and a protected inventory dashboard. The live URL may have a different path; register the actual deployed path in User Management.

## Shared login

The dashboard uses the `box` project in `user-management`. Register that project with the URL path where this app is deployed, then grant users `viewer` or `member` access. A viewer can open their dashboard and print labels. A member can also create, edit, delete, and regenerate QR codes for their own boxes. Project admins have the same per-owner box scope; central account roles do not grant access to other owners' boxes.

Select **Manage boxes** on the public Box Lookup page to open the protected inventory dashboard. If signed out, you will be prompted to sign in. You can also select **Log in** to start shared sign-in. `admin/login.php` redirects to the central sign-in page. Signing out of the dashboard signs out of the shared session in that browser. The old `data/users.json` password file is no longer read by the app. Public QR lookup pages and generated QR images remain public; use codes only for information intended to be visible to anyone holding a sticker or link.

New boxes store the central immutable account ID in `owner` as `id:<central-id>`. The checked-in boxes and old login were demo data, so no legacy ownership migration is needed. A valid sample lives in `examples/boxes.example.json`; runtime `data/boxes.json` starts empty and is ignored by Git.

## Rollout

1. Deploy `box/`, `user-management/`, and `1-Framework/` together. The application can be mounted at `/box/` or `/boxes/`; register its actual path under project ID `box` in User Management.
2. Grant intended accounts `viewer` or `member` access. Sign in once to complete any required password change.
3. Confirm the dashboard starts empty, create a box, and verify QR generation, PDF labels, logout, and account disable/revocation. Public lookup remains available without login.

If a separate installation has real legacy boxes, do not deploy this version over it without first designing an explicit owner migration. Matching usernames do not transfer ownership.

## Storage and hosting

`box/data/.htaccess` denies direct HTTP access to the data directory on Apache/LiteSpeed. Confirm the live server returns 403 for a temporary test JSON file before storing box records there. The PHP built-in test server ignores `.htaccess`. On nginx, add an equivalent deny rule or keep data outside the web root. PHP must be able to write `boxes.json` and `qrcodes/`.

`box/data/*.json` is ignored by Git. Keep runtime box records out of deployment cleanup and back them up after the first real box is created. The old demo `users.json` file is no longer part of the project.

## Verification

Open the public lookup page while signed out and select **Log in**. Confirm that shared sign-in opens and returns you to the Box dashboard after signing in with an authorized account. Return to the lookup page, select **Manage boxes**, and confirm that the dashboard opens directly and offers **Create Box** for members.

Run `node box/tests/shared-auth.test.cjs` and PHP syntax checks before deployment. The isolated HTTP test exercises sign-in, project permissions, ownership, CSRF, old entry points, logout, and revocation using disposable data. It stubs QR rendering because the local PHP runtime may lack GD. Check actual QR generation and PDF output on the host.

With member access, open **Create Boxes** on the dashboard. Enter one box name per line, up to 50. Blank lines are skipped. All boxes are saved together with separate codes. If any QR is missing, use **Generate Missing QR Codes** from the dashboard. On desktop and mobile, check that the name field and submit button fit, that submitting returns you to the dashboard with the boxes listed, and that **Back to dashboard** exits without saving.

On the dashboard, select **Edit Box** and change **Box name** to rename a box while keeping its code and QR label. Use the free-text field to edit the list or choose **Remove** beside an individual item. **Undo last removal** restores it until you edit the text again. **Save Changes** applies the draft, and **Cancel** discards it.

## Changelog

- 1.4.0 (2026-12-24) Added locations, nine label colors, square labels and a 2.5 in size. Dashboard, Create Box and Edit Box updated.
- README 1.0.6 (2026-12-14) Added illustrative workflow and dashboard graphics, usage examples, and blog link. Documentation only.

- Edit Box page 1.3.0 (2026-11-20) Added box renaming.
- Edit Box page 1.2.0 (2026-11-20) Added individual draft removal and undo.
- Create Box page 1.3.0 (2026-11-20) Added batch creation and dashboard confirmation.
- Create Box page 1.2.1 (2026-11-20) Restyled the form to match the lookup and dashboard pages.
- 1.3.2 (2026-11-20) Added a Manage boxes link to the inventory dashboard.
- 1.3.1 (2026-11-20) Added a login link to the public Box Lookup page.
