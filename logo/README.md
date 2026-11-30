# GDWorkbench logo

Evgeni, 2026-11-30: "lets think of a logo". Round 1: eight original concepts (no Geometry Dash / RobTop art), each proofed
large and small (32 / 16 px), light and dark, with the wordmark and a note on whether it can be built from GD objects in a
level (e.g. beside the end signature, tools/signature.js).

- Page: https://claude.ai/artifact/HJS2PXjiR8JiiDdpHVkH14 -- his 0-10 scores and notes in db collection `logo` (doc per concept id).
- `logo/marks.js` -- the marks (64x64 SVG markup, `var(--i)` ink, `var(--a)` accent). `logo/svg/` -- each as light / dark SVG.
- `node tools/logo_page.js` rebuilds `logo/page.html` and `logo/svg/`; republish the page from `logo/page.html`.
- Colours: ink #16171d / #f3f1ea, accent #ff6a1a / #ff8a3a. Wordmark: Sora, "GD" 800 + "Workbench" 500.

Status: waiting on his scores. Next: refine the top 2-3 (variants, wordmark), then a version built from GD objects for the end sign.
