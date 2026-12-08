import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Session_12_Logarithms_Homework.pdf",
    objectPath: "2026-12-06-session-12/TMUA_Session_12_Logarithms_Homework.pdf",
    size: 192984,
    sha256: "4dc118b5b55bc76e84c377dbab6352d599ed5318fcb6afa3c3af7cad5ff16f77",
  });
}
