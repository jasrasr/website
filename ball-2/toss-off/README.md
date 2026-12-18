# Ball 2 Toss-Off

A local, 30-second two-player contest. Each toss earns one point. The Ball 2 phone app relays events; this project runs the scoreboard on your computer. It is not an app upload or a Hostinger deployment.

## Windows setup and launch

From the root of your website clone ([clone instructions](../README.md)):

```powershell
cd ball-2/toss-off
.\Start-Ball2.ps1
```

The launcher checks for Node.js 22 or newer and npm. If Node is missing or too old, it offers the normal Windows installer flow via WinGet (Node.js LTS), then installs the locked npm dependency with `npm ci`. It does not download Ball 2's separate demo: the compatible receiver is already included here. If WinGet is unavailable, install [Node.js LTS](https://nodejs.org/), reopen PowerShell and retry. If PowerShell blocks the script, use the manual steps below rather than changing system execution policy.

- `-SetupOnly`: install prerequisites and dependencies without starting the game.
- `-NoInstall`: check prerequisites and use the dependencies already installed; do not run installers.
- `-Live`: also start the phone receiver on the local network.

Open the Scoreboard address printed in the terminal (default **http://127.0.0.1:8787**). Choose **Start practice round** and use the simulation buttons. Press Ctrl+C in the terminal to stop. You don't need the balls or phone for practice.

### Manual setup (Windows, macOS or Linux)

Install Node.js 22 or newer, then in the `ball-2/toss-off` directory run `npm ci`, then `npm start`. For live mode, run `$env:BALL2_LAN = '1'; npm start` in PowerShell, or `BALL2_LAN=1 npm start` in Bash.

## Play with your two Ball 2s

1. Run `.\Start-Ball2.ps1 -Live` on Windows, or use the manual live command above. Put the phone and computer on the same trusted Wi-Fi network.
2. Find the computer's Wi-Fi IPv4 address (`ipconfig` on Windows). Keep the complete Sensor Lab address printed in the terminal, replacing only `<your-computer-LAN-IP>` with that IP. Keep the random suffix; it changes on restart.
3. On the phone, open Ball 2 **Sensor Lab** → stream icon. Enter that address, select **Toss**, turn on **Stream all connected balls**, and tap **Connect**. Leave Sensor Lab open. See Ball 2's [official stream setup](https://shop.ball2.ai/pages/socket-stream).
4. Toss one ball at a time before starting: the first is Player 1, the second is Player 2. Warm-up tosses don't score. Choose **Start live round**, then toss to score. **Reset** clears the player assignments.

The scoreboard only listens on this computer. Live mode opens TCP 8080 for the phone; only allow it on a trusted private network, never port-forward it to the internet. Windows Firewall may prompt; allow on **Private networks** only if needed. No raw sensor data or scores are stored. This prototype counts the app's `toss` events, not toss height. It consumes the documented `eventType`, `ballId` and `time` fields. Use `npm test` to run the checks. A real Ball 2 / iPhone test remains to be done.
