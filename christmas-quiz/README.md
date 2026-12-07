<!--
File Name: README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Christmas quiz usage and validation.
Revision: 1.10.1
Created Date: 2026-12-03
Modified Date: 2026-12-05
Changelog: 1.10.1 - Document open-ended Jeopardy and navigation contrast fix. 1.10.0 - Document festive visual preview. 1.9.0 - Document Minecraft Christmas category and presets. 1.8.0 - Consolidate Classic and Jeopardy revision histories. 1.7.0 - Separate Jeopardy mode. 1.6.0 - Manual question selection and factual comedy trivia. 1.5.0 - Comedy riddles. 1.4.0 - Independent category and difficulty. 1.3.0 - Expert secular round. 1.2.0 - Expert round. 1.1.0 - Public server-backed editor. 1.0.0 - Initial release.
-->
<h1 align="center">Christmas Trivia</h1>

<p align="center">Host a Christmas quiz for middle schoolers and show the game on a TV.</p>

<p align="center">
  <a href="https://jasr.me/github/christmas-quiz/"><strong>Play Classic</strong></a> ·
  <a href="https://jasr.me/github/christmas-quiz/jeopardy.html"><strong>Play Jeopardy</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#changelog">Changelog</a>
</p>

<p align="center">
  <img src="assets/jeopardy-screenshot.jpeg" width="900" alt="Jeopardy design preview with a blue-and-gold question board beside a Christmas clue">
  <br><sub>Jeopardy design preview · The audience can see the board and the active clue together.</sub>
</p>

## Quick start

1. Open Classic or Jeopardy, choose a theme, and select your questions.
2. Select **Share TV link** and open it on the display computer. To set up now and host later, select **Save game setup** and keep both links.
3. Start the game from the host page. If you saved a setup, open the **Private host link** on your phone and select **Start saved game**.

The default bank includes 82 questions across Christian, Secular, and Minecraft Christmas categories. Use the category and difficulty filters to pick questions for your group. **Year-round** is the default. Choose **Christmas** for the festive backgrounds, headers, waiting animations, and Jingle Bells during Final Jeopardy. Saved games and their TV displays use the theme you selected. Setups saved before theme selection use Year-round. To switch an existing Jeopardy setup, open its private link and choose **Edit saved board**.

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

<details>
<summary>Original redesign validation checklist (December 5, 2026)</summary>

- Run `php -S localhost:8080` from the repository root and open `/christmas-quiz/` and `/christmas-quiz/jeopardy.html`.
- Test host and separate TV windows at 1920×1080, 1280×720 and narrow mobile widths; check overflow, contrast, controls and readability.
- Verify the countdown ring tracks the numeric timer through pause, resume, reset and expiry; verify question reveal, animation, picture clues and both bonus rounds.
- Verify setup filters, question editing, keyboard controls, reduced motion, board resizing and footer revisions. Do not edit production question data during preview tests.

</details>

## Usage

Serve this directory via HTTP, e.g. from the repo root run `php -S localhost:8080` and open `http://localhost:8080/christmas-quiz/`. Requires PHP 8.1+ and writable storage/; no account, secrets or database required. Select categories and difficulty levels independently (Expert is off by default), then check individual questions or Select visible/Clear visible. The selection starts empty; filtering hides but retains selections, and only currently eligible selected questions play. The default limit is 20 (0 plays all selected), default timer is 30 seconds, and the setup estimates total time using 10 seconds per reveal/transition. Twenty questions at these defaults take about 13 minutes 20 seconds, leaving 1 minute 40 seconds for setup in a 15-minute slot. The estimate is not a hard deadline. Start game; answers appear with the timer. Time expiration does not reveal the answer. Use Reveal Answer, then Next. Keyboard shortcuts: arrows for previous/next, R reveal, space pause (when not focused on a control).

Open TV display in a second window of the same browser/profile and origin, move it onto the TV via extended desktop, and use browser fullscreen (F11 where supported). The host controls the game. To use a phone or another device as host, choose **Share TV link** in Classic or Jeopardy, copy the link, and open it on the computer connected to the TV. Keep the original host tab open. The TV link is read-only and expires 24 hours after creation. Create a new link if you reload or close the host tab. Use one host window at a time.

