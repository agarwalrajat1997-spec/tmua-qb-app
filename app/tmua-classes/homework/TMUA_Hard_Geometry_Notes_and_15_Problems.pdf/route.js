import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Hard_Geometry_Notes_and_15_Problems.pdf",
    objectPath: "2026-11-28-session-9/TMUA_Hard_Geometry_Notes_and_15_Problems.pdf",
    size: 327926,
    sha256: "6594b7f5e69967299e0436a4145dd983bee2a64eb23c87f2f669dcae527c833a",
  });
}
