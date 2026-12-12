export type Programme = "tmua" | "esat";
type Scene = "filters" | "tools" | "ai" | "working" | "photo" | "feedback";
type Step = {
  title: string;
  text: string;
  section?: "bank" | "practice" | "resources";
  scene?: Scene;
  target?: string;
};

export function tourSteps(exam: Programme, bank: boolean, practice: boolean) {
  const esat = exam === "esat";
  const steps: Step[] = [
    {
      title: `Welcome to your ${exam.toUpperCase()} portal`,
      text: bank
        ? "Take a short tour, then try your first question. You’ll see how to share your working and learn from a mistake."
        : "Take a quick look at your performance, practice tests and revision materials before starting a paper.",
    },
    {
      title: esat ? "Your three module scores" : "Track your preparation",
      text: esat
        ? "Your three predictions appear together once each module has enough evidence. Your rank compares you with active ESAT students. The countdown shows how long you have left."
        : "Your predicted TMUA score and rank unlock as you practise. Rank reflects your performance, the range of questions you try and your consistency. Check the countdown to plan revision.",
      target: `[aria-label="${exam.toUpperCase()} preparation overview"]`,
    },
    ...(esat ? [{
      title: "Find your subject combination",
      text: "Choose the subjects your course requires. For example, Engineering combines Mathematics 1, Mathematics 2 and Physics. Each tab shows the matching mocks.",
      section: "practice" as const, target: "[data-tour-tracks]",
    }] : []),
    {
      title: "Preview a practice test",
      text: esat
        ? "Check the subjects, difficulty and duration before pressing Start. After a test, return here for attempts and solutions. This preview won’t start a timer."
        : "Build up from topic tests to full papers. Check the duration and difficulty here. You can review attempts and solutions afterwards. This preview won’t start a test.",
      section: "practice", target: "[data-tour-test]",
    },
    {
      title: "Keep revision materials handy",
      text: esat
        ? "Open Resources for the ESAT specification and a formula sheet for each module. Use the specification to check what your course requires."
        : "Resources includes the formula sheet, specification, common mistakes and shortcut notebook. Start with the formula sheet, then revisit it after a practice paper.",
      section: "resources", target: "[data-tour-resources]",
    },
    {
      title: esat ? "Choose a Question Bank module" : "Start with a topic",
      text: esat
        ? "Open the ESAT Question Bank, choose one of your modules, then select a topic. Use All modules for mixed practice."
        : "Open a topic card to work from Level 1 to Level 5. Bookmark harder questions and come back to them in Saved.",
      section: "bank", target: esat ? ".esat-modules" : ".topic-overview-grid .topic-tile",
    },
    {
      title: "Pick up where you left off",
      text: "Choose a topic, subtopic and difficulty. Under Progress, select Not attempted for fresh questions or Needs review to retry mistakes. Search for a specific skill.",
      section: "bank", scene: "filters",
    },
    {
      title: "Try a question first",
      text: "Choose an answer and check it. Use Hint for a nudge, Solution for the full method, or the bookmark to save it. Turn on timers to practise your pace.",
      section: "bank", scene: "tools",
    },
    ...(!esat ? [{
      title: "Check your reasoning",
      text: "Select AI feedback to open a private working pad alongside the question. You can get feedback on your method even if you haven’t finished.",
      section: "bank" as const, scene: "ai" as const,
    }] : []),
    {
      title: "Show your working",
      text: esat
        ? "Select AI feedback. Write or type each step, including units, so the tutor can check your reasoning. This sample uses a speed calculation."
        : "Write on the pad or type your steps. Here the student divided both sides by x. Is that always allowed?",
      section: "bank", scene: "working",
    },
    {
      title: "Prefer pen and paper?",
      text: "Choose Add photo. Scan the QR code with your phone to send a picture to this pad, or upload directly on this device. Check the photo, then select Submit working.",
      section: "bank", scene: "photo",
    },
    {
      title: "Learn from the marked step",
      text: esat
        ? "The formula was right. The time needed converting to seconds. Use the feedback to correct your working, then try another question."
        : "Dividing by x removed the solution x = 0. See how factoring keeps both answers? Use this feedback to improve your next attempt.",
      section: "bank", scene: "feedback",
    },
  ];
  return steps.map(item => ({ ...item, target: item.scene ? "[data-tour-demo]" : item.target }))
    .filter(item => (item.section !== "practice" || practice) && (item.section !== "bank" || bank));
}
