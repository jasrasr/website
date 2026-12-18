# Ball 2 games

Each game has its own folder with its source, launcher, and instructions.

- [Toss Count](toss-off/): a clean-catch streak and height game for one or two Ball 2s, including a practice simulator.

## Clone and start Toss Count in PowerShell

While [PR #244](https://github.com/jasrasr/website/pull/244) is under review, clone its branch into a separate folder:

```powershell
git clone --branch feature/ball-2-toss-game --single-branch https://github.com/jasrasr/website.git website-ball2
cd .\website-ball2\ball-2\toss-off
.\Start-Ball2.ps1
```

The PowerShell launcher opens **http://127.0.0.1:8787** in your default browser when the server is ready. On the **Setup** screen, choose **Practice** and select **Play**. To use your physical balls, stop the server with Ctrl+C and run `.\Start-Ball2.ps1 -Live` from the same folder. Follow the [phone setup instructions](toss-off/README.md#play-with-your-two-ball-2s).

The Windows launcher checks Node.js, installs Node LTS via WinGet if needed, and installs the game dependency. The receiver is included in the game folder. Nothing needs to be installed on Hostinger.
