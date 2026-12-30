# ErgoVision

Offline ergonomic and manual-handling risk analysis from video (REBA, RULA, NIOSH, KIM, OCRA, PPE check). Runs in the browser. Videos analysed on a device stay on that device. This public build contains animated training examples and one real before/after pair (reel loading) with every face blurred in the video itself.

## Releases

The number is the same in `index.html` (EV_VERSION), `sw.js` and `version.json`; raise all three together, separately for the main page and `plus/`.

- **2.4.4 / Plus 1.0.1** (2026-12-30): a loading line while the 40 MB page arrives; the page is downloaded once on a first visit (it was twice), the app works offline after it, and an update no longer downloads twice. "Record and analyse" from the live camera works again (recorded videos carry no length). Live view: full width on phones, back camera first, camera names after the permission. Work files are checked and cleaned before they are opened; values below zero are refused when scoring again. Content security policy on both pages. Works when the browser blocks storage. REBA, RULA and NIOSH compared with the published tables (no difference).
