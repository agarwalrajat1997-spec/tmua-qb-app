import { serveClassHomework } from "@/lib/tmua/class-homework";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function GET() {
  return serveClassHomework({
    filename: "TMUA_Integration_Worksheet.pdf",
    objectPath: "2026-12-19-session-15/TMUA_Integration_Worksheet.pdf",
    size: 148309,
    sha256: "6c032b3e251e93a4f22cd4217c806581c26cdf7f4767375afbdfd571b4a6d333",
  });
}
