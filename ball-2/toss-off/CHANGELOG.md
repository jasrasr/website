# Toss Count changelog

## 0.3.1

- The PowerShell launcher asks for Demo or Live when neither mode is specified. Use `-Demo` or `-Live` to skip the prompt. Demo uses the existing Practice mode without a phone receiver.

## 0.3.0

- Moved the receiver, session management, and network discovery into the shared Ball 2 code.
- Added a shared Windows launcher and one dependency install for all games. The existing Toss Count launch command still works.
- No changes to Toss Count rules or scoring.

## 0.2.0

- Live rounds automatically score measured throws for both balls. Repeated toss packets and raw samples no longer count as separate throws.
- Scores from 99 through 100 ft win with the default settings. A total over 100 ft shows a large **BUST!** banner and the attempted total.
- **Done** locks a score. Together shares a team button; in Against, either side can stop while the other plays on.
- Optional rotation bonuses add 10% height per 10 in-air rotations by default, capped at 100%. The rotation step, bonus percentage, and cap are configurable.
- Automatic live play no longer shows the manual **Drop** button by default. Manual calls and calibrated hard-impact detection remain available.
- Live startup prints complete Sensor Lab URLs. Windows lists only active physical adapters, labeled **Wireless (Wi-Fi)** or **Wired (Ethernet)** when identified.
- `-Live -KeepTestKey` can reuse the same random key across restarts for up to eight hours. Ordinary live launches still generate a fresh key.
- The dashboard and startup terminal now show the game revision.

## 0.1.0

- Initial local Windows/Node.js game with Solo, Together, and Against modes; practice and live play; manual catch confirmation; local leaderboards; and projector rules.
