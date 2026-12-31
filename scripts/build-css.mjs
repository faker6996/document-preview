#!/usr/bin/env node
// Builds dist/styles.css: the utilities used by src/components, scoped to `.udp-root`.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const OUTPUT = "dist/styles.css";
execFileSync(process.execPath, ["node_modules/@tailwindcss/cli/dist/index.mjs", "-i", "src/styles.css", "-o", OUTPUT, "--minify"], {
  stdio: ["ignore", "ignore", "inherit"],
});

// Tailwind declares its theme variables on :root; keep them inside the library's own scope.
const css = fs.readFileSync(OUTPUT, "utf8").replaceAll(":root,:host", ":where(.udp-root)");
if (/:root|:host/.test(css)) throw new Error(`${OUTPUT} still contains page-level selectors.`);
fs.writeFileSync(OUTPUT, css);
console.log(`${OUTPUT} ${(css.length / 1024).toFixed(1)} KB`);
