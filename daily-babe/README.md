# Baby Daily Photo Tracker

A mobile-first PHP/JSON gallery for one baby photo per day. Daily Babe uses the site-wide User Management service for adult accounts and keeps baby galleries, photos, and metadata isolated inside the project.

## Included in v2.9.0

- Central User Management sign-in, password changes, sessions, and account status
- Multiple babies and multiple adults, with per-gallery membership
- Central `viewer`, `member`, and `admin` project roles
- Daily or backdated JPEG, PNG, and WebP uploads
- One photo per calendar date
- Editable due date, actual birth date, birth time, length to hundredths of an inch, and weight
- Optional Boy/Girl selection with a subtle blue or pink gallery theme
- Day numbering based on actual birth date when present
- Missing-day and streak tracking
- Collage and animated GIF exports with a day label on every image
- Private, unlisted, and public gallery visibility
- Public links based on first name and birthday, such as `hudson-11022026`
- Atomic JSON writes, protected image delivery, request IDs, and audit events
- Optional daily missing-photo email reminders through authenticated Titan SMTP
- Optional missing-photo SMS reminders through Twilio, with per-gallery recipient and independent retry tracking
- Lazy 720-pixel WebP gallery thumbnails while enlarged views and exports use the original photo
- Per-photo editable captions plus gallery-crop focus, 100–300% zoom, and 90° rotation controls that also carry into public tiles, collages, and GIFs
- In-app SMTP delivery testing and Hostinger cron-job status diagnostics

Thumbnail generation requires PHP GD with JPEG, PNG, and WebP support. If it is unavailable, galleries safely fall back to the original image. Existing photos receive cached thumbnails automatically the first time a gallery tile requests them.

## Authentication and permissions

Daily Babe does not store usernames, password hashes, or its own login session. It connects to `1-Framework` shared identity using the project slug `daily-babe`.

| Central project role | Daily Babe access |
| --- | --- |
| Viewer | View assigned galleries and exports |
| Member | Viewer access plus uploads, deletions, and settings |
| Admin / Super Admin | All galleries plus baby creation and gallery membership management |

Create and maintain people, passwords, account status, and project roles in User Management. In Daily Babe, an admin assigns eligible central users to one or more baby galleries. The baby's name is gallery metadata, not a person's login name.

The first signed-in central administrator automatically registers the project, creates a fresh first gallery, and becomes able to configure access. Non-admin users must have both central Daily Babe project access and at least one local gallery assignment.

## Clean v2 cutover

Version 2 uses a new storage namespace and intentionally does not migrate the earlier test galleries:

```text
storage/central/
├── data/state.json
├── logs/
└── babies/<random-baby-id>/
    ├── data/settings.json
    ├── data/entries.json
    ├── uploads/
    └── backups/
```

Old runtime files under `storage/data/` and `storage/babies/` are ignored by v2. They may remain on Hostinger temporarily, but they are not read or exposed by the application. Hostinger's nightly backup provides recovery coverage during the cutover.

## Install and rollout

1. Deploy the repository so `daily-babe`, `user-management`, and `1-Framework` remain sibling folders.
2. Ensure PHP can write to `daily-babe/storage/` and the central User Management storage location.
3. Sign in through User Management with a central administrator account.
4. Open `https://jasr.me/github/daily-babe/` to register the project and initialize the first clean gallery.
5. In User Management, grant adults the appropriate `daily-babe` project role.
6. In Daily Babe Settings → Manage users, assign non-admin adults to baby galleries.
7. Verify sign-out, role enforcement, gallery isolation, and public sharing on Hostinger.

The due date powers the pre-birth countdown and the early/on-time/late message. Once an actual birth date is entered, that date controls Day 1, age, and missing-day calculations; the due date does not renumber photos.

## Gallery visibility

Choose a visibility setting for each baby in Settings:

| Setting | Who can view |
| --- | --- |
| Private | Assigned signed-in users only; public gallery and image links return 404. |
| Unlisted | Anyone with the opaque link who enters the baby’s name and birth date; absent from the public gallery list. |
| Public | Anyone with the readable first-name/birthday link; also listed at `public.php` with no sign-in or prompt. |

Public links keep this format:

