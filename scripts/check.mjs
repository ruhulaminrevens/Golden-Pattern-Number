// Static checks: JS syntax, JSON validity and extension safety rules. No dependencies.
import { fileURLToPath } from "node:url";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("..", import.meta.url));
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const errors = [];
const files = [...walk(join(root, "src")), ...walk(join(root, "tests")), ...walk(join(root, "scripts"))];

for (const f of files.filter(f => /\.(m?js)$/.test(f))) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { errors.push(relative(root, f) + ": " + String(e.stderr).split("\n").slice(0, 4).join(" ")); }
}
for (const f of ["manifest.json", "package.json"]) {
  try { JSON.parse(readFileSync(join(root, f), "utf8")); } catch (e) { errors.push(f + ": " + e.message); }
}
// Extension code must not load remote code, eval, or call network APIs.
for (const f of walk(join(root, "src")).filter(f => f.endsWith(".js"))) {
  const src = readFileSync(f, "utf8");
  for (const [re, why] of [[/\beval\s*\(/, "eval"], [/new Function\s*\(/, "Function constructor"], [/\bfetch\s*\(/, "network fetch"], [/XMLHttpRequest/, "XHR"], [/\.innerHTML\s*=/, "innerHTML assignment"], [/<script[^>]+src=["']https?:/, "remote script"]]) {
    if (re.test(src)) errors.push(relative(root, f) + ": forbidden " + why);
  }
}
for (const f of walk(join(root, "src")).filter(f => f.endsWith(".html"))) {
  if (/https?:\/\/[^"']+\.(js|css)/.test(readFileSync(f, "utf8"))) errors.push(relative(root, f) + ": remote asset");
}
if (errors.length) { console.error("✗ check failed\n" + errors.join("\n")); process.exit(1); }
console.log("✓ check passed — " + files.length + " files");
