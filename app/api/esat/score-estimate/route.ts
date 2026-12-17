import { NextResponse } from "next/server";
import { estimateEsatTestScores } from "@/lib/server/esat-score-estimates";
import { estimateProvisionalEsatScores } from "@/lib/server/esat-october-2026-tests";
import { createStandardTimeEstimate, practiceSpec, resolvePracticeSettings } from "@/lib/server/practice-standard-time";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON." },
      { status: 400 },
    );
  }

  const payload = body as {
    test_id?: unknown;
    mock_edition?: unknown;
    raw_scores?: unknown;
    answers?: unknown;
    practice_settings?: unknown;
  };
  const testId = String(payload?.test_id ?? "").trim();

  if (!testId) {
    return NextResponse.json(
      { error: "test_id is required." },
      { status: 400 },
    );
  }

  try {
    const edition = payload.mock_edition;
    if (edition !== undefined && (typeof edition !== "string" || practiceSpec(testId, edition)?.exam !== "esat")) {
      throw new Error("Invalid mock edition for this test.");
    }
    const settings = resolvePracticeSettings(testId, payload?.practice_settings);
    if (settings && (practiceSpec(testId, edition)?.exam !== "esat" || !Array.isArray(payload.answers))) {
      throw new Error("Canonical ESAT answers are required when practice settings are supplied.");
    }
    const standardTimeEstimate = settings ? createStandardTimeEstimate(testId, payload.answers as unknown[], settings, undefined, false, edition) : null;
    const rawScores = standardTimeEstimate ? standardTimeEstimate.units.map(unit => unit.actual_raw) :
      Array.isArray(payload?.raw_scores) ? payload.raw_scores : [];
    const estimate = estimateProvisionalEsatScores(testId, rawScores) ??
      estimateEsatTestScores(testId, rawScores);

    return NextResponse.json({
      ok: true,
      estimate,
      practice_settings: settings,
      standard_time_estimate: standardTimeEstimate,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to calculate ESAT estimate.",
      },
      { status: 400 },
    );
  }
}
