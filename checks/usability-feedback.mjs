import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("components/native/StatementTool.tsx", "utf8");
const contract = fs.readFileSync("lib/event-contract.mjs", "utf8");
const frozenCss = fs.readFileSync("app/frozen.css", "utf8");
const globalsCss = fs.readFileSync("app/globals.css", "utf8");

for (const reason of ["wrong_columns", "missing_rows", "wrong_signs_or_dates", "wont_open_or_formula", "unspecified"]) {
  assert.match(contract, new RegExp(`\\"${reason}\\"`));
}
assert.match(contract, /usability_confirmed: \["usable", "format", "input_source", "reason"\]/);
assert.match(source, /Opens &amp; calculates/);
assert.match(source, /Couldn't use it/);
assert.match(source, /Skip reason/);
assert.match(source, /setUsability\(\{ format: kind, stage: "prompt" \}\)/);
assert.match(source, /usabilitySubmitted\.current\.has\(feedbackKey\(kind\)\)/);
assert.match(source, /base\.input_source !== "sample"\s*&&\s*!usabilitySubmitted\.current\.has\(feedbackKey\(kind\)\)/);
assert.doesNotMatch(source, /track\("usability_confirmed", \{\s*usable: a === "Yes"/);
assert.match(source, /"usability-bar usability-bar--ok"/);
assert.match(source, /"usability-bar usability-bar--recorded"/);
assert.match(source, /Thanks for letting us know\. Your rows stay editable above to adjust and re-export\./);
assert.match(source, /href="\/contact\/"/);
assert.match(source, /Report a layout issue/);
assert.match(frozenCss, /\.usability-bar\s*\{/);
assert.match(frozenCss, /\.usability-bar--ok\s*\{/);
assert.match(frozenCss, /\.usability-bar--recorded\s*\{/);
assert.match(frozenCss, /\.usability-btn--yes:hover\s*\{[^}]*var\(--color-ok-bg\)[^}]*\}/);
assert.match(frozenCss, /\.usability-btn--yes:hover\s*\{[^}]*var\(--color-ok-border\)[^}]*\}/);
assert.match(frozenCss, /\.usability-btn--yes:hover\s*\{[^}]*var\(--color-ok-text\)[^}]*\}/);
assert.doesNotMatch(globalsCss, /\.usability-bar/);
console.log("usability feedback contract and one-per-task-format guards passed");
