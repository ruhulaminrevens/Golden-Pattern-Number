const test = require("node:test");
const assert = require("node:assert/strict");
const { A, C, S } = require("./helpers");

test("route identification", () => {
  assert.equal(A.identify("grameenphone.com", "/shop/devices/sim/buynow/382"), "gp");
  assert.equal(A.identify("www.grameenphone.com", "/bn/shop/devices/sim/buyNow/382"), "gp");
  assert.equal(A.identify("grameenphone.com", "/shop/devices/sim"), null);
  assert.equal(A.identify("d2c.banglalink.net", "/order-new-sim"), "bl");
  assert.equal(A.identify("robi.com.bd", "/en/sim-services"), "robi");
  assert.equal(A.identify("cirkle.digital", "/bn/sim-services"), "cirkle");
  assert.equal(A.identify("bd.airtel.com", "/en/sim-services"), "cirkle");
  assert.equal(A.identify("sim.teletalk.com.bd", "/order-now/prepaid/1"), "tt");
  assert.equal(A.identify("evil.example", "/order-new-sim"), null);
});

test("refresh labels are allow-listed", () => {
  assert.ok(A.allowedText("Load More Number", "bl"));
  assert.ok(A.allowedText("  Get   new numbers ", "gp"));
  assert.ok(!A.allowedText("Continue", "tt"));
  assert.ok(!A.allowedText("Buy Now", "gp"));
});

test("adapters, portals and studio agree on prefixes", () => {
  for (const [k, d] of Object.entries(A.definitions)) {
    assert.deepEqual(d.prefixes, S.prefixes[k], k);
    assert.ok(A.portals[k].startsWith("https://"), k);
    const u = new URL(A.portals[k]);
    assert.equal(A.identify(u.hostname, u.pathname), k, "portal routes to its own adapter: " + k);
  }
});

test("live core signature, merge and rank", () => {
  assert.equal(C.signature([{ n: "2" }, { n: "1" }, { n: "2" }]), "1|2");
  const h = new Map();
  C.merge(h, [{ n: "a", score: 1 }, { n: "b", score: 2 }], 1, 2);
  C.merge(h, [{ n: "a", score: 3 }], 2, 2);
  assert.equal(h.get("a").firstSeen, 1);
  assert.equal(h.get("a").lastSeen, 2);
  C.merge(h, [{ n: "c", score: 1 }], 3, 2);
  assert.equal(h.has("b"), false);
  assert.equal(C.rank([...h.values()], () => false)[0].n, "a");
});
