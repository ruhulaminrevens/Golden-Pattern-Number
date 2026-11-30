<div align="center">

<img src="assets/icons/icon-128.png" width="96" height="96" alt="Golden Pattern Number icon">

<h1>Golden Pattern Number</h1>
<p><strong>বাংলাদেশের Golden SIM Number খুঁজুন, যাচাই করুন, ট্র্যাক করুন — সম্পূর্ণ আপনার browser-এ।</strong></p>
<p><strong>v2.1.0 — Intelligence Platform</strong> · Chrome / Edge Manifest V3 extension · <a href="CHANGELOG.md">Changelog</a> · <a href="docs/releases/v2.1.0.md">Release notes</a></p>
<p>
  <a href="#install--ইনস্টল">🚀 Install</a> ·
  <a href="#features--ফিচার">✨ Features</a> ·
  <a href="#how-scoring-works">🧮 Scoring</a> ·
  <a href="PRIVACY.md">🛡️ Privacy</a> ·
  <a href="docs/ARCHITECTURE.md">🏗️ Architecture</a>
</p>

<img src="docs/assets/dashboard-overview.png" alt="Intelligence Studio dashboard" width="900">

</div>

> [!IMPORTANT]
> **Patterns, not stock.** Generated and archived numbers are mathematical candidates or past sightings — not confirmed inventory or prices. The extension never books, buys, submits search forms or calls hidden operator APIs. সবসময় operator বা seller-এর কাছে availability ও দাম নিশ্চিত করুন।

## Install · ইনস্টল