```text
https://jasr.me/github/daily-babe/public.php?baby=hudson-11022026
```

Unlisted links use an opaque identifier that contains neither the baby’s name nor birth date. Opening one displays a prompt, and its photo endpoint remains unavailable until the visitor enters matching details in that browser session. The former name-and-birthday URL stops working when a gallery is unlisted. Public galleries retain the readable `firstname-MMDDYYYY` URL and open without a prompt.

The shared page is read-only. Visitors can select a photo to view its full-size original fitted within the screen, then press Escape or the X button to return to the gallery. Switching to Private immediately disables both the shared page and its image endpoint. It cannot remove copies that visitors saved while sharing was on.

## Backups and privacy

Runtime photos, central membership data, logs, and settings are ignored by Git. Hostinger performs a nightly backup, but a manual pre-rollout copy is still recommended before deleting old runtime folders. The included Apache rules deny browser access to `storage/` and `config/`.

## Missing-photo email and SMS reminders

Each gallery can enable missing-photo reminders at three daily times, defaulting to 12:00 PM, 4:00 PM, and 8:00 PM. Enter one or more email recipients and optionally enable an SMS recipient. At each slot, the scheduled checker sends enabled channels only when that calendar day still has no photo. Adding the photo stops all later reminders for that day. A private delivery ledger prevents duplicates for each gallery, date, time, and delivery channel. Every reminder includes a link that selects the correct baby, opens the add-photo dialog, and preselects the missing date. The link still requires central sign-in and permission to that gallery.

Copy `config/config.example.php` to the ignored `config/config.php` on Hostinger. Add the Titan mailbox password for email, and add Twilio credentials for SMS only if you want that channel:

```php
'smtp' => [
    'host' => 'smtp.titan.email',
    'port' => 465,
    'encryption' => 'ssl',
    'authentication' => true,
    'username' => 'notifications@justjason.fyi',
    'password' => 'YOUR_TITAN_MAILBOX_PASSWORD',
    'from_email' => 'notifications@justjason.fyi',
    'from_name' => 'Daily Babe',
],
'twilio' => [
    'account_sid' => 'ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
    'auth_token' => 'YOUR_TWILIO_AUTH_TOKEN',
    'from_number' => '+12165550123',
],
```

The Twilio number must be SMS-capable and formatted as E.164. In each baby’s Settings, enable text reminders and enter the destination number in E.164 format. Keep the Account SID and Auth Token in `config/config.php` only; do not paste the Auth Token into chat or commit the config file. US recipients may require your Twilio number and messaging use case to complete A2P 10DLC or toll-free verification before delivery.

Do not commit `config/config.php`. Test delivery from the Hostinger terminal with:

```text
php /ABSOLUTE/PATH/github/daily-babe/send-missing-photo-reminders.php --test YOUR_EMAIL_ADDRESS
php /ABSOLUTE/PATH/github/daily-babe/send-missing-photo-reminders.php --test-sms +12165550123
```

Hostinger PHP must have OpenSSL stream support enabled for the SSL connection on port 465.

You can also test email delivery from a phone: save the reminder recipients, then open **Settings → Send test email**. Use **Check scheduler status** to confirm the cron job has actually run. SMTP being configured and a test message succeeding do not start the schedule by themselves; the cron job below is still required.

Then create a Hostinger cron job that runs every 15 minutes:

```text
php /ABSOLUTE/PATH/github/daily-babe/send-missing-photo-reminders.php
```

The script uses the configured `America/New_York` timezone and checks the most recent due reminder slot. With a cron interval of 15 minutes, it sends each enabled channel once per slot and exits without sending when today already has a photo.

## Validation checklist

- Sign in through User Management and open Daily Babe without a second login.
- Confirm password changes occur only in User Management.
- Confirm a viewer cannot upload, delete, or change settings.
- Confirm a member can edit only an assigned gallery.
- Confirm an admin can add babies and manage assignments.
- Confirm an unassigned user receives a clear 403 response.
- Confirm private `image.php` requests require central access and gallery membership.
- Confirm public URLs work only while sharing is enabled.
- Confirm collage and GIF exports retain day labels.
- Enable email or SMS reminders, run the relevant email/SMS test, and confirm the scheduled check sends once per enabled channel when today is missing.