To prepare on a computer and host later, configure Classic or Jeopardy and choose **Save game setup**. Keep both links. Open the **TV link** on the display computer and the **Private host link** on your phone, then choose **Start saved game**. The TV waits until you start. Both links last 30 days from saving. The private Jeopardy host can see the answer before revealing it to the TV. On a private Jeopardy host, open **Host options** to edit the saved board, save progress, or reset. You can also choose **Edit saved board** from the private link before starting. Column titles, text clues, and accepted answers can be edited in place, including picture answers and Final Jeopardy. If a game is already running, resume it and return to the board before editing. The saved links and board progress stay intact. Moves are saved automatically as they reach the server. After a disconnect, reopen the same private link and choose **Resume saved game**. The timer resumes paused and the TV link stays the same. The original browser also keeps unsent moves for recovery when available. **Reset game** clears current progress and draws a new Daily Double on the same TV link. A faint outline marks the Daily Double only on the private host board. Choosing **Start saved game** again restarts the saved setup and takes control away from the previous host.

Open Manage questions (or `index.html?admin=1`) to add, edit question text and all four answers, set the correct answer, category and difficulty, duplicate, delete, disable, search, and import/export JSON. Saves write the full shared bank atomically through the framework JsonStore to storage/questions.json (records envelope), created on the first successful save. The tracked questions.json provides defaults until then. Existing browser-only edits are not automatically migrated; export/import any existing changes before upgrading. All browsers read the shared bank on load; reload to see other edits. Stale writes are rejected; reload before retrying. The runtime file and lock are ignored by Git; preserve them during deployment. Verify storage/.htaccess denies HTTP access on Hostinger. **No authentication: anyone who can reach the app/API can change or delete every question.** This is suitable only for temporary trusted use; export backups and restrict access before public use. Question-bank editing is independent of the active TV session. The quiz is not a secure anti-cheating system.

## Jeopardy-style mode

Open `jeopardy.html` from the classic navigation. The separate host page uses the same bank API. The suggested board has four columns and four rows (16 clues), worth 100, 200, 300 and 400 points per column. Configure 1–6 rows and 1–6 columns, apply the size, customize category names, and select a unique enabled question for each tile. Difficulty cannot decrease down a column; adjacent rows may share a difficulty level because the bank has four difficulty labels and boards can have up to six rows. The default categories are Bethlehem or Bust! (Nativity), Manger Management (People), Reel Christmas Chaos (Movies), and Deck the Blocks! (picture clues). All nine category presets, including Sleigh What?! (Songs & Traditions), remain selectable from each column's preset menu. The suggested board includes one expert movie clue. Review the suggested selections, especially on larger boards, for topical fit and difficulty.

For text clues the TV shows the original question without answer choices. Teams supply the answer aloud or in writing; the host judges equivalent wording. Reveal Answer displays the correct answer and explanation; Return to Board marks the tile completed. Picture clues still ask teams to identify the movie. Classic Trivia still uses four choices. The TV follows the host via localStorage, same browser/profile/origin only. No account registration or automatic team scoring. Board configuration is not persisted and host reload loses active host state.

### Minecraft movie pictures

The suggested board includes **Deck the Blocks! — Guess the Movie**, with Home Alone at 100 points, followed by Elf, The Polar Express, and A Christmas Story. Six alternates are available in each point slot under **Christmas movie pictures**. To move the picture round to another column, choose **Christmas Movies: Blockbuster Edition** there and choose a different preset for the original picture column so the board has no duplicate clues. Use the **Minecraft Christmas Trivia** preset for text questions. For a board you already saved, update the column and save a new setup to use the picture clues.

Teams name the movie from the block-built scene. The host and TV see the picture and timer first, then the title after reveal. A missing or slow picture falls back to a text description without revealing the title. Pictures are bundled with the game, separate from Classic Trivia, the editable question bank, and Final Jeopardy. For a room with two screens, use one host browser and mirror its audience output if the room hardware supports it. Two independent browser profiles will not share the host's board.

Daily Double and Final Jeopardy are independently optional and enabled by default. Daily Double randomly selects one board tile each time a game starts, including when a saved setup is started again. It is worth twice its value for all teams. Final Jeopardy uses a separate unused question, default #39, with manual wagering or tiebreaker rules. Final Jeopardy has its own timer. Leave it blank to use twice the regular clue time (60 seconds by default), or enter 5–600 seconds. Both show an announcement before the question and timer. The TV display enables clue and answer-reveal cues, a time's-up tone for each clue, bonus chimes, and thinking music for the full Final Jeopardy countdown by default. The Christmas theme uses chiptune Jingle Bells. If the browser blocks autoplay, click the TV page or its **Enable sound** button once. Use the sound button to mute the display. The host can mute the TV chimes from the bonus announcement. The host can finish regular play early with confirmation. After the final reveal and finish, remaining tiles are locked. The default 16-clue board plus both bonus features is estimated at 12 minutes 15 seconds with a 30-second regular countdown, 10 seconds per regular transition, 5 seconds for Daily Double and 30 seconds additional final-round overhead. Actual timing varies; no overall automatic deadline.

