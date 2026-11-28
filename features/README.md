# The feature board (artifact)

The page for FEATURES.md: one card per GD feature moving through study -> sim -> understand -> GD lab -> generator ->
viewer. Private claude.ai artifact: https://claude.ai/artifact/PWPmkAdpoc6Y8RZNjQx9Nb

- `features/page.html`: the page (hover + refresh snippets in). Loads `data.json` from beside itself.
- `node tools/features_data.js --out <file>`: builds data.json from `knowledge/features.json` + intent results.
- db collections: `features` (live card changes by sessions, doc = feature id), `marks` (his notes, revision docs,
  newest per item wins; Claude marks `seen: true, reply`), `send` (each 📨), `pagework` (this page's work).
- Republish: Artifact publish `features/page.html` with `files: {"data.json": <out>}`, capabilities `{db: {}, comments: {}}`
  on the first publish (omit later to keep them).
