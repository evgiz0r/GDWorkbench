# GDWorkbench logo

Evgeni, 2026-11-30: "lets think of a logo". Round 1: eight original concepts (no Geometry Dash / RobTop art), each proofed
large and small (32 / 16 px), light and dark, with the wordmark and a note on whether it can be built from GD objects in a
level (e.g. beside the end signature, tools/signature.js).

- Page: https://claude.ai/artifact/HJS2PXjiR8JiiDdpHVkH14 -- his 0-10 scores and notes in db collection `logo` (doc per concept id).
- `logo/marks.js` -- the marks (64x64 SVG markup, `var(--i)` ink, `var(--a)` accent). `logo/svg/` -- each as light / dark SVG.
- `node tools/logo_page.js` rebuilds `logo/page.html` and `logo/svg/`; republish the page from `logo/page.html`.
- Colours: ink #16171d / #f3f1ea, accent #ff6a1a / #ff8a3a. Wordmark: Sora, "GD" 800 + "Workbench" 500.

Status: waiting on his scores. Next: refine the top 2-3 (variants, wordmark), then a version built from GD objects for the end sign.

## Round 2 (2026-11-30)

Evgeni picked the Bench from round 1 ("i like the first"). Round 2 = six Bench versions (bold, both lit, with a saw, placing,
3/4 view, app icon) and the name lockups (beside / stacked, light / dark) for Bench, bold, the app icon and the original. Same
page and db `logo` (ids `b-bold`, `b-lit`, `b-saw`, `b-place`, `b-3q`, `b-icon`); round 1 folded below. Marks may use
`var(--p)` (the paper colour) besides `--i` / `--a`. Next: his pick -> final mark + a GD-object version for the end sign.

## Chosen: Bench, bold (2026-11-30)

Evgeni: "lets go with the first again" = round 2's first, `b-bold`. The logo files: `logo/svg/b-bold-light.svg`,
`logo/svg/b-bold-dark.svg`, and the app icon `logo/svg/b-icon-*.svg`. Colours: ink #16171d (night #f3f1ea), accent #ff6a1a
(night #ff8a3a); the name in Sora, "GD" 800 + "Workbench" 500.
In levels: the end signature's "GDWorkbench" line has the mark beside it (tools/signature.js `benchGrid`, a 16 x 16 pixel
grid -> 8 objects on T4; `overlay({mark: false})` leaves it out).
