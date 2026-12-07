import { canonicalQuestionIdentity } from "@/lib/qb/question-identities";
import {
  ESAT_TABLE_CANDIDATES,
  adminClient,
  json,
  normaliseQuestion,
  requireESATAccess,
} from "../_server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// TS_ESAT_STRICT_IDENTITY_V1
// Full ESAT questions must be loaded by a stable database identity.
// Positional display_order lookup is intentionally not supported.

const ESAT_QUESTION_COLUMNS = [
  "id",
  "qid",
  "original_qid",
  "display_order",
  "paper_question_number",
  "kind",
  "paper",
  "topic",
  "subtopic",
  "difficulty",
  "tags",
  "prompt_html",
  "options",
  "answer",
  "solution_html",
  "page_assets",
  "answer_verified",
  "shortcut_available",
  "nice_tip_html",
  "checker_flags",
  "source_json",
  "is_active",
  "updated_at",
  "content_version",
  "attempts_invalid_before",
].join(",");

function looksLikeUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function success(
  table: string,
  row: any,
  requestedIdentity: string
) {
  return json({
    ok: true,
    table,
    identity_lock: "qid-or-id",
    requested_identity: requestedIdentity,
    question: normaliseQuestion(row),
  });
}

export async function GET(req: Request) {
  const access = await requireESATAccess();

  if (!access.ok) {
    return access.response;
  }

  const { searchParams } = new URL(req.url);

  const identity = canonicalQuestionIdentity((
    searchParams.get("qid") ||
    searchParams.get("id") ||
    ""
  ).trim());

  if (!identity) {
    return json(
      {
        ok: false,
        code: "QID_REQUIRED",
        error:
          "A stable ESAT qid or id is required. Positional question lookup is disabled.",
      },
      400
    );
  }

  const supabase = adminClient();
  let lastError: any = null;

  for (const table of ESAT_TABLE_CANDIDATES) {
    const byQid = await supabase
      .from(table)
      .select(ESAT_QUESTION_COLUMNS)
      .eq("qid", identity)
      .eq("is_active", true)
      .maybeSingle()
      .retry(false);

    if (byQid.error) {
      lastError = byQid.error;
      if (["42P01", "PGRST205"].includes(String(byQid.error.code))) continue;
      return json({ ok: false, error: "Question service temporarily unavailable. Please retry." }, 503);
    } else if (byQid.data) {
      return success(table, byQid.data, identity);
    }

    lastError = null;
    // The list endpoint also supplies the UUID primary key.
    // Accepting it provides a second stable identity without
    // ever falling back to a list position.
    if (looksLikeUuid(identity)) {
      const byId = await supabase
        .from(table)
        .select(ESAT_QUESTION_COLUMNS)
        .eq("id", identity)
        .eq("is_active", true)
        .maybeSingle()
        .retry(false);

      if (byId.error) {
        lastError = byId.error;
        if (["42P01", "PGRST205"].includes(String(byId.error.code))) continue;
        return json({ ok: false, error: "Question service temporarily unavailable. Please retry." }, 503);
      } else if (byId.data) {
        return success(table, byId.data, identity);
      }
    }
    // A successful lookup in the canonical table is authoritative. Other table
    // names are fallbacks for a missing schema, never for an outage or empty row.
    break;
  }

  if (lastError) {
    return json({ ok: false, error: "Question service temporarily unavailable. Please retry." }, 503);
  }
  // Most requests already use a canonical identity. Resolve retired duplicate
  // links only after the normal lookup, avoiding a query on every question.
  const { data: alias, error: aliasError } = await supabase.from('esat_question_aliases').select('canonical_qid').eq('alias', identity).maybeSingle().retry(false);
  if (aliasError) return json({ ok: false, error: 'Question identities temporarily unavailable.' }, 503);
  if (alias) {
    const canonical = await supabase.from(ESAT_TABLE_CANDIDATES[0]).select(ESAT_QUESTION_COLUMNS).eq('qid', alias.canonical_qid).eq('is_active', true).maybeSingle().retry(false);
    if (canonical.error) return json({ ok: false, error: 'Question service temporarily unavailable.' }, 503);
    if (canonical.data) return success(ESAT_TABLE_CANDIDATES[0], canonical.data, identity);
  }
  return json(
    {
      ok: false,
      code: "ESAT_IDENTITY_NOT_FOUND",
      error: "No active ESAT question matches the supplied identity.",
      requested_identity: identity,
      tried_tables: ESAT_TABLE_CANDIDATES,
      details: lastError?.message || String(lastError || ""),
    },
    404
  );
}
