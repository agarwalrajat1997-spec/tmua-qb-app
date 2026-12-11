import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Integration_Ultimate.pdf",
    objectPath: "2026-12-13-session-14/TMUA_Integration_Ultimate.pdf",
    size: 185370,
    sha256: "e8d0f5159fc096e5f1cb3b72311364854891f8f116c4ad401b2047ec61dac515",
  });
}
