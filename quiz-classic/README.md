<h1 align="center">Classic Quiz</h1>

<p align="center">Host a timed multiple-choice quiz on a TV and control it from a phone or computer.</p>

<p align="center">
  <a href="https://jasr.me/github/quiz-classic/"><strong>Play Classic</strong></a> ·
  <a href="../quiz-jeopardy/README.md"><strong>Jeopardy Quiz</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#changelog">Changelog</a>
</p>

## Quick start

1. Open Classic Quiz, choose a theme, and select your questions.
2. Select **Share TV link** and open it on the display computer. To set up now and host later, select **Save game setup** and keep both links.
3. Start the game from the host page. If you saved a setup, open the **Private host link** on your phone and select **Start saved game**.

The default bank includes 82 questions. **Year-round** is the default theme. Choose **Christmas** for the festive background, header, and waiting animation. The TV uses the theme from the saved setup.

## Design previews

These concept images show the visual direction for each view. Use the play links above to see the current interface.

<p align="center">
  <img src="assets/classic-screenshot.jpeg" width="900" alt="Classic Quiz design preview with a timed multiple-choice question on a TV and host controls on a laptop">
  <br><sub>Classic mode · Multiple-choice questions and a countdown for the audience.</sub>
</p>

<p align="center">
  <img src="assets/admin-screenshot.jpeg" width="900" alt="Host dashboard concept with a question, a timer, and game controls">
  <br><sub>Host dashboard concept · A dedicated view for managing questions and controlling play.</sub>
</p>

## Usage

Select categories and difficulty levels independently (Expert is off by default), then check individual questions or Select visible/Clear visible. The selection starts empty; filtering hides but retains selections, and only currently eligible selected questions play. The default limit is 20 (0 plays all selected), default timer is 30 seconds, and the setup estimates total time using 10 seconds per reveal/transition. Twenty questions at these defaults take about 13 minutes 20 seconds, leaving 1 minute 40 seconds for setup in a 15-minute slot. The estimate is not a hard deadline. Start game; answers appear with the timer. Time expiration does not reveal the answer. Use Reveal Answer, then Next. Keyboard shortcuts: arrows for previous/next, R reveal, space pause (when not focused on a control).

Open TV display in a second window of the same browser/profile and origin, move it onto the TV via extended desktop, and use browser fullscreen (F11 where supported). The host controls the game. To use a phone or another device as host, choose **Share TV link** in Classic or Jeopardy, copy the link, and open it on the computer connected to the TV. Keep the original host tab open. The TV link is read-only and expires 24 hours after creation. Create a new link if you reload or close the host tab. Use one host window at a time.

To prepare on a computer and host later, configure Classic and choose **Save game setup**. Keep both links. Open the **TV link** on the display computer and the **Private host link** on your phone, then choose **Start saved game**. The TV waits until you start. Both links last 30 days from saving.

Open Manage questions (or `index.html?admin=1`) to add, edit question text and all four answers, set the correct answer, category and difficulty, duplicate, delete, disable, search, and import/export JSON. Saves write the full shared bank atomically through the framework JsonStore to christmas-quiz/storage/questions.json (records envelope), created on the first successful save. The tracked questions.json provides defaults until then. Existing browser-only edits are not automatically migrated; export/import any existing changes before upgrading. All browsers read the shared bank on load; reload to see other edits. Stale writes are rejected; reload before retrying. The runtime file and lock are ignored by Git; preserve them during deployment. The storage directory is protected by its .htaccess file. **The public editor has no sign-in.** Export backups regularly. Question-bank editing is independent of the active TV session. The quiz is not a secure anti-cheating system.

## Category and difficulty

Each record has separate `category` (Christian, Secular or Minecraft Christmas) and `difficulty` (Easy, Medium, Hard or Expert) fields. Default counts: Christian 8 easy, 12 medium, 10 hard, 10 expert; Secular 15 easy (including ten humorous factual questions), 5 medium, 1 hard, 11 expert; Minecraft Christmas 3 easy, 3 medium, 3 hard, 1 expert. Difficulty ratings are editorial estimates and can be changed in admin. Legacy runtime records and imported backups without difficulty are mapped by original category: Biblical/Secular → Medium, Advanced Biblical → Hard, Expert Biblical/Secular → Expert. Existing records are normalized on read and persisted on next successful save; IDs, content and answers remain unchanged. Previously customized banks are not replaced by new defaults.

