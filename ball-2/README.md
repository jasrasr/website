# Ball 2 games

- [Toss Count](toss-off/): a clean-catch streak and height game for one or two Ball 2s, including practice mode.

## Windows quick start

From the repository checkout:

```powershell
cd .\ball-2
.\Start-Ball2.ps1 -Game toss-off
```

With neither mode flag, the launcher asks for **Demo** (simulated throws, no phone) or **Live** (physical balls). Press Enter for Demo. Use `-Demo` or `-Live` to skip that prompt, or `-Live -KeepTestKey` to reuse the Sensor Lab key during a short test session. The launcher opens the game in your browser. The existing command from inside `ball-2/toss-off/` also works:

```powershell
.\Start-Ball2.ps1 -Live -KeepTestKey
```

Node.js, the receiver dependency, and the Windows setup are shared. Install once with `npm ci` at `ball-2/`; run all shared and game tests with `npm test` from that same folder. See the [Toss Count phone setup](toss-off/README.md#play-with-your-two-ball-2s). The games run locally; nothing needs to be installed on Hostinger.

## Folder layout

| Path | What belongs there |
| --- | --- |
| `Start-Ball2.ps1` and `games.json` | Shared Windows setup, game selection, and launch flags |
| `package.json` and `package-lock.json` | One install and lockfile for the games and common dependencies |
| [`shared/`](shared/) | Sensor Lab receiver, session keys, and network address discovery |
| [`toss-off/`](toss-off/) | Toss Count rules, scoring, screens, assets, tests, and changelog |

To add a game, create its own folder with a `package.json`, a `server.js` entry point, and game tests. Register the folder in **both** `games.json` and the root `package.json` workspaces, then refresh the root lockfile with `npm install --package-lock-only`. Use the [shared receiver](shared/README.md) rather than copying its code. Keep rules and scoring inside the game.
