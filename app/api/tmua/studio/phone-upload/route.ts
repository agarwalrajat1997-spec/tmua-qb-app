import { z } from "zod/v3";
import { adminClient } from "../../qb/_server";
import { assertOrigin, isDevelopmentPreview, readBody, StudioError, studioJson } from "@/lib/tmua-studio-server/http";
import { phoneTokenHash, phoneUploadStatus, receivePhoneUpload } from "@/lib/tmua-studio-server/phone-uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function respond(request: Request) {
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
    phoneTokenHash(token); // Reject malformed capabilities before opening a DB connection.
    if (isDevelopmentPreview(process.env)) throw new StudioError(503, "Phone uploads need the live portal. Device uploads still work in this preview.");
    const db = adminClient();
    if (request.method === "GET") return studioJson(await phoneUploadStatus(db, token));
    assertOrigin(request);
    const body = z.object({ image: z.string() }).strict().parse(await readBody(request));
    return studioJson(await receivePhoneUpload(db, token, body.image));
  } catch (error) {
    if (error instanceof StudioError) return studioJson({ error: error.message }, error.status);
    if (error instanceof z.ZodError) return studioJson({ error: "Choose a photo and try again." }, 400);
    console.error("Phone upload unavailable", error instanceof Error ? error.name : "Unknown error");
    return studioJson({ error: "Could not connect. Keep this page open and try again." }, 503);
  }
}
export const GET = respond;
export const POST = respond;
