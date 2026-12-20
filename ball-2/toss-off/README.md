# Ball 2 Toss Count

A local clean-catch streak and height game for one or two players. The Ball 2 phone app relays events; this project runs the scoreboard on your computer. It is not an app upload or a Hostinger deployment.

Check the revision above the game title or in the startup terminal. See the [Toss Count changelog](CHANGELOG.md) for changes by revision.

## Windows quick start

Run these in PowerShell from the folder where you want a separate clone. This won't change your existing website checkout.

```powershell
git clone --branch main --single-branch https://github.com/jasrasr/website.git website-ball2
cd .\website-ball2\ball-2\toss-off
.\Start-Ball2.ps1
```

Already using this branch? From inside that clone, stop any running game with **Ctrl+C** and run:

```powershell
git status --short --branch
git pull --ff-only origin main
```

Check that the status shows `main` before pulling. From `ball-2/toss-off`, run `.\Start-Ball2.ps1` and choose **Demo** or **Live**. Press Enter for Demo. To bypass the prompt, use `.\Start-Ball2.ps1 -Demo` or `.\Start-Ball2.ps1 -Live`. Stop the running game with **Ctrl+C** before switching modes.

The launcher checks for Node.js 22 or newer and npm. If Node is missing or too old, it offers the normal Windows installer flow via WinGet (Node.js LTS), then installs the locked npm dependency once at the shared `ball-2/` level with `npm ci`. The launcher in this folder delegates to the shared one, so your existing PowerShell command stays the same. It does not download Ball 2's separate demo: the compatible receiver is already included here. If WinGet is unavailable, install [Node.js LTS](https://nodejs.org/), reopen PowerShell and retry. If PowerShell blocks the script, use the manual steps below rather than changing system execution policy.

- `-SetupOnly`: install prerequisites and dependencies without starting the game.
- `-NoInstall`: check prerequisites and use the dependencies already installed; do not run installers.
- `-NoBrowser`: print the scoreboard address without opening a browser.
- `-Demo`: start in Practice without a mode prompt or phone receiver.
- `-Live`: start the phone receiver on the local network without a mode prompt.
- `-Live -KeepTestKey`: reuse the same randomly generated test key for up to 8 hours across restarts. The PC's IP and port must stay the same. Use only on a trusted home network.

