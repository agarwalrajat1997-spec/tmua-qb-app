import type { Metadata } from "next";
import medium from "./medium.json";
import hard from "./hard.json";
import Practice from "./Practice";

export const metadata: Metadata = {
  icons: { icon: "/tmua-studio/brand/thinking.png", apple: "/tmua-studio/brand/thinking.png" },
  title: "AMC 8 Practice Tests | Thriving Scholars",
  description: "Take a free Medium or Hard AMC 8 practice test. Get a score out of 25, a question-by-question review and a worked solution booklet.",
};

function questions(items: typeof medium) {
  return items.map(({question, choices, svg, alt}) => ({question, choices, svg, alt}));
}

export default function Page() {
  return <Practice papers={{medium: questions(medium), hard: questions(hard)}} />;
}
