/* Golden Pattern Number — dashboard Web Worker: heavy analysis off the UI thread. */
importScripts("../core/engine.js", "../core/studio-core.js");
"use strict";
self.onmessage = ({ data }) => {
  const { id, type } = data;
  try {
    const t0 = performance.now();
    let result;
    if (type === "rank") result = GPNStudio.rank(GPN, data.options, data.archive || []);
    else if (type === "analyze") {
      const ps = GPN.safeTemplates(data.ps);
      result = data.rows.map(r => ({ ...r, ...GPN.analyze(r.n, ps, data.brand) }));
    } else throw new Error("Unknown task " + type);
    self.postMessage({ id, ok: true, result, ms: Math.round(performance.now() - t0) });
  } catch (e) {
    self.postMessage({ id, ok: false, error: e.message || String(e) });
  }
};