The launcher opens the scoreboard in your default browser once the server is listening (default **http://127.0.0.1:8787**). If it doesn't open, use the address printed in PowerShell. Choose **Practice** on the Setup screen, then select **Play** and enter a toss height, then press **Clean catch** or **Drop**. Press Ctrl+C in the terminal to stop. You don't need the balls or phone for practice.

### Manual setup (Windows, macOS or Linux)

Install Node.js 22 or newer, then from `ball-2/` run `npm ci` and `npm start`. The default game is Toss Count. For live mode, run `$env:BALL2_LAN = '1'; npm start` in PowerShell, or `BALL2_LAN=1 npm start` in Bash.

## Play with your two Ball 2s

1. Run `.\Start-Ball2.ps1 -Live` on Windows, or use the manual live command above. Put the phone and computer on the same trusted Wi-Fi network.
2. Copy the complete **Sensor Lab address** printed in the terminal, including the port and random suffix. On Windows, the launcher only lists active physical adapters, with **Wireless (Wi-Fi)** or **Wired (Ethernet)** labels where Windows identifies the connection type. If both show up, use the address on the same network as your phone. Wi-Fi is listed first when both have private IPs. Known virtual adapter names are excluded on other platforms. Restart Live mode if the PC changes networks. Normally the suffix changes on restart. For short testing sessions, use `-Live -KeepTestKey` on each launch instead. The key is kept in your local Windows user data, not in the repo. After it expires, restart to get a fresh URL.
3. On the phone, open Ball 2 **Sensor Lab** → stream icon. Enter that address, select **Raw IMU stream** (required for automatic scoring; **Toss** is optional in automatic mode and required in manual mode), turn on **Stream all connected balls** if using two balls, and tap **Connect**. Leave Sensor Lab open. See Ball 2's [official stream setup](https://shop.ball2.ai/pages/socket-stream).
4. Choose round settings and **Live balls** on the Setup screen, then select **Play**. Select **Done** to bank the current score. Solo and Together have one Done button; in Against, each side can bank independently and the other side can keep playing. **Restart round** clears the scores but keeps your settings and ball assignments. **Back to setup** lets you change the rules; it asks before leaving an active round. The first two balls that make a measured throw are assigned in order. **Score live throws automatically** is on by default for both players. A measured toss scores after landing without pressing **Clean catch**. To call misses manually, turn on **Show manual Drop button during automatic live play**. Uncheck automatic scoring to confirm each catch yourself. Keep the phone on Sensor Lab.

## Rules

- Minimum 1 foot and goal 100 feet by default. Zero disables the minimum; there is no separate per-throw maximum, but exceeding the total goal still busts; a short catch earns no score and does not bust.
- A qualifying throw adds its credited height and extends the streak. A total from 99 through 100 feet wins by default, including both endpoints. Change the winning tolerance in Settings (zero requires an exact total). Any total over 100 feet shows **BUST!** and the attempted total; the over-limit throw is not banked.
- Together combines heights. Against tracks each player separately and awards the other player the win on the first bust (default) or let the other player continue. Solo uses one ball.
- Optional spoken catch counts and celebration milestones. Name players or, in Together mode, choose a previously saved team name or type a new one. Turn off **Save live results** if you don’t want this round kept. Completed live rounds with qualifying catches can appear on browser-local leaders for longest streak, total height, and average catch height, with Today or All time filters. Practice does not write leaderboard entries.

## Rotation bonus

The default is **+10% height per complete 10 in-air rotations**, up to **+100% per throw**. Adjust the rotations per step, bonus percent, and cap in Game setup, or turn it off. The scoreboard keeps measured height and averages unbonused. Bonus height counts toward the winning range and can also trigger a bust. For example, a measured 3 ft with 20 rotations credits 3.6 ft.

The bonus uses the gyroscope in Raw IMU stream during automatic live play. It estimates the amount of rotation while airborne, not spin after landing. If any in-air gyro reading is missing or a flight can’t be measured, it does not guess a bonus. Practice and manual scoring do not add a rotation bonus.

## Scoreboard statistics

The scoreboard counts throws and shows the last height, measured total, and average height. Together also shows combined throw statistics. Only measured throws go into the average; the scoreboard indicates when a throw has no reading. The round's scoring total counts only qualifying clean catches, so a short throw can affect the measured average without moving the score toward the goal. In automatic mode, one completed raw flight counts as one throw, even if the app sends multiple Toss events. In manual mode, confirm a toss before throwing that ball again.

## Live sensor limits and calibration

The public stream documents a toss and a generic impact, not a distinct catch/drop classification. Raw IMU samples provide acceleration in m/s². This game estimates height from the duration of free fall, assuming the release and landing are at the same height; enter or correct the height manually when necessary. It uses the largest acceleration magnitude around landing, displayed in g, and ignores streams with large sampling gaps while estimating. That peak depends on the surface, orientation, and sensor behavior; a hard catch can still look like a drop.

Automatic scoring assumes a measured toss was caught unless an optional manual Drop call or calibrated auto-bust detects a hard landing. It is not a confirmed catch signal. To calibrate, compare several ordinary catches and safe drops and set a threshold before enabling experimental auto-bust. If the raw stream cannot supply a full flight, no height is guessed. Switch to manual scoring if you need to enter heights or verify every catch yourself. Physical two-ball testing is still required.

The scoreboard binds to loopback. Live mode opens the receiver on TCP 8080; allow access only on a trusted private network and never port-forward it. No raw sensor data is saved. Run `npm test` from `ball-2/` for all shared, scoring, and HTTP/WebSocket tests.

## Projector rules for a group

In Game setup, select **Open projector rules**, then **Enter full screen** (or press F11 on Windows). The slide uses the default rules: 1 ft minimum, 99–100 ft wins, and a drop or a total over 100 ft busts. If you need the slide without running Node.js, open `rules.html` directly from this folder; keep `rules.js` next to it for the full-screen button.

For a 16:9 image to drop into slides or open directly, use [toss-count-rules.png](toss-count-rules.png).
