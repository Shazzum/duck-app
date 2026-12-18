# Daily duck listening (plan, not built yet)

Goal: each morning near sunrise, listen to the Halowell Arlo camera for a few minutes and report whether ducks were heard.

1. **Record.** A script on a computer that stays on signs in to Arlo with [pyaarlo](https://pypi.org/project/pyaarlo) (unofficial; Arlo has no public API), opens the camera's live stream about 15 minutes before sunrise, and saves 3 to 5 minutes of audio with ffmpeg. The Arlo sign-in code is read from Gmail over IMAP with a Gmail app password. Both passwords live only on that computer.
2. **Listen.** [BirdNET-Analyzer](https://github.com/birdnet-team/BirdNET-Analyzer) (free, Cornell Lab and TU Chemnitz) scans the audio with the location and week set, keeping only waterfowl species above a confidence threshold.
3. **Report.** The script writes a small result (time, species, number of detections, top confidence) that the app reads and shows on the Hunt tab and in the morning briefing.

Risks: Arlo can change its private API and break sign-in; each live view uses some camera battery; wind and rain hide calls, so run it a week alongside Dad's own listening before trusting it.
Waiting on: Sam's choice of computer.
