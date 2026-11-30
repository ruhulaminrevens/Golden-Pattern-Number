# Golden Pattern Number

Chrome / Edge Manifest V3 extension for mathematical Bangladesh SIM number discovery.

## Install

1. [Download ZIP](https://github.com/ruhulaminrevens/Golden-Pattern-Number/archive/refs/heads/main.zip) and extract.
2. Open `chrome://extensions/` or `edge://extensions/`. Enable Developer mode.
3. Click **Load unpacked**, select the extracted folder containing manifest.json, and pin the extension.
4. Open a supported SIM shop listing and display its number list. The Live panel appears automatically; no extension click needed. For unsupported pages use **Scan current tab**.

## Workflow

- Find & scan: visible or selected text from active page, or pasted public listing. Results are unverified observations, not confirmed inventory.
- Generate: enumerate selected templates for selected prefixes; generated numbers are not stock.
- Shortlist: save locally, manually record seller price, remove or export CSV.
- SIM shops: official portal links; manually refresh the listings before rescanning.
- Default brand NABIAD maps to 622423. Ranking is additive pattern points, not probability or measured customer preference.

## Patterns

```
AA ABC ABC
BB ABC ABC
CC ABC ABC
AA ABC CBA
BB ABC CBA
CC ABC CBA
AA AAB BAA
AA AAB AAB
BB AAB BAA
BB AAB AAB
CB AAC AAB
BC AAB AAC
AA ABB ABB
BB ABB ABB
```

14 distinct written templates, 13 structural types: CB AAC AAB and BC AAB AAC are equivalent under swapping B/C. Distinct letters must map to distinct digits. Custom templates have exactly eight positions after prefix (A–D or fixed digits; literals can equal letters). The built-ins yield 5,580 unique candidates per prefix, 39,060 across seven active series, and 50,220 across all nine requested prefixes.

011 is legacy/inactive; 012 is reserved/unconfirmed; both optional and disabled by default. 013/017 GP; 014/019 Banglalink; 015 Teletalk; 016 Airtel/Robi; 018 Robi. MNP means prefix is not proof of current operator.

Golden numbers differ from the mathematical golden ratio (φ ≈ 1.6180339); the engine optionally recognizes the 161803 digit motif along with repeated triples, mirror symmetry, pairs, sequences and brand motifs.

## Privacy and limitations

Uses activeTab, scripting, storage and narrow content-script matches for specified public SIM shop paths. No remote scripts, broad all-sites permission, hidden API requests, reminders, payment or booking. Bounded opt-in refresh uses visible controls. Scan public SIM sale listings only: unrelated contact numbers can also be detected. Data processed locally; shortlist and observed shop numbers persist locally. Top-level rendered text only, not canvas, images, hidden inventory or cross-origin frames. Confirm seller quote, ownership and current availability independently. Source links omit query/fragment for privacy. No live inventory API integration.

## Tests

Run `node tests.js`. Engine tests cover counts, all templates, distinct digits, international/Bangla format, keypad brand and custom templates. Browser and live portal smoke tests remain manual.

## Files

manifest.json · popup.html · style.css · popup.js · engine.js · live.js · worker.js · tests.js · README.md

## References

https://developer.chrome.com/docs/extensions/get-started/tutorial/scripts-activetab

https://online.thedailystar.net/business/news/btrc-introduce-separate-sim-series-iot-m2m-devices-4050931

## v1.1.0 — Live shop overlay

- Automatically shows a floating, minimizable panel on supported GP, Banglalink, Robi and Airtel SIM paths; watches visible DOM changes only (350 ms debounce).
- Green outlines mark exact templates/brand motifs; gold outlines mark other golden patterns; unrelated visible numbers may still be detected. Exact-match count appears on the toolbar badge. No network polling. v1.1.1 adds optional bounded GP refresh.
- Popup stores live preferences locally. Disable the panel using its checkbox. Teletalk and unsupported paths still use manual scan.
- Existing shortlist and generator are preserved. After replacing files, reload the extension and refresh the shop tab. Browser smoke tests remain pending.

## v1.1.1 — Refresh and History

- DOM monitoring plus local rescan every two seconds on the visible tab. Current list, batch counter, last scan, and session history (500 unique numbers). History resets on reload or preference change; older results are not stock claims.
- GP Buy Now pages: optional Start auto uses the visible Get new numbers control, max 10 attempts, 20 seconds apart. Stops at exact/brand match, hidden tab, missing control, no changed batch within 12 seconds, or user stop. No direct API or booking. Scripted clicks may not work on every site; manual refresh always available.
- Other supported shops: passive scanning, manual refresh. Run node live-tests.js. Actual Chrome/shop integration remains to be tested.

## v1.1.2 — Multi-operator live scan

- Adds Cirkle and Teletalk number-selection routes and Robi bare-domain/localized variants. Teletalk requires manual delivery selection and Continue first; extension never clicks Continue.
- Scans SIM radio/checkbox options first; fallback scans compact number-only elements within the shop page, excludes footer/navigation/contact links, and filters by operator prefix. Fallback is heuristic, not inventory verification.
- All supported shops can use bounded opt-in refresh if a unique named control is detected. GP Get new numbers / Banglalink Load More Number are named adapters. For unlabeled Robi/Cirkle/Teletalk icons, Link refresh icon accepts a user-clicked visible icon button and uses only that same connected element; if replaced or ambiguous, manually refresh or relink. No arbitrary click, hidden API, purchase or booking.
- Show all detected SIM numbers includes non-matches; history remains session-only. Auto limits unchanged (10 attempts, at least 20 seconds apart, stops on exact match, hidden tab, no changed batch or unavailable control). Real operator DOM integration remains unverified.

## v1.2.0 — Smart Search Engine

- Local IndexedDB archive: up to 50,000 distinct shop+number observations, survives tab reload and browser restart. Oldest observations evicted at capacity; older v1.1.2 session history is not migrated. Archive is not live inventory. Clearing archive does not clear shortlist; a new observed batch can repopulate it.
- Dashboard opens from popup or Live Panel; operator/match/digit filters, ranked top 10/50/100/250, filtered CSV, first/last seen, source links and custom pattern target generator.
- Targeted search suggests brand suffixes and pattern examples, with one-click copy. Paste into operator search field and submit manually; no automatic search form submission or hidden API. GP/Teletalk remain refresh-based.
- Configurable per-run refresh limit 1/3/5/10 and 20–120 second delay, opt-in sound for newly detected exact/brand matches. No scheduled task or booking. Session history remains capped at 500; dashboard is the persistent archive.
- Tests: node tests.js, node live-tests.js, node shop-tests.js, node target-tests.js. Actual IndexedDB/browser/operator integration requires smoke testing.

## v1.3.0 — Intelligence Studio

- Dashboard with sticky sidebar, responsive drawer, Pattern Studio and paginated archive. All 14 templates, custom templates, series, fixed middle, suffix and allowed digits. Historical matches ranked first, then mathematical score (sequential triple bonus). Generated numbers are not verified inventory.
- Operator-aware copy-ready queries, manual submission, official links. CSV exports for archive and candidates. Local JSON backup and validated merge restore; preserves timestamps, deduplicates shop+number and caps at 50,000. No GitHub data upload.
- Update in place (same folder and extension ID), do not remove extension. Run `node studio-tests.js` plus prior tests. Chrome, IndexedDB and operator runtime smoke tests remain pending.
