import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Differentiation_Ultimate.pdf",
    objectPath: "2026-12-12-session-13/TMUA_Differentiation_Ultimate.pdf",
    size: 184252,
    sha256: "7b74b23a55a086ab849ab10ee7509e23b6a552f19e2c8b2860d43025dd81c7f9",
  });
}
