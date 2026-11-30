/*
 * Golden Pattern Number — pattern engine.
 *
 * Pure, dependency-free and DOM-free so the same file runs in the popup,
 * dashboard, content script, Web Worker, service worker and Node tests.
 * Ranking is additive pattern points. It is NOT a probability, a price
 * estimate or a statement about stock.
 */
"use strict";
(() => {
  const VERSION = "2.0.0";

  /** 14 written templates (13 structural types). Positions are the 8 digits after the 3-digit prefix. */
  const patterns = [
    "AA ABC ABC", "BB ABC ABC", "CC ABC ABC",
    "AA ABC CBA", "BB ABC CBA", "CC ABC CBA",
    "AA AAB BAA", "AA AAB AAB", "BB AAB BAA", "BB AAB AAB",
    "CB AAC AAB", "BC AAB AAC",
    "AA ABB ABB", "BB ABB ABB"
  ];

  const operators = {
    "011": "Legacy / inactive",
    "012": "Reserved / unconfirmed",
    "013": "Grameenphone",
    "014": "Banglalink",
    "015": "Teletalk",
    "016": "Airtel / Robi",
    "017": "Grameenphone",
    "018": "Robi",
    "019": "Banglalink"
  };

  const ACTIVE_PREFIXES = ["013", "014", "015", "016", "017", "018", "019"];

  /** Tags that make a number "golden" without being an exact template / brand match. */
  const GOLDEN_TAGS = [
    "Repeated triple", "Palindrome", "Three pairs", "4+ repeat", "Sequence", "Phi digit motif",
    "Alternating pair", "Block repeat", "Full mirror", "Run of 4", "Round ending"
  ];

  /** Tiers are presentation labels over the additive score. */
  const TIERS = [
    { id: "legend", label: "Legend", min: 100 },
    { id: "diamond", label: "Diamond", min: 65 },
    { id: "gold", label: "Gold", min: 40 },
    { id: "silver", label: "Silver", min: 20 },
    { id: "standard", label: "Standard", min: 0 }
  ];

  /** Human-readable scoring guide (kept next to analyze() so they stay in sync; tested). */
  const SCORE_GUIDE = [
    ["Exact brand code (brand keypad digits at the end)", 100],
    ["Exact template (any selected template)", 40],
    ["Repeated brand block (e.g. 622 622)", 35],
    ["Block repeat (ABCD ABCD)", 30],
    ["Full mirror (8-digit palindrome)", 30],
    ["Repeated triple (last 6: XYZ XYZ)", 25],
    ["Palindrome (last 6)", 25],
    ["Sequence (last 6: 123456 / 654321…)", 25],
    ["Three pairs (AA BB CC)", 20],
    ["Alternating pair (ABABAB)", 20],
    ["4+ repeat (same digit 4+ times)", 15],
    ["Double prefix (first two digits equal)", 10],
    ["Two or fewer digits (last 6)", 10],
    ["Round ending (…000)", 10],
    ["Run of 4 (1234 / 4321 inside)", 8],
    ["Phi digit motif (161803)", 5]
  ];

  const SEQUENCES = ["012345", "123456", "234567", "345678", "456789", "987654", "876543", "765432", "654321", "543210"];
  const KEYPAD = ["ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"];
  const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
  const NUMBER_RE = /(?<![\d+])(?:\+?88[ \t-]?)?0[ \t-]?1[ \t-]?[1-9](?:[ \t-]?\d){8}(?!\d)/g;
  const VALID_RE = /^01[1-9]\d{8}$/;

  /** Extract unique, normalised 11-digit BD mobile numbers (handles +880, spaces, dashes, Bangla digits). */
  function extract(text) {
    const ascii = String(text ?? "").replace(/[০-৯]/g, c => String(BANGLA_DIGITS.indexOf(c)));
    const out = new Set();
    for (const m of ascii.matchAll(NUMBER_RE)) out.add(m[0].replace(/\D/g, "").slice(-11));
    return [...out];
  }

  function isValid(n) { return VALID_RE.test(String(n)); }

  /** Normalise a template to 8 chars of A–D / 0–9 or throw. */
  function clean(p) {
    const s = String(p).toUpperCase().replace(/[\s-]/g, "");
    if (!/^[A-D0-9]{8}$/.test(s)) throw new Error("Template must have 8 positions: A–D or digits.");
    return s;
  }

  function safeTemplates(list) {
    if (!Array.isArray(list)) return patterns.slice();
    return list.filter(p => { try { clean(p); return true; } catch { return false; } });
  }

  /** Does number n fit template p? Distinct letters must be distinct digits; literals must match. */
  function match(n, p) {
    if (!VALID_RE.test(n)) return false;
    const s = clean(p), v = n.slice(3), map = Object.create(null), used = new Set();
    for (let i = 0; i < 8; i++) {
      const c = s[i], d = v[i];
      if (c >= "0" && c <= "9") { if (c !== d) return false; continue; }
      if (c in map) { if (map[c] !== d) return false; continue; }
      if (used.has(d)) return false;
      map[c] = d; used.add(d);
    }
    return true;
  }

  /** Enumerate every number that fits the templates for the given prefixes (unknown prefixes ignored). */
  function generate(prefixes, ps) {
    const pre = [...new Set(prefixes)].filter(p => Object.hasOwn(operators, p));
    const out = new Set();
    for (const p of ps) {
      const s = clean(p), vars = [...new Set(s.match(/[A-D]/g) || [])], digits = new Array(vars.length);
      const used = new Array(10).fill(false);
      const emit = () => {
        let x = "";
        for (let i = 0; i < 8; i++) { const k = vars.indexOf(s[i]); x += k < 0 ? s[i] : digits[k]; }
        for (const q of pre) out.add(q + x);
      };
      const walk = depth => {
        if (depth === vars.length) { emit(); return; }
        for (let d = 0; d < 10; d++) {
          if (used[d]) continue;
          used[d] = true; digits[depth] = String(d); walk(depth + 1); used[d] = false;
        }
      };
      walk(0);
    }
    return [...out];
  }

  /** Map letters to phone keypad digits (NABIAD → 622423). */
  function phoneword(s) {
    return String(s ?? "").toUpperCase().replace(/[^A-Z]/g, "")
      .replace(/[A-Z]/g, c => String(KEYPAD.findIndex(k => k.includes(c)) + 2));
  }

  function tierOf(score) { return TIERS.find(t => score >= t.min) || TIERS[TIERS.length - 1]; }

  /**
   * Analyse one number. Returns hits (templates), tags (labels), points (tag → points breakdown),
   * additive score, tier and operator label. Backwards compatible with v1 fields.
   */
  function analyze(n, ps = patterns, brand = "NABIAD") {
    const x = n.slice(3), tail = n.slice(-6), hits = ps.filter(p => match(n, p)), tags = [], points = [];
    let score = 0;
    const add = (tag, v) => { tags.push(tag); points.push({ tag, points: v }); score += v; };

    if (hits.length) add("Exact template", 40);
    if (tail.slice(0, 3) === tail.slice(3)) add("Repeated triple", 25);
    if (tail === [...tail].reverse().join("")) add("Palindrome", 25);
    if (/^(.)\1(.)\2(.)\3$/.test(tail)) add("Three pairs", 20);
    if (x[0] === x[1]) add("Double prefix", 10);
    if (new Set(tail).size <= 2) add("Two or fewer digits", 10);
    if (/(\d)\1{3,}/.test(x)) add("4+ repeat", 15);
    if (SEQUENCES.includes(tail)) add("Sequence", 25);
    // v2 detections
    if (/^(\d)(\d)\1\2\1\2$/.test(tail) && tail[0] !== tail[1]) add("Alternating pair", 20);
    if (x.slice(0, 4) === x.slice(4)) add("Block repeat", 30);
    if (x === [...x].reverse().join("")) add("Full mirror", 30);
    if (!SEQUENCES.includes(tail) && /0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210/.test(x)) add("Run of 4", 8);
    if (/000$/.test(x)) add("Round ending", 10);

    const code = phoneword(brand);
    if (code.length >= 3 && x.endsWith(code)) add("Exact brand code", 100);
    else if (code.length === 6 && (tail === code.slice(0, 3).repeat(2) || tail === code.slice(3).repeat(2))) add("Repeated brand block", 35);
    if (x.includes("161803")) add("Phi digit motif", 5);

    const tier = tierOf(score);
    return { n, hits, tags, points, score, tier: tier.id, tierLabel: tier.label, operator: operators[n.slice(0, 3)] || "Unknown" };
  }

  const isExact = a => a.hits.length > 0 || a.tags.some(t => t.includes("brand"));
  const isGolden = a => a.tags.some(t => GOLDEN_TAGS.includes(t));

  /** "013 44 423 423" style grouping. */
  function format(n) { return n.slice(0, 3) + " " + n.slice(3, 5) + " " + n.slice(5, 8) + " " + n.slice(8); }

  /** Digit frequency and distinct-digit count of the 8 digits after the prefix. */
  function digitStats(n) {
    const counts = new Array(10).fill(0);
    for (const d of n.slice(3)) counts[d]++;
    return { counts, distinct: counts.filter(Boolean).length, sum: [...n.slice(3)].reduce((a, d) => a + Number(d), 0) };
  }

  globalThis.GPN = {
    VERSION, patterns, operators, ACTIVE_PREFIXES, GOLDEN_TAGS, TIERS, SCORE_GUIDE,
    extract, isValid, clean, safeTemplates, match, generate, phoneword, analyze,
    tierOf, isExact, isGolden, format, digitStats
  };
})();
