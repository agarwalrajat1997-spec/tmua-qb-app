import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const popup = readFileSync(
  join(root, "app", "_components", "ErasableNotepadPopup.tsx"),
  "utf8",
);
const layout = readFileSync(join(root, "app", "layout.tsx"), "utf8");
const counter = readFileSync(join(root, "lib", "notepad-dismissals.ts"), "utf8");
assert.match(counter, /Domain=thrivingscholars\.com/);
assert.match(popup, /remember\(count\(\) \+ 1\)/);
assert.match(popup, /total < 2/);
assert.match(popup, /<del>£28\.99<\/del><strong>£19\.99/);
assert.match(popup, /<dialog/);
assert.match(popup, /onCancel=/);
assert.match(popup, /data-testid="erasable-notepad-popup"/);
assert.match(layout, /<ErasableNotepadPopup\s*\/>/);
assert.doesNotMatch(popup, /ts-esat-attempt-saved|waitingForAnswer/);
assert.match(popup, /const ANNOUNCEMENT_ROUTES = new Set\(\["\/classes", "\/tmua-classes", "\/group-sessions"\]\)/);
for (const file of ["dashboard/DashboardClient", "esat/ESATDashboardClient"]) {
  const source = readFileSync(join(root, "app", file + ".tsx"), "utf8");
  assert.match(source, /<ErasableNotepadPopup forcePortal/);
  assert.doesNotMatch(source, /NotepadBanner|ERASABLE_NOTEPAD_AMAZON_URL|Erasable practice notepad/i);
  assert.doesNotMatch(source, /RecommendedTest|nextRecommended|Browse all \{/);
  assert.ok(source.indexOf('PredictionStrip />') < source.indexOf('<h1 className={styles.h1}>Practice Tests'));
  assert.match(source, /data-tour-test=""/);
}

console.log("Erasable notepad popup verification passed.");
