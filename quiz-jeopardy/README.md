<h1 align="center">Jeopardy Quiz</h1>

<p align="center">Host a customizable clue board. The TV shows the board and the active clue or revealed answer side by side.</p>

<p align="center">
  <a href="https://jasr.me/github/quiz-jeopardy/"><strong>Play Jeopardy</strong></a> ·
  <a href="../quiz-classic/README.md"><strong>Classic Quiz</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#changelog">Changelog</a>
</p>

<p align="center">
  <img src="assets/jeopardy-screenshot.jpeg" width="900" alt="Jeopardy design preview with a blue-and-gold question board beside a Christmas clue">
  <br><sub>Jeopardy design preview · The audience can see the board and the active clue together.</sub>
</p>

## Quick start

1. Open **Game setup**, pick a theme, and customize the board. **Year-round** is the default. **Christmas** adds the festive stage, waiting animations, and Jingle Bells during Final Jeopardy.
2. Select **Share TV link** and open it on the computer connected to the TV. To prepare now and host later, select **Save game setup** and keep both links.
3. When ready, start the game. To host a saved setup from your phone, open the **Private host link** and select **Start saved game**.

## Board and clues

The suggested board has four columns and four rows (16 clues), worth 100, 200, 300 and 400 points per column. Configure 1–6 rows and 1–6 columns, apply the size, customize category names, and select a unique enabled question for each tile. Difficulty cannot decrease down a column; adjacent rows may share a difficulty level because the bank has four difficulty labels and boards can have up to six rows. The default categories are Bethlehem or Bust! (Nativity), Manger Management (People), Reel Christmas Chaos (Movies), and Deck the Blocks! (picture clues). All nine category presets, including Sleigh What?! (Songs & Traditions), remain selectable from each column's preset menu. The suggested board includes one expert movie clue. Review the suggested selections, especially on larger boards, for topical fit and difficulty.

For text clues the TV shows the original question without answer choices. Teams supply the answer aloud or in writing; the host judges equivalent wording. Reveal Answer displays the correct answer and explanation; Return to Board marks the tile completed. Picture clues still ask teams to identify the movie. Classic Trivia still uses four choices. The game supports manual team scoring. Save the setup before you leave if you want to open it again later.

### Minecraft movie pictures

The suggested board includes **Deck the Blocks! — Guess the Movie**, with Home Alone at 100 points, followed by Elf, The Polar Express, and A Christmas Story. Six alternates are available in each point slot under **Christmas movie pictures**. To move the picture round to another column, choose **Christmas Movies: Blockbuster Edition** there and choose a different preset for the original picture column so the board has no duplicate clues. Use the **Minecraft Christmas Trivia** preset for text questions. For a board you already saved, update the column and save a new setup to use the picture clues.

Teams name the movie from the block-built scene. The host and TV see the picture and timer first, then the title after reveal. A missing or slow picture falls back to a text description without revealing the title. Pictures are bundled with the game, separate from Classic Trivia, the editable question bank, and Final Jeopardy. Use the shared TV link for a separate device or browser profile.

Daily Double and Final Jeopardy are independently optional and enabled by default. Daily Double randomly selects one board tile each time a game starts, including when a saved setup is started again. It is worth twice its value for all teams. Final Jeopardy uses a separate unused question, default #39, with manual wagering or tiebreaker rules. Final Jeopardy has its own timer. Leave it blank to use twice the regular clue time (60 seconds by default), or enter 5–600 seconds. Both show an announcement before the question and timer. The TV display enables clue and answer-reveal cues, a time's-up tone for each clue, bonus chimes, and thinking music for the full Final Jeopardy countdown by default. The Christmas theme uses chiptune Jingle Bells. If the browser blocks autoplay, click the TV page or its **Enable sound** button once. Use the sound button to mute the display. The host can mute the TV chimes from the bonus announcement. The host can finish regular play early with confirmation. After the final reveal and finish, remaining tiles are locked. The default 16-clue board plus both bonus features is estimated at 12 minutes 15 seconds with a 30-second regular countdown, 10 seconds per regular transition, 5 seconds for Daily Double and 30 seconds additional final-round overhead. Actual timing varies; no overall automatic deadline.

## Saved games

The private Jeopardy host can see the answer before revealing it to the TV. On a private Jeopardy host, open **Host options** to edit the saved board, save progress, or reset. You can also choose **Edit saved board** from the private link before starting. Column titles, text clues, and accepted answers can be edited in place, including picture answers and Final Jeopardy. If a game is already running, resume it and return to the board before editing. The saved links and board progress stay intact. Moves are saved automatically as they reach the server. After a disconnect, reopen the same private link and choose **Resume saved game**. The timer resumes paused and the TV link stays the same. The original browser also keeps unsent moves for recovery when available. **Reset game** clears current progress and draws a new Daily Double on the same TV link. A faint outline marks the Daily Double only on the private host board. Choosing **Start saved game** again restarts the saved setup and takes control away from the previous host.

The original Jeopardy TV and private host links forward to the new location. Use **Manage questions** to open the shared editor in [Classic Quiz](../quiz-classic/README.md). Follow the Classic Quiz README for local PHP and storage setup.

## Changelog

### December 7, 2026

- **Project split:** Move Jeopardy to `/quiz-jeopardy/` with its own project listing. The shared bank, saved boards, and existing game links carry over.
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

### Jeopardy revision history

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
