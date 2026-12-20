import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Miscellaneous_Topics.pdf",
    objectPath: "2026-12-20-session-16/TMUA_Miscellaneous_Topics.pdf",
    size: 691519,
    sha256: "a368126256d0f9887d47aca845766910d26832834cb30b3b43995fc97d5f1ea6",
  });
}