## Category and difficulty

Each record has separate `category` (Christian, Secular or Minecraft Christmas) and `difficulty` (Easy, Medium, Hard or Expert) fields. Default counts: Christian 8 easy, 12 medium, 10 hard, 10 expert; Secular 15 easy (including ten humorous factual questions), 5 medium, 1 hard, 11 expert; Minecraft Christmas 3 easy, 3 medium, 3 hard, 1 expert. Difficulty ratings are editorial estimates and can be changed in admin. Legacy runtime records and imported backups without difficulty are mapped by original category: Biblical/Secular → Medium, Advanced Biblical → Hard, Expert Biblical/Secular → Expert. Existing records are normalized on read and persisted on next successful save; IDs, content and answers remain unchanged. Previously customized banks are not replaced by new defaults.

## Manual validation (not yet executed)

- Bonus rounds: test both options independently and together; verify exactly one random tile doubles when enabled across 1 × 1, 4 × 4 and 6 × 6 boards, its announcement does not start the timer, final question cannot duplicate a board clue, wagering/tiebreaker prompts precede the final clue, early start requires confirmation, and remaining board tiles are locked after finishing. Verify host and TV stay synchronized at each stage.
- Jeopardy: check suggested board and all 16 unique slots; resize and verify slot preservation, point progression, duplicate rejection and rejection of decreasing difficulty; edit title and question selection; reject duplicate or missing slots; start, choose arbitrary tile, pause/resume/reset, wait for expiry without reveal, reveal, return, verify used tile disabled and TV stays synchronized. Verify answer-only clue and question reveal; complete all tiles and verify completion. Confirm classic mode remains independent.

- Test individual selections, visible select/clear, category/difficulty filtering, the default limit of 20 and time estimate; verify only selected eligible IDs appear in play. Verify the ten new humorous questions each have one factual answer.
- Verify all 82 default questions and category/difficulty counts; default selection excludes 22 expert questions. Test Minecraft-only Classic selection, editing, JSON import/export, and the four-row Minecraft Jeopardy preset; verify point progression and the six-row preset. Existing saved question banks are not overwritten: to add Minecraft questions to a customized bank, export it, append the new records from questions.json with unused IDs, then import the combined bank; choose matching IDs manually in Jeopardy if changed. Test Christian-only, Secular-only, mixed categories and individual difficulty selections. Import a legacy backup and verify migration, then edit and reload a difficulty.
- Start with 5 seconds, wait until Time, verify no reveal, then reveal and check correct answer and reference.
- Pause/resume/reset, previous/next/finish, and randomize answers; verify correct choice follows shuffled answer.
- Open TV window, check sync, no controls, legibility at 1080p and 720p, and full-screen behavior.
- Edit, duplicate, disable, delete, add; reload and verify persistence. Export then import; reject malformed or duplicate-ID files.
- Test unwritable storage, missing defaults and empty category selection. Verify edits survive browser changes, two editors cannot silently overwrite each other, invalid API payloads fail, and direct HTTP access to storage is denied.
- Confirm generated project index before merging and check deployed URL after sync.

## Changelog

### December 7, 2026

- **Themes:** Default Classic and Jeopardy to a year-round stage. The selectable Christmas theme restores the holiday backgrounds, headers, waiting animations, and Final Jeopardy music. The theme travels with the saved setup and TV display.

### December 6, 2026

- **README:** Add the Jeopardy, Classic, and host design previews alongside quick links and hosting instructions.
- **Jeopardy audio:** Play chiptune Jingle Bells for the length of the Final Jeopardy countdown and a distinct tone when any clue timer expires.
- **Jeopardy controls:** Use green for Reveal answer and light red for Back without revealing. Return to board stays green after a reveal.
- **Jeopardy board:** Use Arial for category headers on the host and TV boards.
- **Jeopardy clue typography:** Restore the Comic Sans-style font for clues, answers, reveal notes, and the private host answer preview.
- **Jeopardy host:** Back out of an unrevealed text, picture, or bonus clue without using the tile. The private phone host has the back button above the clue and can preview answers before revealing them on TV.
- **Saved Jeopardy games:** Edit column titles, clue text, accepted answers, and reveal notes from the private link. Edit before starting or through Host options between clues. Edits preserve the private and TV links and completed tiles.
- **Save and recover:** Save or reset a private-host game from Host options. Moves sync automatically. Resume from the same private link with the timer paused. The original browser can recover moves that were still waiting to sync.
- **Daily Double:** Draw a random tile at each start or reset, including for a saved setup. Only the private host sees the faint outline.
- **TV sound:** Default to sound on, with a click to unlock audio if required by the browser. Add distinct clue and reveal cues and an original thinking tune during the Final Jeopardy countdown. Move the sound control to the bottom right.
- **TV layout and animation:** Shrink the header, remove the audience clue count, and enlarge the board. Add backdrop twinkles, snowfall behind clues and reveals, a binocular-wielding snowman before play, and a Santa-and-Rudolph cookie animation between clues. Decorative animations respect reduced motion.

