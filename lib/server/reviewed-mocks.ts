import { REVIEWED_MOCK_KEYS } from "./reviewed-mock-keys.ts";
import type { EsatCanonicalTest } from "./esat-canonical-tests";
import type { TmuaCanonicalTest } from "./tmua-canonical-tests";

type Canonical = TmuaCanonicalTest | EsatCanonicalTest;

// The test ID identifies the sitting/pathway, not the questions seen. Missing
// tags are historical attempts, including the first October release. Never
// resolve an unknown edition to the newest key.
export function withMockEdition(base: TmuaCanonicalTest, edition: unknown): TmuaCanonicalTest | null;
export function withMockEdition(base: EsatCanonicalTest, edition: unknown): EsatCanonicalTest | null;
export function withMockEdition(base: Canonical, edition: unknown): Canonical | null {
  if (edition == null) return base;
  if (!Object.hasOwn(REVIEWED_MOCK_KEYS, base.testId)) return null;
  const key = REVIEWED_MOCK_KEYS[base.testId as keyof typeof REVIEWED_MOCK_KEYS];
  const legacyEdition = key.edition === "october-2026-r3" ? "october-2026-r2" : "january-2027";
  if (edition === legacyEdition) return base;
  if (edition !== key.edition) return null;

  const answers = Object.freeze(key.answerKey.split(""));
  const optionCounts = Object.freeze([...key.optionCounts]);
  if (answers.length !== base.expectedQuestions || optionCounts.length !== answers.length ||
      optionCounts.some(n => !Number.isInteger(n) || n < 2 || n > 8) ||
      !validMockAnswers(answers, optionCounts)) {
    throw new Error(`Invalid reviewed answer key for ${base.testId}.`);
  }
  const root = "structure" in base ? "practice-tests" : "esat-practice-tests";
  const directory = base.testId === "tmua-2026-predictive-paper" ? "tmua-october-2026" : base.testId;
  return Object.freeze({
    ...base,
    sourceFile: `public/${root}/tests/${directory}/reviewed.html`,
    ...("sourceCommit" in base ? { sourceCommit: `key-sha256:${key.canonicalSha256}` } : {}),
    ...("answerKey" in base ? { answerKey: key.answerKey } : {}),
    keyVersion: key.keyVersion,
    canonicalSha256: key.canonicalSha256,
    answers,
    optionCounts,
  });
}

// Clients send answers in source order, even when sections are shuffled.
// A blank is valid, a letter outside this question's choices is not.
export function validMockAnswers(answers: unknown, optionCounts: readonly number[]): boolean {
  return Array.isArray(answers) && answers.length === optionCounts.length &&
    answers.every((value, index) => {
      if (value === null) return true;
      if (typeof value !== "string") return false;
      const letter = value.trim().toUpperCase();
      return !letter || (/^[A-H]$/.test(letter) && letter.charCodeAt(0) - 65 < optionCounts[index]);
    });
}

export function storedMockEdition(metadata: unknown): unknown {
  return metadata && typeof metadata === "object" && "mock_edition" in metadata
    ? metadata.mock_edition : undefined;
}

// Reject contradictory stored key provenance, even for rows without a
// standard-time estimate. Historical rows may predate the hash field.
export function validStoredMock(test: Canonical, answers: unknown, metadata: unknown): boolean {
  if (test.optionCounts && !validMockAnswers(answers, test.optionCounts)) return false;
  if (!Object.hasOwn(REVIEWED_MOCK_KEYS, test.testId)) return true;
  return !(metadata && typeof metadata === "object" && "canonical_key_sha256" in metadata) ||
    metadata.canonical_key_sha256 == null || metadata.canonical_key_sha256 === test.canonicalSha256;
}
