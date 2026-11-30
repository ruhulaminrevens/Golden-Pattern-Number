/* Golden Pattern Number — brand quick targets for operator search fields. */
"use strict";
(() => {
  /** Suggested suffix targets derived from a brand phoneword. Suggestions only, never stock. */
  function targets(E, brand) {
    const code = E.phoneword(brand), out = [];
    if (code.length === 6) out.push(code, code.slice(0, 3).repeat(2), code.slice(3).repeat(2));
    if (code === "622423") out.push("622422", "622424", "622000", "000423", "2423");
    out.push("567567", "456654", "556655", "556556", "566566");
    return [...new Set(out)];
  }
  /** Operator search fields accept 3–8 digits. */
  function query(v) { return /^[0-9]{3,8}$/.test(String(v)); }
  globalThis.GPNTarget = { targets, query };
})();
