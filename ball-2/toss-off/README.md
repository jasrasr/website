# Ball 2 Toss Count

A local clean-catch streak and height game for one or two players. The Ball 2 phone app relays events; this project runs the scoreboard on your computer. It is not an app upload or a Hostinger deployment.

## Windows quick start from the PR branch

Run these in PowerShell from the folder where you want a separate clone. This won't change your existing website checkout.

```powershell
git clone --branch feature/ball-2-toss-game --single-branch https://github.com/jasrasr/website.git website-ball2
cd .\website-ball2\ball-2\toss-off
.\Start-Ball2.ps1
```

Already using this branch? From inside that clone, stop any running game with **Ctrl+C** and run:

```powershell
git status --short --branch
git pull --ff-only origin feature/ball-2-toss-game
```

Check that the status shows `feature/ball-2-toss-game` before pulling. From `ball-2/toss-off`, run `.\Start-Ball2.ps1` again. To test the physical balls, stop practice with **Ctrl+C** and run `.\Start-Ball2.ps1 -Live` instead.

The launcher checks for Node.js 22 or newer and npm. If Node is missing or too old, it offers the normal Windows installer flow via WinGet (Node.js LTS), then installs the locked npm dependency with `npm ci`. It does not download Ball 2's separate demo: the compatible receiver is already included here. If WinGet is unavailable, install [Node.js LTS](https://nodejs.org/), reopen PowerShell and retry. If PowerShell blocks the script, use the manual steps below rather than changing system execution policy.

- `-SetupOnly`: install prerequisites and dependencies without starting the game.
- `-NoInstall`: check prerequisites and use the dependencies already installed; do not run installers.
- `-NoBrowser`: print the scoreboard address without opening a browser.
- `-Live`: also start the phone receiver on the local network.

The launcher opens the scoreboard in your default browser once the server is listening (default **http://127.0.0.1:8787**). If it doesn't open, use the address printed in PowerShell. Choose **Practice** on the Setup screen, then select **Play** and enter a toss height, then press **Clean catch** or **Drop**. Press Ctrl+C in the terminal to stop. You don't need the balls or phone for practice.

### Manual setup (Windows, macOS or Linux)

Install Node.js 22 or newer, then in the `ball-2/toss-off` directory run `npm ci`, then `npm start`. For live mode, run `$env:BALL2_LAN = '1'; npm start` in PowerShell, or `BALL2_LAN=1 npm start` in Bash.

## Play with your two Ball 2s

1. Run `.\Start-Ball2.ps1 -Live` on Windows, or use the manual live command above. Put the phone and computer on the same trusted Wi-Fi network.
2. Find the computer's Wi-Fi IPv4 address (`ipconfig` on Windows). Keep the complete Sensor Lab address printed in the terminal, replacing only `<your-computer-LAN-IP>` with that IP. Keep the random suffix; it changes on restart.
3. On the phone, open Ball 2 **Sensor Lab** → stream icon. Enter that address, select **Toss** and **Raw IMU stream** (raw data is optional for manual heights), turn on **Stream all connected balls** if using two balls, and tap **Connect**. Leave Sensor Lab open. See Ball 2's [official stream setup](https://shop.ball2.ai/pages/socket-stream).
4. Choose round settings and **Live balls** on the Setup screen, then select **Play**. Use **End round** to stop scoring and keep the result. **Restart round** clears the scores but keeps your settings and ball assignments. **Back to setup** lets you change the rules; it asks before leaving an active round. The first two balls that report a toss are assigned in order. The scoreboard marks tosses pending. Confirm **Clean catch** with a height or press **Drop**. Keep the phone on Sensor Lab.

## Rules

- Minimum 1 foot and goal 100 feet by default. Zero disables the minimum; there is no separate per-throw maximum, but exceeding the total goal still busts; a short catch earns no score and does not bust.
- A qualifying clean catch adds its height and extends the streak. Finishing from 99 through 100 feet wins by default. Change the winning tolerance in Settings (zero requires an exact total). Going over the goal or dropping the ball busts.
- Together combines heights. Against tracks each player separately and awards the other player the win on the first bust (default) or let the other player continue. Solo uses one ball.
- Optional spoken catch counts and celebration milestones. Name players or, in Together mode, choose a previously saved team name or type a new one. Turn off **Save live results** if you don’t want this round kept. Completed live rounds with qualifying catches can appear on browser-local leaders for longest streak, total height, and average catch height, with Today or All time filters. Practice does not write leaderboard entries.

## Scoreboard statistics

The scoreboard counts throws and shows the last height, measured total, and average height. Together also shows combined throw statistics. Only measured throws go into the average; the scoreboard indicates when a throw has no reading. The round's scoring total counts only qualifying clean catches, so a short throw can affect the measured average without moving the score toward the goal. A detected live toss should be confirmed before the next toss from that ball.

## Live sensor limits and calibration

The public stream documents a toss and a generic impact, not a distinct catch/drop classification. Raw IMU samples provide acceleration in m/s². This game estimates height from the duration of free fall, assuming the release and landing are at the same height; enter or correct the height manually when necessary. It uses the largest acceleration magnitude around landing, displayed in g, and ignores streams with large sampling gaps while estimating. That peak depends on the surface, orientation, and sensor behavior; a hard catch can still look like a drop.

Start with manual confirmation. Compare the peak on a few ordinary catches and safe drops during a live test. You can set a threshold to flag hard impacts, then separately enable experimental auto-bust after calibration. A lower impact is **not** assumed to be a catch. If a peak or height estimate is missing, use manual controls. Physical iPhone/Ball 2 validation is still required.

The scoreboard binds to loopback. Live mode opens the receiver on TCP 8080; allow access only on a trusted private network and never port-forward it. No raw sensor data is saved. Run `npm test` for scoring and synthetic HTTP/WebSocket tests.

## Projector rules for a group

In Game setup, select **Open projector rules**, then **Enter full screen** (or press F11 on Windows). The slide uses the default rules: 1 ft minimum, 99–100 ft wins, and a drop or a total over 100 ft busts. If you need the slide without running Node.js, open `rules.html` directly from this folder; keep `rules.js` next to it for the full-screen button.

For a 16:9 image to drop into slides or open directly, use [toss-count-rules.png](toss-count-rules.png).