### December 5, 2026

- **Classic and Jeopardy displays:** Fit TV gameplay to the screen without scrolling. Update the cached stylesheet reference so the TV receives the viewport styles. Fit the regular Jeopardy host board and controls during play.
- **Cross-device hosting:** Share a read-only TV link from either mode. Save a setup on a computer and open its private link on a phone to host later. Give private hosts larger touch targets and move secondary controls into Host options.
- **Christmas stage redesign:** Add new stage artwork, color-coded Classic answers, and a Jeopardy TV layout that keeps the board beside the clue, picture, or revealed answer.
- **Jeopardy setup and controls:** Give Final Jeopardy its own adjustable timer, defaulting to twice the regular clue time. Keep the expiry label on one line. Make Manage questions open the shared editor in a separate tab so the host can keep the game open.
- **Picture clues:** Make Deck the Blocks! a guess-the-movie category by default, starting with Home Alone at 100 points. Keep Minecraft Christmas Trivia as a separate text preset.
- **Question bank:** Add two selectable Die Hard 2 questions, bringing the default bank to 82 questions.
- **Bonus chimes:** Play Daily Double and Final Jeopardy chimes on the TV computer.

The older revision tables below record the Classic and Jeopardy preview history. Undated entries in those tables are from December 3, 2026.

### Classic Trivia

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

### Jeopardy

| Revision | Changes |
| --- | --- |
| 1.10.0 (2026-12-05) | Show open-ended questions first; reveal correct answers in regular and bonus rounds. |
| 1.9.0 (2026-12-05) | Blue/gold Jeopardy redesign, festive header, circular timer and refined board and picture clue styling. |
| 1.8.0 (2026-12-04) | Add an optional Christmas movie picture column, ten original voxel-style clues, and title reveal on host and TV. |
| 1.7.0 | Add Deck the Blocks! Minecraft Christmas as the fourth default column, with Easy through Expert clues and a preset picker retaining previous categories. |
| 1.6.1 | Add modified date and standardize the small bottom-right revision footer; hide it on TV. |
| 1.6.0 | Animate tile expansion into the clue, gold expected-question reveal and contraction toward the completed tile. Compensate countdown for opening animation; respect reduced motion. |
| 1.5.0 | Add animated Daily Double and Final Jeopardy introductions, gold lettering, festive lights and snow, optional original chimes and mute control; keep timer stopped until the clue opens. |
| 1.4.0 | Default to a 4 × 4 board, adjustable to 1–6 rows and columns. Use answer-first clues without choices, humorous category titles and nondecreasing difficulty; update bonus indexing and duration estimates. |
| 1.3.0 / 1.2.0 | Intermediate styling and gameplay revisions are not individually documented in the previous README; the blue background, white handwritten clue typography and manual reveal styling were introduced during this sequence. Exact version attribution is unverified. |
| 1.1.0 | Add optional Daily Double and Final Jeopardy, separate announcements, manual wagers or tiebreaker rules, and an updated duration estimate. |
| 1.0.0 | Initial separate Jeopardy-style board and TV display, customizable categories and tile questions, increasing point values and shared question bank. |

### Repository and validation changes

- Add Christmas Trivia to the generated root README and project navigation; automated index verification remains outstanding.
- Address Copilot review findings; four review threads were resolved and the project-index thread remains pending verification.
- Jeopardy 1.8.0 preview: verified the picture preset, countdown, title reveal, missing-image fallback, text clue behavior, and same-browser host/TV synchronization in Chromium with the seed question bank. Checked 720p audience and a 390px-wide mobile viewport. PHP/Hostinger, room projectors, audio, and full-game rehearsal remain unverified. No merge or deployment is implied.