## Run locally

Run `php -S localhost:8080` from the repository root, then open `http://localhost:8080/quiz-classic/`. Both quiz modes need PHP 8.1+ and the shared framework. Keep `christmas-quiz/storage/` writable and preserve it during deployment. Both games use it for edited questions and saved games. The original Classic and Jeopardy links forward to the new locations, including TV and private host links.

## Changelog

### December 7, 2026

- **Project split:** Move Classic to `/quiz-classic/` and link to the separate Jeopardy project. Existing host and TV links forward to the new locations.
- **Themes:** Default Classic and Jeopardy to a year-round stage. The selectable Christmas theme restores the holiday backgrounds, headers, waiting animations, and Final Jeopardy music. The theme travels with the saved setup and TV display.

### December 6, 2026

- **README:** Add the Jeopardy, Classic, and host design previews alongside quick links and hosting instructions.

### December 5, 2026

- **Classic and Jeopardy displays:** Fit TV gameplay to the screen without scrolling. Update the cached stylesheet reference so the TV receives the viewport styles. Fit the regular Jeopardy host board and controls during play.
- **Cross-device hosting:** Share a read-only TV link from either mode. Save a setup on a computer and open its private link on a phone to host later. Give private hosts larger touch targets and move secondary controls into Host options.
- **Christmas stage redesign:** Add new stage artwork, color-coded Classic answers, and a Jeopardy TV layout that keeps the board beside the clue, picture, or revealed answer.
- **Question bank:** Add two selectable Die Hard 2 questions, bringing the default bank to 82 questions.

### Classic Trivia revision history

| Revision | Changes |
| --- | --- |
| 1.10.1 (2026-12-05) | Fix low-contrast Jeopardy navigation link. |
| 1.10.0 (2026-12-05) | Festive Classic redesign, responsive setup/editor, circular timer and richer answer tiles. |
| 1.9.0 | Add Minecraft Christmas category, ten factual questions and support in filters/editor/API. |
| 1.8.2 | Standardize the revision and modified-date footer in small, subdued text at the bottom right; hide it on the audience TV display. |
| 1.8.1 | Add Return to Active Game without losing progress; confirm replacement of an unfinished round; reject edits to deleted questions and clear the editor after imports. PHP-backed loading already avoids the original localStorage initialization issue. |
| 1.8.0 | Animate new questions and stagger answer choices; highlight correct answers with a gold glow, dim incorrect answers, and fade in explanations. Preserve answering time and respect reduced motion. |
| 1.7.0 | Add separate Jeopardy-style gameplay and TV board with manually configurable columns and questions, using the shared bank. |
| 1.6.0 | Replace ten seed riddles with factual Christmas trivia featuring funny distractors; retain the original Elf food-groups question. Remove the game-level comedy toggle, retain the optional humorous-trivia editor label, and add manual selection plus a 20-question default limit and estimated duration. Existing runtime banks are not overwritten; if a previous preview saved the riddles, export a backup and edit or import updated defaults explicitly. |
| 1.5.0 | Add ten easy secular comedy riddles with an optional Comedy style field, editable in admin, and an Include comedy riddles game toggle (on by default). The answers are intended punchlines rather than objective trivia. Test the toggle and edit/import/export of the style field. Existing saved banks are preserved. |
| 1.4.0 | Separate category and difficulty in the bank, API, editor and game filters; expert questions opt-in; preserve 30-second default and migrate legacy records without replacing saved edits. |
| 1.3.0 | Add ten expert secular questions with source references. Preserve existing runtime banks and the 30-second default. |
| 1.2.0 | Add ten expert questions; retain a uniform default of 30 seconds per question. Existing server banks are preserved, so import the updated defaults or manually add the new questions if already customized. |
| 1.1.0 | Public admin entry and shared JSON persistence with validation, atomic writes and stale-edit detection. |
| 1.0.0 | Initial host dashboard, local question management, synchronized same-browser display and seed bank. |
