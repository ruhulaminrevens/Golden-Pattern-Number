// Loads the browser-style scripts (they register on globalThis) into Node.
const path = require("node:path");
const root = path.join(__dirname, "..", "src", "core");
for (const f of ["engine.js", "live-core.js", "target-core.js", "studio-core.js", "shop-adapters.js"]) require(path.join(root, f));
module.exports = { E: globalThis.GPN, C: globalThis.GPNLiveCore, T: globalThis.GPNTarget, S: globalThis.GPNStudio, A: globalThis.GPNShops };
