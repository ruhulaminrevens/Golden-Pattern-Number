const test = require("node:test");
const assert = require("node:assert/strict");
const { E, S, T } = require("./helpers");

const o = { prefixes: ["013"], patterns: E.patterns, brand: "NABIAD", middle: "", suffix: "", digits: "" };

test("rank filters and puts archive observations first", () => {
  assert.equal(S.rank(E, o).length, 5580);
  assert.equal(S.rank(E, { ...o, suffix: "423423" }).length, 3);
  assert.ok(S.rank(E, { ...o, middle: "25" }).every(r => r.n.slice(3, 5) === "25"));
  assert.ok(S.rank(E, { ...o, digits: "234" }).every(r => [...r.n.slice(3)].every(d => "234".includes(d))));
  assert.equal(S.rank(E, o, [{ n: "01344423423" }])[0].n, "01344423423");
  assert.throws(() => S.rank(E, { ...o, patterns: [] }), /1–30/);
  assert.throws(() => S.rank(E, { ...o, middle: "1" }), /Invalid/);
  const r = S.rank(E, { prefixes: ["013"], patterns: ["AA ABC ABC"], brand: "NABIAD" });
  assert.ok(r.length > 0, "missing optional fields default to empty");
});

test("operator query shapes", () => {
  assert.equal(S.query("01408423423", "bl").value, "423423");
  assert.equal(S.query("01890423423", "robi").value, "90423423");
  assert.equal(S.query("01890423423", "bl"), null);
  assert.equal(S.shopFor("01712345678"), "gp");
  assert.equal(S.shopFor("01112345678"), null);
});

test("history backup validation merges and strips query strings", () => {
  const r = { n: "01344423423", shop: "gp", url: "https://grameenphone.com/shop/devices/sim/buynow/382?x=y", firstSeen: 10, lastSeen: 20 };
  const rows = S.backup({ schema: "gpn-history-v1", records: [r, { ...r, firstSeen: 5, lastSeen: 25 }] });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].firstSeen, 5);
  assert.equal(rows[0].lastSeen, 25);
  assert.ok(!rows[0].url.includes("?"));
  assert.throws(() => S.backup({ schema: "gpn-history-v1", records: [{ ...r, url: "https://evil.example" }] }), /URL/);
  assert.throws(() => S.backup({ schema: "other", records: [] }), /Invalid backup/);
  assert.equal(S.backup({ schema: "gpn-history-v1", records: [{ ...r, shop: "tt", n: "01544423423", url: "https://sim.teletalk.com.bd:8443/order-now/x" }] })[0].url, "https://sim.teletalk.com.bd:8443/order-now/x");
});

test("shortlist file validation", () => {
  const items = S.shortlist({ schema: "gpn-shortlist-v1", items: [{ n: "01344423423", price: "1500", note: "x".repeat(300), starred: true, url: "https://a.example/p?q=1" }, { n: "01344423423" }] });
  assert.equal(items.length, 1);
  assert.equal(items[0].note.length, 200);
  assert.equal(items[0].url, "https://a.example/p");
  assert.throws(() => S.shortlist({ schema: "gpn-shortlist-v1", items: [{ n: "123" }] }), /number/);
  assert.throws(() => S.shortlist({ schema: "gpn-shortlist-v1", items: [{ n: "01344423423", price: "abc" }] }), /price/);
});

test("insights aggregate tiers, tags, shops and daily activity", () => {
  const now = Date.UTC(2026, 10, 30, 12);
  const rows = ["01344423423", "01712345678"].map((n, i) => ({ ...E.analyze(n), shop: "gp", lastSeen: now - i * 86400000 }));
  const ins = S.insights(rows, now);
  assert.equal(ins.byShop.gp, 2);
  assert.equal(ins.daily.length, 14);
  assert.equal(ins.daily[13], 1);
  assert.equal(ins.daily[12], 1);
  assert.ok(ins.topTags.length > 0);
});

test("brand quick targets", () => {
  assert.deepEqual(T.targets(E, "NABIAD").slice(0, 3), ["622423", "622622", "423423"]);
  assert.ok(T.query("000423"));
  assert.ok(!T.query("12"));
  assert.ok(!T.query("abc"));
});
