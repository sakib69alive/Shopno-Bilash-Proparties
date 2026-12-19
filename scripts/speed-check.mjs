#!/usr/bin/env node
/**
 * Speed check, the way a real phone sees the site.
 *
 *   npm run speed-check                                   (live test site)
 *   npm run speed-check -- https://www.yourdomain.com     (any address)
 *   npm run speed-check -- http://localhost:3000 --runs 3
 *
 * Runs Google Lighthouse in its mobile mode on the main public pages. That
 * mode pretends to be a mid-range Android phone on a slow 4G connection
 * (CPU slowed 4×, ~1.6 Mbps), which is exactly what a fast developer
 * computer hides. Each page is compared with the budgets below; anything
 * over budget is printed in red and the command fails, so a slow change
 * is caught before it reaches visitors.
 *
 * Test the LIVE address (or a production build), not `npm run dev`:
 * dev mode is deliberately unoptimised and always looks slow.
 * Full HTML reports are saved in ./speed-reports/.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PAGES = ["/", "/about", "/projects", "/properties", "/services", "/landowners", "/contact"];

// Budgets for Lighthouse's simulated slow phone. Real visitors on 4G/Wi-Fi do better than this.
const BUDGET = {
  score: 75, // Lighthouse performance score, 0–100
  lcp: 4000, // ms until the main photo/heading is visible
  tbt: 300, // ms the phone's CPU is too busy to react to a tap
  cls: 0.1, // how much the layout jumps
};

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) ?? "https://shopnobilashproparties.netlify.app").replace(/\/+$/, "");
const runsIndex = args.indexOf("--runs");
const runs = Math.max(1, Math.min(5, Number(runsIndex >= 0 ? args[runsIndex + 1] : 1) || 1));
const outDir = path.resolve("speed-reports", new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19));
mkdirSync(outDir, { recursive: true });

if (/localhost|127\.0\.0\.1/.test(base)) {
  console.log("\nNote: on localhost, make sure this is a production build (next build && next start), not `npm run dev`.\n");
}

const red = (s) => `\x1b[31m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

function lighthouse(url, file) {
  // First run downloads Lighthouse (one time). Needs Google Chrome installed.
  const win = process.platform === "win32";
  // On Windows npx is a .cmd file, which Node only runs through a shell — so quote anything with spaces (this folder's name has some).
  const quote = (s) => (win && /[\s&]/.test(s) ? `"${s}"` : s);
  execFileSync(
    win ? "npx.cmd" : "npx",
    ["--yes", "lighthouse@12", url, "--only-categories=performance", "--output=json", "--output=html", `--output-path=${file}`, "--chrome-flags=--headless=new", "--quiet"].map(quote),
    { stdio: ["ignore", "ignore", "inherit"], shell: win },
  );
  const json = JSON.parse(readFileSync(`${file}.report.json`, "utf8"));
  const a = json.audits;
  return {
    score: Math.round(json.categories.performance.score * 100),
    lcp: a["largest-contentful-paint"].numericValue,
    tbt: a["total-blocking-time"].numericValue,
    cls: a["cumulative-layout-shift"].numericValue,
    kb: Math.round(a["total-byte-weight"].numericValue / 1024),
  };
}

console.log(`Checking ${base} as a mid-range phone on slow 4G (${runs} run${runs > 1 ? "s" : ""} per page)…\n`);
const results = [];
for (const page of PAGES) {
  const samples = [];
  for (let i = 0; i < runs; i += 1) {
    const name = `${page === "/" ? "home" : page.slice(1).replace(/\//g, "-")}-${i + 1}`;
    try {
      samples.push(lighthouse(base + page, path.join(outDir, name)));
    } catch (error) {
      console.error(red(`  ${page}: Lighthouse failed (${error.message.split("\n")[0]})`));
    }
  }
  if (!samples.length) continue;
  const r = {
    page,
    score: median(samples.map((s) => s.score)),
    lcp: median(samples.map((s) => s.lcp)),
    tbt: median(samples.map((s) => s.tbt)),
    cls: median(samples.map((s) => s.cls)),
    kb: median(samples.map((s) => s.kb)),
  };
  r.fails = [
    r.score < BUDGET.score && `score ${r.score} < ${BUDGET.score}`,
    r.lcp > BUDGET.lcp && `main content ${(r.lcp / 1000).toFixed(1)}s > ${BUDGET.lcp / 1000}s`,
    r.tbt > BUDGET.tbt && `busy CPU ${Math.round(r.tbt)}ms > ${BUDGET.tbt}ms`,
    r.cls > BUDGET.cls && `layout jump ${r.cls.toFixed(2)} > ${BUDGET.cls}`,
  ].filter(Boolean);
  results.push(r);
  const line = `${page.padEnd(13)} score ${String(r.score).padStart(3)} · main content ${(r.lcp / 1000).toFixed(1)}s · busy CPU ${Math.round(r.tbt)}ms · jump ${r.cls.toFixed(2)} · ${r.kb} KB`;
  console.log(r.fails.length ? red(`✗ ${line}\n    over budget: ${r.fails.join(", ")}`) : green(`✓ ${line}`));
}

writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ base, runs, budget: BUDGET, results }, null, 2));
const failed = results.filter((r) => r.fails.length);
console.log(`\nReports: ${outDir}`);
if (!results.length) {
  console.log(red("No page could be measured. Is the address right, and is Google Chrome installed?"));
  process.exit(2);
}
console.log(failed.length ? red(`${failed.length} of ${results.length} pages are over budget.`) : green(`All ${results.length} pages are within budget.`));
process.exit(failed.length ? 1 : 0);
