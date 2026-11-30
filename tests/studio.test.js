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
  assert.throws(() => S.rank(E, { ...o, patterns: [] }), /1–100/);
  assert.throws(() => S.rank(E, { ...o, prefixes: E.ACTIVE_PREFIXES, patterns: ["XX ABC ABC"] }), /limit 500,000/);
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

test("archive CSV import: v1.3.0 export format", () => {
  const csv = "﻿\"Number\",\"Shop\",\"Score\",\"Patterns\",\"First seen\",\"Last seen\",\"Source\"\r\n" +
    "\"'01325446644\",\"Grameenphone\",\"55\",\"\",\"2026-11-30T08:04:35.841Z\",\"2026-11-30T08:39:30.966Z\",\"https://www.grameenphone.com/shop/devices/sim/buynow/382\"\r\n" +
    "\"'01890325523\",\"Robi\",\"25\",\"AA ABC ABC | BB ABC ABC\",\"2026-11-30T08:46:14.117Z\",\"2026-11-30T08:46:14.117Z\",\"https://www.robi.com.bd/en/sim-services\"\r\n" +
    "\"'01325446644\",\"Grameenphone\",\"55\",\"\",\"2026-11-29T08:00:00.000Z\",\"2026-11-30T09:00:00.000Z\",\"https://www.grameenphone.com/shop/devices/sim/buynow/382?ref=x\"\r\n";
  const r = S.historyCsv(csv);
  assert.equal(r.total, 3);
  assert.equal(r.skipped, 0);
  assert.equal(r.records.length, 2, "duplicate shop+number merged");
  const gp = r.records.find(x => x.shop === "gp");
  assert.equal(gp.id, "gp:01325446644");
  assert.equal(gp.firstSeen, Date.parse("2026-11-29T08:00:00.000Z"));
  assert.equal(gp.lastSeen, Date.parse("2026-11-30T09:00:00.000Z"));
  assert.ok(!gp.url.includes("?"));
  assert.equal(r.records.find(x => x.shop === "robi").n, "01890325523");
});

test("archive CSV import: v2 export columns, skipping invalid rows", () => {
  const csv = "Number,Shop,Tier,Score,Templates,Signals,First seen,Last seen,Source\n" +
    "'01644423423,Cirkle / Airtel,Legend,110,AA ABC ABC,\"Exact template | Repeated triple\",2026-11-01T00:00:00Z,2026-11-02T00:00:00Z,https://cirkle.digital/bn/sim-services\n" +
    "'01744423423,Grameenphone,Gold,40,,,not-a-date,also-bad,https://www.grameenphone.com/shop/devices/sim/buynow/1\n" +
    "'01744423423,Banglalink,Gold,40,,,2026-11-01T00:00:00Z,2026-11-02T00:00:00Z,https://d2c.banglalink.net/order-new-sim\n" +
    "'01544423423,Teletalk,Gold,40,,,2026-11-01T00:00:00Z,2026-11-02T00:00:00Z,https://evil.example/x\n";
  const r = S.historyCsv(csv);
  assert.equal(r.records.length, 1);
  assert.equal(r.records[0].shop, "cirkle");
  assert.equal(r.skipped, 3, "bad dates, prefix not of that shop, foreign URL");
  assert.throws(() => S.historyCsv("a,b\n1,2"), /Number, Shop and Last seen/);
  assert.throws(() => S.historyCsv(""), /empty/);
  assert.deepEqual(S.parseCsv('"a,""b""",c\r\n\r\nd'), [['a,"b"', "c"], ["d"]]);
});
