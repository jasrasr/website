<!--
File Name: README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Christmas quiz usage and validation.
Revision: 1.5.0
Created Date: 2026-12-03
Modified Date: 2026-12-03
Changelog: 1.5.0 - Comedy riddles. 1.4.0 - Independent category and difficulty. 1.3.0 - Expert secular round. 1.2.0 - Expert round. 1.1.0 - Public server-backed editor. 1.0.0 - Initial release.
-->
# Christmas Trivia

Host-operated middle-school quiz with 70 questions (40 Christian, 30 Secular), with independent Easy, Medium, Hard and Expert difficulty levels.. Intended deployment: https://jasr.me/github/christmas-quiz/ after approval and sync.

## Usage

Serve this directory via HTTP, e.g. from the repo root run `php -S localhost:8080` and open `http://localhost:8080/christmas-quiz/`. Requires PHP 8.1+ and writable storage/; no account, secrets or database required. Select categories and difficulty levels independently (Expert is off by default), timer (5–300 seconds), limit, and randomization. Start game; answers appear with the timer. Time expiration does not reveal the answer. Use Reveal Answer, then Next. Keyboard shortcuts: arrows for previous/next, R reveal, space pause (when not focused on a control).

Open TV display in a second window of the same browser/profile and origin, move it onto the TV via extended desktop, and use browser fullscreen (F11 where supported). The host controls the game. This is not remote multi-device synchronization. Use one host window at a time.

Open admin.php or Manage questions to add, edit question text and all four answers, set the correct answer, category and difficulty, duplicate, delete, disable, search, and import/export JSON. Saves write the full shared bank atomically through the framework JsonStore to storage/questions.json (records envelope), created on the first successful save. The tracked questions.json provides defaults until then. Existing browser-only edits are not automatically migrated; export/import any existing changes before upgrading. All browsers read the shared bank on load; reload to see other edits. Stale writes are rejected; reload before retrying. The runtime file and lock are ignored by Git; preserve them during deployment. Verify storage/.htaccess denies HTTP access on Hostinger. **No authentication: anyone who can reach the app/API can change or delete every question.** This is suitable only for temporary trusted use; export backups and restrict access before public use. TV synchronization remains same-browser only. The quiz is not a secure anti-cheating system.

## Category and difficulty

Each record has separate `category` (Christian or Secular) and `difficulty` (Easy, Medium, Hard or Expert) fields. Default counts: Christian 8 easy, 12 medium, 10 hard, 10 expert; Secular 15 easy (including ten comedy riddles), 4 medium, 1 hard, 10 expert. Difficulty ratings are editorial estimates and can be changed in admin. Legacy runtime records and imported backups without difficulty are mapped by original category: Biblical/Secular → Medium, Advanced Biblical → Hard, Expert Biblical/Secular → Expert. Existing records are normalized on read and persisted on next successful save; IDs, content and answers remain unchanged. Previously customized banks are not replaced by new defaults.

## Manual validation (not yet executed)

- Verify all 70 default questions and category/difficulty counts; default selection excludes 20 expert questions. Test Christian-only, Secular-only, mixed categories and individual difficulty selections. Import a legacy backup and verify migration, then edit and reload a difficulty.
- Start with 5 seconds, wait until Time, verify no reveal, then reveal and check correct answer and reference.
- Pause/resume/reset, previous/next/finish, and randomize answers; verify correct choice follows shuffled answer.
- Open TV window, check sync, no controls, legibility at 1080p and 720p, and full-screen behavior.
- Edit, duplicate, disable, delete, add; reload and verify persistence. Export then import; reject malformed or duplicate-ID files.
- Test unwritable storage, missing defaults and empty category selection. Verify edits survive browser changes, two editors cannot silently overwrite each other, invalid API payloads fail, and direct HTTP access to storage is denied.
- Confirm generated project index before merging and check deployed URL after sync.

## Changelog

### 1.5.0 — 2026-12-03
- Add ten easy secular comedy riddles with an optional Comedy style field, editable in admin, and an Include comedy riddles game toggle (on by default). The answers are intended punchlines rather than objective trivia. Test the toggle and edit/import/export of the style field. Existing saved banks are preserved.

### 1.4.0 — 2026-12-03
- Separate category and difficulty in the bank, API, editor and game filters; expert questions opt-in; preserve 30-second default and migrate legacy records without replacing saved edits.

### 1.3.0 — 2026-12-03
- Add ten expert secular questions with source references. Preserve existing runtime banks and the 30-second default.

### 1.2.0 — 2026-12-03
- Add ten expert questions; retain a uniform default of 30 seconds per question. Existing server banks are preserved, so import the updated defaults or manually add the new questions if already customized.

### 1.1.0 — 2026-12-03
- Public admin entry and shared JSON persistence with validation, atomic writes and stale-edit detection.

### 1.0.0 — 2026-12-03
- Initial host dashboard, local question management, synchronized same-browser display and seed bank.
