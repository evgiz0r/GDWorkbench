# GDLM 122 Canvas Run in real GD (probe mod, played from file, nothing installed)

## Runs of 2026-12-23, first version (commit 2e696f20): 13 attempts, 13 as the sim said

| run | GD | the sim |
|---|---|---|
| the route, 50 screenshots | cleared | clears |
| every press 42 ms early | cleared | clears |
| every press 21 ms late | cleared | clears |
| held 15.8-16.6 s | died 17.28 s, ball | 17.28 |
| held 21.1-21.9 s | died 21.47 s, ball | 21.48 |
| held 26.4-27.2 s | died 27.11 s, ship | 27.11 |
| held 31.7-32.5 s | died 32.07 s, ship | 32.08 |
| held 37.0-37.8 s | cleared | clears |
| held 42.2-43.0 s | died 42.23 s, spider | 42.23 |
| held 47.5-48.3 s | died 49.25 s, ship | 49.25 |
| held 52.8-53.6 s | cleared | clears |
| held 55.4-56.2 s | died 56.84 s, ball | 56.84 |
| held 58.0-58.9 s | died 58.39 s, ball | 58.39 |

- Paths apart only for moments: 6 units for one tick at 21.53 s (ball), 1.2 at 36.33-36.46 s (robot), one tick per spider teleport,
  1.5 at 42.63 s (swing).
- 60 fps with 32,263 objects; 52 slow frames (worst 55 ms), only in the run that took the screenshots.
- The probe quits at the first clear, so a runs file must put the runs the sim clears LAST (tools/nightruns.js does since this run).