1. [Download ZIP](https://github.com/ruhulaminrevens/Golden-Pattern-Number/archive/refs/heads/main.zip) এবং extract করুন (অথবা Releases থেকে `golden-pattern-number-v2.1.0.zip`).
2. `chrome://extensions/` বা `edge://extensions/` খুলুন → **Developer mode** চালু করুন।
3. **Load unpacked** → যে folder-এ `manifest.json` আছে সেটি select করুন → extension pin করুন।
4. প্রথমবার install করলে Welcome dashboard খুলবে। Supported SIM shop-এর number list খুললে Live panel নিজে থেকেই আসবে।

**Upgrading from v1.x:** একই folder-এ নতুন files replace করে **Reload** চাপুন। Extension remove করবেন না — archive, shortlist ও preferences থেকে যাবে। v1.3.0-এর পুরোনো root-level `.js/.html/.css` files মুছে ফেলতে পারেন; v2 শুধু `manifest.json`, `src/` ও `assets/` ব্যবহার করে।

## Features · ফিচার

| Area | What you get |
|---|---|
| 🛰️ **Live panel** | GP, Banglalink, Robi, Cirkle/Airtel ও Teletalk-এর official SIM pages-এ floating panel, golden numbers outline, tier badges, toolbar badge, session history, one-click ☆ save, bounded opt-in auto refresh (1–10 attempts, 20–120 s apart) |
| 🧠 **Pattern engine** | 54-template library in 5 families (Classic 14, 6-digit endings, full mirror, repeating blocks, pairs & rotations), `X` wildcard, custom templates, brand phoneword (NABIAD → 622423), 16 scoring signals, per-signal breakdown, 5 tiers |
| 📊 **Intelligence Studio** | Overview analytics (tiers, 14-day activity, top signals, operators), ranked archive with operator / match / tier / recency filters, number detail drawer with digit profile, `/` global search |
| ✦ **Pattern Studio** | All-series generation (39,060 candidates in a background worker), fixed middle, required ending, allowed digits, archive cross-check, operator-ready search value |
| ⌕ **Quick analyzer** | যেকোনো text paste করুন বা page-এ text select করে right-click → *Analyze numbers with Golden Pattern* (Bangla digits ও +880 support) |
| ★ **Shortlist** | Seller quote, note, star, CSV / JSON export, JSON import; popup, dashboard ও live panel-এ shared |
| ⇅ **Data control** | Archive JSON backup, merge-import of JSON backups and archive CSV exports (v1.3.0 / v2), CSV exports everywhere, clear archive |
| 🎨 **Design** | Dark-first futuristic UI, light / system themes, keyboard focus states, reduced-motion support |

<table>
  <tr>
    <td width="50%"><img src="docs/assets/live-panel.png" alt="Live panel on a SIM shop page"><br><sub>Live panel highlighting matches on a shop number list (mock page)</sub></td>
    <td width="50%"><img src="docs/assets/dashboard-drawer.png" alt="Number detail drawer"><br><sub>Detail drawer: score breakdown, digit profile, evidence, shop query</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/dashboard-studio.png" alt="Pattern Studio"><br><sub>Pattern Studio and brand quick targets</sub></td>
    <td width="50%"><img src="docs/assets/popup.png" alt="Popup"><br><sub>Popup: scan, paste, generate, shortlist</sub></td>
  </tr>
</table>

## Workflow · কীভাবে ব্যবহার করবেন

1. **Shop খুলুন** — popup → *SIM shops* বা dashboard → *Operator directory*. Number list দেখান; Teletalk-এ আগে নিজে delivery select করে Continue চাপুন।
2. **Archive বাড়তে দিন** — প্রতিটি visible batch locally save হয় (max 50,000) এবং dashboard-এ rank হয়।
3. **Pattern Studio দিয়ে hunt করুন** — brand ও template বেছে generate করুন, candidate-এর shop-ready query copy করে operator-এর search field-এ নিজে paste ও submit করুন।
4. **Shortlist করুন** — ☆ চাপুন, seller quote ও note লিখুন, CSV/JSON export করুন।

Shortcuts: <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>G</kbd> opens the dashboard · <kbd>/</kbd> focuses archive search · <kbd>Esc</kbd> closes the drawer.

## Patterns

Templates describe the 8 digits after the 3-digit prefix. **A–D** are letters (distinct letters = distinct digits), **X** is any digit, and **0–9** are fixed digits. Pick whole families or single templates in the popup (*Search preferences*) or in Pattern Studio; Classic 14 is selected by default.

| Family | Templates |
|---|---|
| **Classic 14** (default) | AA ABC ABC · BB ABC ABC · CC ABC ABC · AA ABC CBA · BB ABC CBA · CC ABC CBA · AA AAB BAA · AA AAB AAB · BB AAB BAA · BB AAB AAB · CB AAC AAB · BC AAB AAC · AA ABB ABB · BB ABB ABB |
| **6-digit endings** | XX AA BB AA · XX AB AB AB · XX ABC ABC · XX ABC CBA · XX AA BB CC · XX AAA BBB · XX AB BC CA · XX AAB AAB · XX ABB ABB · XX ABA ABA · XX ABB BBA · XX AAA AAA · XX ABC BCA · XX AB BA AB |
| **Full mirror** | ABCD DCBA · AABB BBAA · ABBA ABBA · AABC CBAA · ABAB BABA · AAAB BAAA · ABBB BBBA · ABCC CCBA |
| **Repeating blocks** | ABCD ABCD · ABAB ABAB · AABB AABB · ABAB CDCD · AAAA BBBB · AAAA AAAA · ABC ABC AB · AAB AAB AA · AAAB AAAB · ABBB ABBB |
| **Pairs & rotations** | AA BB CC DD · AB BC CD DA · AB BC CA AB · AB BA CD DC · AB AB CC DD · AB CD CD AB · AA BC BC AA · AB BC CA BC |

Classic 14 has 13 structural types (CB AAC AAB and BC AAB AAC are equivalent under swapping B/C) and yields 5,580 candidates per prefix, 39,060 across the seven active series and 50,220 across all nine prefixes. Ending templates with three letters (e.g. XX ABC ABC) yield 72,000 per series, so a single generation run is capped at 500,000 candidates and the UI shows the estimate before you generate.

011 is legacy/inactive and 012 reserved/unconfirmed (both off by default). 013/017 Grameenphone · 014/019 Banglalink · 015 Teletalk · 016 Airtel/Robi · 018 Robi. Mobile number portability means a prefix is not proof of the current operator.

## How scoring works

Additive pattern points — **not** a probability, price or popularity measure.

| Signal | Points | Signal | Points |
|---|---:|---|---:|
| Exact brand code | 100 | Three pairs (AA BB CC) | 20 |
| Exact template | 40 | Alternating pair (ABABAB) ✨ | 20 |
| Repeated brand block | 35 | 4+ repeat | 15 |
| Block repeat (ABCD ABCD) ✨ | 30 | Double prefix | 10 |
| Full mirror (8-digit palindrome) ✨ | 30 | Two or fewer digits | 10 |
| Repeated triple | 25 | Round ending (…000) ✨ | 10 |
| Palindrome (last 6) | 25 | Run of 4 (1234 / 4321) ✨ | 8 |
| Sequence (last 6) | 25 | Phi digit motif (161803) | 5 |

✨ new in v2.0.0. Tiers: **Legend** 100+ · **Diamond** 65+ · **Gold** 40+ · **Silver** 20+ · **Standard**. Golden numbers here differ from the golden ratio (φ ≈ 1.6180339); the 161803 motif is recognised for fun.

## Privacy and limitations

Local-only: no servers, accounts, analytics or remote code. Permissions: `activeTab`, `scripting`, `storage`, `contextMenus`, plus content scripts only on the official SIM pages in `manifest.json`. Reads top-level visible text only (not images, canvas, hidden inventory or cross-origin frames); unrelated contact numbers on scanned pages can also be detected. Source links omit query strings. Operator websites change their markup without notice, so live adapters can need updates. Details: [PRIVACY.md](PRIVACY.md).

## Development

Requires Node.js 20+; no npm dependencies.

```bash
npm run check     # syntax + safety rules (no eval/fetch/innerHTML/remote code)
npm test          # node:test suites: engine, studio, shops, manifest integrity
npm run package   # dist/golden-pattern-number-v<version>.zip (reproducible)
npm run e2e       # optional: Playwright + Chromium smoke test with the unpacked extension
npm run validate  # check + test + package
```

GitHub Actions runs `validate` on every push and pull request (Ubuntu + Windows, Node 20 / 22). When `manifest.json`'s version changes on `main`, the release workflow publishes `vX.Y.Z` with the ZIP and `docs/releases/vX.Y.Z.md` — it never overwrites an existing tag. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the code map.

## References

- Chrome extensions: [activeTab and scripting](https://developer.chrome.com/docs/extensions/get-started/tutorial/scripts-activetab)
- BTRC SIM series: [The Daily Star](https://online.thedailystar.net/business/news/btrc-introduce-separate-sim-series-iot-m2m-devices-4050931)
