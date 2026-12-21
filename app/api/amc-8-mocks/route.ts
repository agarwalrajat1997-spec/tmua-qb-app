import medium from "../../amc-8-mocks/medium.json";
import hard from "../../amc-8-mocks/hard.json";

const headers = {"Cache-Control": "private, no-store"};

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      Number(request.headers.get("content-length")) > 2048) {
    return Response.json({error:"Expected a short JSON submission."}, {status: 400, headers});
  }
  const body = await request.json().catch(() => null);
  const key = body?.level === "medium" ? medium : body?.level === "hard" ? hard : null;
  const selections = body?.selections;
  if (!key || !Array.isArray(selections) || selections.length !== 25 ||
      !selections.every(a => a === null || (typeof a === "string" && /^[A-E]$/.test(a)))) {
    return Response.json({error:"Expected 25 answers or blanks."}, {status: 400, headers});
  }
  const correct = key.filter((q, i) => q.answer === selections[i]).length;
  const blank = selections.filter(a => a === null).length;
  const solutions = key.map(({topic, title, answer, solution}) => ({topic, title, answer, solution}));
  return Response.json({correct, blank, incorrect: 25 - correct - blank, solutions}, {headers});
}
