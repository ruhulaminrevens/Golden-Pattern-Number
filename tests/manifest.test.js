const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const { E } = require("./helpers");

test("versions agree across manifest, package.json and engine", () => {
  assert.equal(manifest.version, pkg.version);
  assert.equal(E.VERSION, manifest.version);
  assert.ok(fs.existsSync(path.join(root, "docs", "releases", "v" + manifest.version + ".md")), "release notes exist");
});

test("every file referenced by the manifest exists", () => {
  const files = [
    manifest.background.service_worker, manifest.action.default_popup,
    ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon),
    ...manifest.content_scripts.flatMap(c => c.js)
  ];
  for (const f of files) assert.ok(fs.existsSync(path.join(root, f)), f);
});

test("pages reference only existing local scripts and styles", () => {
  for (const page of ["src/popup/popup.html", "src/dashboard/dashboard.html"]) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    for (const [, ref] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) {
      assert.ok(fs.existsSync(path.join(root, path.dirname(page), ref)), page + " → " + ref);
    }
    assert.ok(!/<script>[^<]/.test(html), page + " has no inline script (CSP)");
  }
});

test("service worker importScripts paths resolve", () => {
  for (const w of [manifest.background.service_worker, "src/dashboard/studio-worker.js"]) {
    const src = fs.readFileSync(path.join(root, w), "utf8");
    const m = /importScripts\(([^)]*)\)/.exec(src);
    for (const [, ref] of m[1].matchAll(/"([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, path.dirname(w), ref)), w + " → " + ref);
  }
});

test("permissions stay narrow", () => {
  assert.deepEqual([...manifest.permissions].sort(), ["activeTab", "contextMenus", "scripting", "storage"]);
  assert.equal(manifest.host_permissions, undefined);
  for (const m of manifest.content_scripts[0].matches) assert.ok(m.startsWith("https://") && !m.includes("*://*"), m);
});
