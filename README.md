# Golden Pattern Number

Chrome / Edge Manifest V3 extension for mathematical Bangladesh SIM number discovery.

## Install

1. [Download ZIP](https://github.com/ruhulaminrevens/Golden-Pattern-Number/archive/refs/heads/main.zip) and extract.
2. Open `chrome://extensions/` or `edge://extensions/`. Enable Developer mode.
3. Click **Load unpacked**, select the extracted folder containing manifest.json, and pin the extension.
4. Open a public SIM shop listing and display its number list. Click extension → **Scan current tab**.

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

Only activeTab, scripting and storage permissions; no remote scripts, broad host permission, automated requests, reminders, payment or booking. Scan public SIM sale listings only: unrelated contact numbers can also be detected. Data processed locally; only explicitly saved results persist. Top-level rendered text only, not canvas, images, hidden inventory or cross-origin frames. Confirm seller quote, ownership and current availability independently. Source links omit query/fragment for privacy. No live inventory API integration.

## Tests

Run `node tests.js`. Engine tests cover counts, all templates, distinct digits, international/Bangla format, keypad brand and custom templates. Browser and live portal smoke tests remain manual.

## Files

manifest.json · popup.html · style.css · popup.js · engine.js · tests.js · README.md

## References

https://developer.chrome.com/docs/extensions/get-started/tutorial/scripts-activetab

https://online.thedailystar.net/business/news/btrc-introduce-separate-sim-series-iot-m2m-devices-4050931
