import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Trigonometry_Notes_and_15_Questions.pdf",
    objectPath: "2026-11-29-session-10/TMUA_Trigonometry_Notes_and_15_Questions.pdf",
    size: 140799,
    sha256: "03d4d51f477cdf358738b4c3e5c8fd1d12e842b8c323954e99718ce1aadf6471",
  });
}
