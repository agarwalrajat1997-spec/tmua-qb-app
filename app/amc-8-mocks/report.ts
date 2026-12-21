export type Level = "medium" | "hard";
export type Score = {
  correct: number;
  incorrect: number;
  blank: number;
  solutions: {topic: string; title: string; answer: string; solution: string}[];
};
export type Attempt = {
  level: Level;
  started: number;
  end?: number;
  index: number;
  selections: (string | null)[];
  flags: boolean[];
  email: string;
  score?: Score;
  sent?: boolean;
};
export const labels = {medium: "Medium", hard: "Hard"};
export const booklet = (level: Level) => "/amc-8-mocks/amc8-" + level + "-solutions.pdf";
export const duration = 40 * 60 * 1000;
export function clock(seconds: number) {
  return String(Math.floor(seconds / 60)).padStart(2,"0") + ":" + String(seconds % 60).padStart(2,"0");
}

// Same browser service and report template as public/amc-practice-tests/email-report.js.
// The address is used only when the learner requests their own report.
const config = {
  service_id: "service_5l4w8x2",
  template_id: "template_j1jrs4o",
  user_id: "9jjn3yBHl6S88hITy",
};
export async function sendReport(attempt: Attempt, result: Score, email: string) {
  const name = "AMC 8 Practice Test " + (attempt.level === "medium" ? "1" : "2") + " · " + labels[attempt.level];
  const url = "https://apps.thrivingscholars.com" + booklet(attempt.level);
  const score = result.correct + " / 25";
  const detail = result.solutions.map((q,i) =>
    "Q" + (i+1) + " · " + q.topic + " | Yours " + (attempt.selections[i] ?? "blank") +
    " | Key " + q.answer + (attempt.flags[i] ? " | Flagged" : ""));
  const missed = result.solutions.flatMap((q,i) => attempt.selections[i] === q.answer ? [] : [i+1]);
  const time = clock(Math.min(2400, Math.max(0, Math.round(((attempt.end ?? Date.now()) - attempt.started)/1000))));
  const summary = [
    name, score + " points · " + result.correct + " correct · " + result.incorrect + " incorrect · " +
    result.blank + " blank", "Time taken " + time, "", "Worked solutions (PDF)", url, "",
    "Questions to review · " + (missed.join(", ") || "None"), "", ...detail, "",
    "Both practice tests", "https://apps.thrivingscholars.com/amc-8-mocks",
  ].join("\n");
  const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST", headers: {"Content-Type":"application/json"}, signal: AbortSignal.timeout(12000),
    body: JSON.stringify({...config, template_params: {
      name: "Student", session: name, test_title: name, score, timestamp: new Date().toLocaleString(),
      incorrect: missed.join(", ") || "None", paper1: summary, to_email: email, student_email: email,
      solution_link: url, report_recipient: "Student",
    }}),
  });
  if (!response.ok) throw new Error("Email unavailable");
}
