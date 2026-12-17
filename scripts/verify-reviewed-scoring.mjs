// Run after scripts/build-reviewed-mocks.mjs from the project root.
// Exercise real route handlers and evidence builders offline. Only the database,
// current user and HTTP response wrapper are replaced.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const { parse } = await import(pathToFileURL(path.resolve("scripts/mock-markup.mjs")));
const copy = data => JSON.parse(JSON.stringify(data));
const cache = new Map();
const user = { id: "mock-verifier", email: "scoring@example.invalid" };
const rows = [];
const db = {
  auth: { getUser: async () => ({ data: { user }, error: null }) },
  from(table) {
    const tables = {
      practice_test_attempts: rows, tmua_test_catalog: [], tmua_test_attempt_evaluations: [],
      student_access: [{ email: user.email, product: "practice-tests", approved: true, expires_at: null }],
    };
    const tableRows = tables[table];
    assert.ok(tableRows, table);
    let selected = tableRows.slice(), fields, one = false;
    const q = {
      select(columns) { fields = columns.split(",").map(s => s.trim()); return q; },
      eq(k, v) { selected = selected.filter(row => row[k] === v); return q; },
      ilike(k, v) { return q.eq(k, v); },
      in(k, values) { selected = selected.filter(row => values.includes(row[k])); return q; },
      order(_k, { ascending }) { if (!ascending) selected.reverse(); return q; },
      limit(n) { selected = selected.slice(0, n); return q; },
      or() { return q; }, retry() { return q; },
      insert(value) {
        assert.equal(table, "practice_test_attempts");
        selected = [{ id: "qa-" + rows.length, ...copy(value) }];
        rows.push(...selected); return q;
      },
      maybeSingle() { one = true; return q; }, single() { return q.maybeSingle(); },
      then(resolve) {
        const result = selected.map(row => Object.fromEntries(fields.map(field => [field, row[field]])));
        resolve({ data: one ? result[0] ?? null : result, count: result.length, error: null });
      },
    };
    return q;
  },
};
function load(file) {
  const filename = path.resolve(file);
  if (cache.has(filename)) return cache.get(filename);
  const exports = {};
  cache.set(filename, exports);
  const js = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText;
  function localRequire(name) {
    if (name === "next/server") return { NextResponse: { json: (body, opts) => ({ body: copy(body), status: opts?.status ?? 200 }) } };
    if (name === "@/lib/supabase/server") return { createSupabaseServerClient: async () => db };
    const target = name.startsWith("@/") ? path.resolve(name.slice(2)) :
      name.startsWith(".") ? path.resolve(path.dirname(filename), name) : null;
    return target ? load(target.endsWith(".ts") ? target : target + ".ts") : require(name);
  }
  vm.runInNewContext(js, { exports, require: localRequire, URL, console }, { filename });
  return exports;
}
const server = name => load("lib/server/" + name + ".ts");
const route = name => load("app/api/" + name + "/route.ts");
const { POST: submit } = route("practice-tests/submit");
const { GET: get } = route("practice-tests/attempts");
const { POST: estimate } = route("esat/score-estimate");
const { practiceSpec, readTrustedPracticeResult } = server("practice-standard-time");
const { evaluateTmuaPredictive2026Attempt, scoreTmuaPredictive2026 } = server("tmua-predictive-2026");
const { applyStandardTimeTmuaEvaluations } = server("practice-predictor-overlay");
const { buildEsatTestEvidence } = server("esat-predictor-evidence");
const { buildEsatModuleTestEvidence } = server("esat-module-predictor");
const { REVIEWED_MOCK_KEYS: keys } = server("reviewed-mock-keys");
const send = (handler, payload) => handler({ json: async () => copy(payload) });
const attemptsUrl = "https://qa.invalid/api/practice-tests/attempts";
const edits = ["october-2026-r3", "january-2027-r2"];
assert.equal(Object.keys(keys).length, 14);
for (const tag of edits) {
  const ids = Object.keys(keys).filter(id => keys[id].edition === tag);
  assert.equal(ids.filter(id => id.startsWith("tmua-")).length, 1);
  assert.equal(ids.filter(id => id.startsWith("esat-")).length, 6);
}
let cases = 0;
for (const [id, { edition }] of Object.entries(keys)) {
  rows.length = 0;
  const previousEdition = edition === edits[0] ? "october-2026-r2" : "january-2027";
  const wrongEdition = edits.find(tag => tag !== edition);
  const previous = practiceSpec(id).canonical;
  assert.equal(previous, practiceSpec(id, previousEdition).canonical);
  assert.equal(practiceSpec(id, wrongEdition), null);
  const { canonical, exam, seconds, sections } = practiceSpec(id, edition);
  const tmua = exam === "tmua";
  const page = parse(readFileSync(canonical.sourceFile, "utf8"), tmua ? "tmua-data" : "test-data");
  assert.equal(page.id, id);
  assert.equal(page.edition, edition);
  const units = tmua ? page.papers : page.modules;
  const questions = units.flatMap(unit => unit.questions);
  const answers = questions.map(q => q.correctAnswer);
  const n = answers.length;
  assert.equal(n, tmua ? 40 : 81);
  assert.deepEqual(copy(canonical.answers), answers);
  assert.deepEqual(copy(canonical.optionCounts), questions.map(q => q.options.length));
  assert.deepEqual(copy(sections), units.map(unit => unit.questions.length));
  assert.ok(units.every(unit => unit.durationSeconds === seconds));
  assert.equal(canonical.canonicalSha256, createHash("sha256").update(JSON.stringify(answers)).digest("hex"));
  assert.notEqual(previous.canonicalSha256, canonical.canonicalSha256);
  // Untagged and previously tagged attempts still use the old key.
  for (const mock_edition of [undefined, previousEdition]) {
    const response = await send(submit, { test_id: id, mock_edition, answers: previous.answers,
      correct_answers: answers, time_spent: Array(n).fill(200), score: 0 });
    assert.equal(response.status, 200);
    const row = rows.at(-1);
    assert.equal(row.score, n);
    assert.equal(row.predictor_metadata.canonical_key_sha256, previous.canonicalSha256);
    if (tmua) assert.equal(evaluateTmuaPredictive2026Attempt(row).authoritative_tmua_score9, 9);
    else assert.equal(buildEsatTestEvidence([row])[0].predictedCombinedPracticeScore, 9);
  }
  const input = { test_id: id, mock_edition: edition, answers };
  const limited = questions.findIndex(q => q.options.length < 8);
  assert.ok(limited >= 0);
  for (const override of [
    ...[wrongEdition, "", "november", {}, [edition], null, 99].map(mock_edition => ({ mock_edition })),
    { test_id: "unknown" }, { test_id: tmua ? "full-official-2016" : "esat-mock-01" },
    { answers: answers.slice(1) }, { answers: answers.with(limited, "H") }, { answers: answers.with(0, ["A"]) },
  ]) {
    const rejected = await send(submit, { ...input, ...override });
    assert.equal(rejected.status, 400, JSON.stringify(override));
    assert.equal(rows.length, 2);
  }
  if (!tmua) assert.equal((await send(estimate, { ...input, mock_edition: wrongEdition })).status, 400);
  for (const time_multiplier of [1, 1.25, 1.5]) for (const order of ["sequential", "randomised"]) {
    const question_order = sections.flatMap((size, i) => Array.from({ length: size },
      (_, j) => size * i + (order === "sequential" ? j : size - 1 - j)));
    const practice_settings = { version: 1, order, time_multiplier, question_order, section_sizes: sections, base_seconds_per_section: seconds };
    // Remap displayed responses and elapsed times back to canonical indexes.
    // Leave a blank and a non-blank incorrect response on each paper/module.
    const selected = [], time_spent = [], flags = [];
    question_order.forEach((original, position) => {
      const local = position % sections[0];
      selected[original] = local === 1 ? null : local === 3 ? (answers[original] === "A" ? "B" : "A") : answers[original];
      time_spent[original] = Math.round(time_multiplier * seconds / sections[0]) - local;
      flags[original] = local === 1;
    });
    const payload = { ...input, practice_settings, answers: selected, time_spent, flags, score: 0,
      correct_answers: previous.answers, tmua_score9: 1, raw_scores: [0, 0, 0], predictor_metadata: { mock_edition: previousEdition } };
    const response = await send(submit, payload);
    assert.equal(response.status, 200, JSON.stringify(response.body.error));
    const row = rows.at(-1);
    const raw = n - 2 * sections.length;
    const deduction = time_multiplier === 1 ? 0 : time_multiplier === 1.25 ? (tmua ? 3 : 6) : (tmua ? 5 : 9);
    assert.equal(row.score, raw);
    assert.deepEqual(row.correct_answers, answers);
    assert.deepEqual(row.answers, selected);
    assert.deepEqual(row.time_spent, time_spent);
    assert.deepEqual(row.flags, flags);
    const metadata = row.predictor_metadata;
    assert.equal(metadata.mock_edition, edition);
    assert.equal(metadata.canonical_key_sha256, canonical.canonicalSha256);
    assert.equal(metadata.canonical_key_version, canonical.keyVersion);
    assert.equal(metadata.client_correct_answers_match_canonical, false);
    assert.deepEqual(metadata.practice_settings, copy(practice_settings));
    const standard = response.body.standard_time_estimate;
    assert.equal(standard.actual_raw, raw);
    assert.equal(standard.adjusted_raw, raw - deduction);
    assert.equal(standard.canonical_key_sha256, canonical.canonicalSha256);
    const wrong = { ...row, predictor_metadata: { ...metadata, mock_edition: previousEdition } };
    assert.equal(readTrustedPracticeResult(id, wrong.predictor_metadata, selected, raw).standard_time_estimate, null);
    if (tmua) {
      const evaluation = evaluateTmuaPredictive2026Attempt(row);
      assert.equal(evaluation.paper_1_raw_score, 18);
      assert.equal(evaluation.paper_2_raw_score, 18);
      assert.equal(row.tmua_score9, scoreTmuaPredictive2026(raw));
      assert.equal(evaluateTmuaPredictive2026Attempt(wrong), null);
      const [adjusted] = applyStandardTimeTmuaEvaluations([evaluation], [row], [], [{ test_id: id }]);
      assert.equal(adjusted.paper_1_raw_score + adjusted.paper_2_raw_score, standard.adjusted_raw);
      assert.equal(adjusted.authoritative_tmua_score9, scoreTmuaPredictive2026(standard.adjusted_raw));
    } else {
      const result = await send(estimate, payload);
      assert.equal(result.status, 200);
      assert.deepEqual(result.body.standard_time_estimate, standard);
      assert.deepEqual(result.body.estimate.modules.map(m => m.raw), [25, 25, 25]);
      assert.equal(buildEsatTestEvidence([wrong]).length, 0);
      assert.equal(buildEsatTestEvidence([row])[0].predictedCombinedPracticeScore, standard.estimated_score);
      const modules = buildEsatModuleTestEvidence([row], Infinity);
      standard.units.forEach(unit => assert.equal(modules[unit.label][0].predictedCombinedPracticeScore, unit.estimated_score));
    }
    const history = (await get({ url: attemptsUrl + "?test_id=" + id })).body.attempts;
    const latest = (await get({ url: attemptsUrl })).body.latest[0];
    assert.equal(history[0].mock_edition, previousEdition === "january-2027" ? previousEdition : undefined);
    assert.equal(history[1].mock_edition, previousEdition);
    assert.equal(history[0].score, n);
    assert.deepEqual(history[0].correct_answers, copy(previous.answers));
    assert.deepEqual(history.at(-1).correct_answers, answers);
    for (const saved of [history.at(-1), latest]) {
      assert.equal(saved.mock_edition, edition);
      assert.equal("predictor_metadata" in saved, false);
      assert.deepEqual(saved.standard_time_estimate, standard);
    }
    cases++;
  }
}
console.log("Reviewed scoring verified for " + cases + " order/time combinations, 28 legacy attempts and all 14 forms.");
