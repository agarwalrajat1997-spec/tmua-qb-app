import vm from "node:vm";
import ts from "typescript";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const prediction = fs.readFileSync(
  path.join(root, "app", "dashboard", "TmuaPredictionStrip.tsx"),
  "utf8",
);

const dashboard = fs.readFileSync(
  path.join(root, "app", "dashboard", "DashboardClient.tsx"),
  "utf8",
);
const bank = fs.readFileSync(
  path.join(root, "app", "tmua-question-bank", "QuestionBank.tsx"),
  "utf8",
);

function check(value, message) {
  if (!value) {
    throw new Error(`TMUA dashboard display verification: ${message}`);
  }
}

// Verify that both dashboards show one prediction using the December 15 calculation.
for (const [exam, source] of [
  ["TMUA", prediction],
  ["ESAT", fs.readFileSync("app/esat/EsatPredictionStrip.tsx", "utf8")],
]) {
  const compiled = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const css = new Proxy({}, { get: (_, key) => String(key) });
  function render(preparationRank) {
    const overview = { ok: true, preparationRank, predictor: { status: "insufficient_evidence", score: null } };
    const states = exam === "TMUA" ? [overview, true] : [overview, null, true];
    const exports = {};
    vm.runInNewContext(compiled, { exports, require(id) {
      if (id === "react") return { ...React, useEffect() {}, useState: () => [states.shift(), () => {}] };
      if (id === "react/jsx-runtime") return jsxRuntime;
      if (id.endsWith(".css")) return { default: css };
      if (id === "@/app/_components/ExamCountdown") return { default: () => null };
      if (id === "@/utils/supabase/browser" || id === "@/lib/esat-predictions") return {};
      throw new Error("Unexpected strip dependency: " + id);
    } });
    return renderToStaticMarkup(React.createElement(exports.default));
  }
  for (const [rank, cohortSize] of [[10, 100], [1, 1], [37, 37], [2, 81]]) {
    const markup = render({ rank, cohortSize });
    check(markup.includes(`You rank <strong>#${rank * 2} among an estimated ${cohortSize * 3} active users.</strong>`), `${exam} must show the predicted rank and active user count`);
    check(markup.includes("We predict your rank") && !/scaled|scaling|actual rank|display uses/i.test(markup), `${exam} must explain the prediction without a second rank or calculation details`);
  }
  for (const rank of [undefined, null, 0, -1, 11, 2.5]) {
    check(!render({ rank, cohortSize: 10 }).includes("You rank"), `${exam} must hide invalid or missing ranks`);
  }
  check(!render({ rank: 1, cohortSize: 0 }).includes("You rank"), `${exam} must hide empty cohorts`);
}

check(
  prediction.includes('You rank{" "}'),
  'visible wording must begin "You rank"',
);

check(
  !prediction.includes('Your rank{" "}'),
  'old visible "Your rank" wording must stay removed',
);

const tooltipSentence =
  "Your rank among the active students on the portal. Rank combines your predicted score, breadth-depth of questions attempted, and consistency.";

check(
  prediction.includes(tooltipSentence),
  "the locked Ranking tooltip must still explain how rank is calculated",
);

check(
  !prediction.includes("scaled cohort") &&
    !prediction.includes("benchmark users") &&
    !prediction.includes("active-user index") &&
    !prediction.includes("fixed presentation calibration:"),
  "stale scaled/benchmark wording must stay removed",
);

// The October bank release replaces the old entry-card roadmap/how-to with the
// actual topic browser and a short practice launcher.
check(
  /active\s*===\s*["']bank["']\s*\?\s*\(\s*<QuestionBank\s+embedded\s*\/>\s*\)/.test(dashboard)
    && bank.includes('<PracticeStart resume={session.resume}')
    && bank.includes('<h2>All topics</h2>') && bank.includes('className="topic-overview-grid"'),
  "The dashboard must embed the live question bank with its topic overview",
);

check(
  bank.includes('aria-label="Filter questions"') && bank.includes('htmlFor="bank-topic"')
    && bank.includes('htmlFor="bank-level"') && bank.includes('aria-label="Question pages"')
    && bank.includes('>All topics</button>'),
  "The topic browser must retain labelled topic/difficulty filters, back navigation and pagination",
);

const solutionDialogOpen = bank.match(/<dialog\s+ref=\{solutionDialog\}([\s\S]*?)<header/)?.[1] ?? "";
const studioDialogOpen = bank.match(/<dialog\s+ref=\{studioDialog\}([\s\S]*?)<header/)?.[1] ?? "";
check(
  solutionDialogOpen.includes('aria-labelledby="bank-solution-title"')
    && studioDialogOpen.includes('aria-labelledby="bank-studio-title"')
    && bank.includes('solutionDialog.current?.showModal()')
    && bank.includes('studioDialog.current?.showModal()')
    && bank.includes('aria-label="Close solution"') && bank.includes('aria-label="Close Study Studio"')
    && !solutionDialogOpen.includes('onCancel=') && !studioDialogOpen.includes('onCancel='),
  "Solution and Studio must use labelled native dialogs with explicit close controls and default Escape dismissal",
);

console.log("TMUA and ESAT rank rendering and TMUA dashboard checks passed.");
