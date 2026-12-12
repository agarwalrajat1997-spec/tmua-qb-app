import { join } from "node:path";
import { DomUtils, parseDocument } from "htmlparser2";
import { normalizeESATDetail, questionMedia, topicLabel, type ESATDetail } from "../esat-bank";
import { StudioError } from "./http";

export function esatQuestion(row: ESATDetail & { updated_at?: string; answer_verified?: boolean }, qid: string, version: string) {
  if (row.qid !== qid || String(row.content_version || 1) !== version)
    throw new StudioError(409, "This question has changed. Reload the Question Bank before continuing.");
  const q = normalizeESATDetail(row, row);
  // Explicit projection keeps source_json, internal flags and the answer out of the writing pad.
  const question = {
    exam: "esat" as const, qid, content_version: version, audited: false,
    paper: q.paper, topic: q.topic, subtopic: q.subtopic, difficulty: Number(q.difficulty),
    prompt_html: q.prompt_html, options: q.options, page_assets: q.page_assets,
    option_table_headers: q.option_table_headers, answer_verified: !!row.answer_verified,
    updated_at: row.updated_at ?? "",
  };
  return { question, answer: q.answer, solution_html: q.solution_html,
    shortcut_available: !!q.nice_tip_html, nice_tip_html: q.nice_tip_html };
}

type Detail = ReturnType<typeof esatQuestion>;

export function checkEsatPad(pad: unknown, viewer: string, q: Detail["question"]) {
  const scope = `user:${viewer}:practice:esat:${q.qid}@${q.content_version}`;
  if (typeof pad !== "string" || !(pad === scope || pad.startsWith(scope + ":pad:")))
    throw new StudioError(403, "Reopen Add photo on the correct working pad.");
}

// Only packaged bank assets can be read from disk. Remote images go through
// the same reference validation as TMUA, with no server-side URL fetching.
const asset = /^\/(?:esat-question-bank\/(?:diagrams\/[a-z0-9-]+\.svg|physics\/images\/[\w-]+\.png)|images\/esat-question-bank\/\d{8}\/[\w-]+\.svg)$/i;
async function prepareImages(html: string, cache: Map<string, string>) {
  if (!/<img\b/i.test(html)) return html;
  const doc = parseDocument(html);
  const { default: sharp } = await import("sharp");
  for (const img of DomUtils.getElementsByTagName("img", doc.children)) {
    const src = img.attribs.src;
    if (!src?.startsWith("/")) continue;
    if (!asset.test(src)) throw new StudioError(422, "This diagram is unavailable for feedback. Your working is saved.");
    if (!cache.has(src)) {
      try {
        // Keep a static directory per asset family. Tracing a dynamic path
        // under public/ would bundle every PDF and other exam in this function.
        const name = src.slice(src.lastIndexOf("/") + 1);
        const file = src.startsWith("/images/")
          ? join(process.cwd(), "public/images/esat-question-bank", src.split("/")[3], name)
          : src.startsWith("/esat-question-bank/physics/")
            ? join(process.cwd(), "public/esat-question-bank/physics/images", name)
            : join(process.cwd(), "public/esat-question-bank/diagrams", name);
        const png = await sharp(file, { density: 144, limitInputPixels: 16_000_000 })
          .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
          .flatten({ background: "white" }).png().toBuffer();
        cache.set(src, "data:image/png;base64," + png.toString("base64"));
      } catch {
        throw new StudioError(422, "A diagram could not be prepared for review. Your working is saved.");
      }
    }
    img.attribs.src = cache.get(src)!;
  }
  return DomUtils.getOuterHTML(doc);
}

const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export async function esatReference(detail: Detail) {
  const { question: q, ...solution } = detail;
  const cache = new Map<string, string>();
  const headings = q.option_table_headers?.map(h => h.unit ? `${h.label} (${h.unit})` : h.label);
  const context = [q.paper, topicLabel(q.topic), q.subtopic].filter(Boolean).join(" · ");
  const prompt = `<p>${escapeHtml(context)}</p>` + q.prompt_html +
    questionMedia(q).map(({ url, label }) => `<img src="${escapeHtml(url)}" alt="${escapeHtml(label)}">`).join("") +
    (headings?.length ? `<p>Option columns in order: ${escapeHtml(headings.join("; "))}</p>` : "");
  const prompt_html = await prepareImages(prompt, cache);
  const options = [];
  for (const option of q.options)
    options.push({ label: option.label, html: await prepareImages(option.html, cache) });
  return {
    exam: q.exam, qid: q.qid, content_version: q.content_version, difficulty: q.difficulty,
    prompt_html, options, ...solution, solution_html: await prepareImages(solution.solution_html, cache),
  };
}
