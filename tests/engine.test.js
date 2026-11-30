const test = require("node:test");
const assert = require("node:assert/strict");
const { E } = require("./helpers");

test("built-in templates yield documented candidate counts", () => {
  assert.equal(E.generate(["013"], E.patterns).length, 5580);
  assert.equal(E.generate(E.ACTIVE_PREFIXES, E.patterns).length, 39060);
  assert.equal(E.generate(Object.keys(E.operators), E.patterns).length, 50220);
});

test("every template matches its own instance and enforces distinct digits", () => {
  for (const p of E.patterns) {
    const n = "013" + E.clean(p).replace(/A/g, "4").replace(/B/g, "2").replace(/C/g, "3");
    assert.ok(E.match(n, p), p);
  }
  assert.equal(E.match("01344444444", "AA ABC ABC"), false);
  assert.equal(E.match("0134442342", "AA ABC ABC"), false, "invalid length");
});

test("custom templates and literals", () => {
  assert.equal(E.generate(["013"], ["12345678"]).length, 1);
  assert.equal(E.generate(["013"], ["AABBAABB"]).length, 90);
  assert.equal(E.generate(["099"], ["AABBAABB"]).length, 0, "unknown prefix ignored");
  assert.throws(() => E.clean("AB"), /8 positions/);
  assert.deepEqual(E.safeTemplates(["AA ABC ABC", "bad", "1234ABCD"]), ["AA ABC ABC", "1234ABCD"]);
});

test("extract normalises international, spaced and Bangla-digit numbers", () => {
  assert.equal(E.extract("013 44 423 423; +880-1744-423423; ০১৯৪৪৪২৩৪২৩; 9013444234239").join(","), "01344423423,01744423423,01944423423");
  assert.deepEqual(E.extract(null), []);
});

test("phoneword and brand scoring", () => {
  assert.equal(E.phoneword("NABIAD"), "622423");
  assert.ok(E.analyze("01366622622").tags.includes("Repeated brand block"));
  const b = E.analyze("01344622423");
  assert.ok(b.tags.includes("Exact brand code"));
  assert.equal(b.tier, "legend");
  // v2 fix: 1–2 letter brands no longer award +100 to every number ending in that digit
  assert.equal(E.analyze("01312345672", E.patterns, "A").tags.includes("Exact brand code"), false);
});

test("v2 pattern signals", () => {
  const has = (n, t) => E.analyze(n).tags.includes(t);
  assert.ok(has("01398121212", "Alternating pair"));
  assert.ok(has("01342314231", "Block repeat"));
  assert.ok(has("01312344321", "Full mirror"));
  assert.ok(has("01390123477", "Run of 4"));
  assert.ok(has("01398765000", "Round ending"));
  assert.ok(!has("01398123456", "Run of 4"), "sequence tail is not double counted as a run");
});

test("score equals the sum of the points breakdown, tiers follow thresholds", () => {
  for (const n of ["01344423423", "01312344321", "01398765000", "01700000000", "01912345678"]) {
    const a = E.analyze(n);
    assert.equal(a.score, a.points.reduce((s, p) => s + p.points, 0), n);
    assert.equal(a.tags.length, a.points.length);
    assert.equal(a.tier, E.tierOf(a.score).id);
  }
  assert.equal(E.tierOf(100).id, "legend");
  assert.equal(E.tierOf(65).id, "diamond");
  assert.equal(E.tierOf(40).id, "gold");
  assert.equal(E.tierOf(20).id, "silver");
  assert.equal(E.tierOf(0).id, "standard");
});

test("scoring guide lists every signal the engine can award", () => {
  const values = new Set(E.SCORE_GUIDE.map(g => g[1]));
  const seen = new Map();
  for (const n of E.generate(["013"], E.patterns).concat(["01366622622", "01344622423", "01312344321", "01398765000", "01390123477", "01316180399", "01398121212"])) {
    for (const p of E.analyze(n).points) seen.set(p.tag, p.points);
  }
  for (const [tag, pts] of seen) {
    assert.ok(values.has(pts), tag + " points missing from guide");
    assert.ok(E.SCORE_GUIDE.some(g => g[0].startsWith(tag)), tag + " missing from guide");
  }
});

test("helpers: exact/golden, format, digit stats", () => {
  const a = E.analyze("01344423423");
  assert.ok(E.isExact(a));
  assert.ok(E.isGolden(a));
  assert.equal(E.format("01344423423"), "013 44 423 423");
  assert.deepEqual(E.digitStats("01344423423").distinct, 3);
});

test("generation stays fast", () => {
  const t0 = performance.now();
  const all = E.generate(Object.keys(E.operators), E.patterns);
  for (const n of all.slice(0, 20000)) E.analyze(n);
  assert.ok(performance.now() - t0 < 3000, "took " + (performance.now() - t0));
});

test("template library: valid, no structural duplicates, classic set unchanged", () => {
  assert.deepEqual(E.LIBRARY[0].templates, E.patterns);
  assert.equal(E.patterns.length, 14);
  const seen = new Map();
  for (const t of E.ALL_TEMPLATES) {
    const c = E.clean(t);
    assert.ok(!seen.has(c), t + " duplicates " + seen.get(c));
    seen.set(c, t);
  }
  assert.ok(E.ALL_TEMPLATES.length >= 50, "library has " + E.ALL_TEMPLATES.length);
  for (const g of E.LIBRARY) assert.ok(g.label && g.hint && g.templates.length, g.id);
});

test("wildcard X and the requested pattern shapes", () => {
  assert.ok(E.match("01398334433", "XX AA BB AA"), "AA BB AA ending");
  assert.ok(!E.match("01398333333", "XX AA BB AA"), "A and B must differ");
  assert.ok(E.match("01377121212", "XX AB AB AB"), "X may equal a letter");
  assert.ok(E.match("01398344553", "XX AB BC CA"), "AB BC CA chain");
  assert.ok(E.match("01398123123", "XX ABC ABC"));
  assert.ok(E.match("01312344321", "ABCD DCBA"));
  assert.ok(E.match("01312341234", "ABCD ABCD"));
  assert.equal(E.generate(["013"], ["XX AA BB AA"]).length, 9000);
  assert.equal(E.templateSize("XX ABC ABC"), 72000);
  assert.equal(E.estimate(["013", "017"], ["AA ABC ABC", "XX AA BB AA"]), 2 * (720 + 9000));
  for (const g of E.LIBRARY) for (const t of g.templates) {
    const n = E.generate(["013"], [t]);
    assert.equal(n.length, E.templateSize(t), t);
    assert.ok(E.match(n[0], t) && E.match(n[n.length - 1], t), t);
    assert.ok(E.analyze(n[0], [t]).hits.includes(t), t);
  }
});
