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
        ? "See how to start practice, share your working and review mistakes. Select Skip tour at any time to start using your portal."
        : "See where to find practice tests, results and revision materials. Select Skip tour at any time to start using your portal.",
    },
    {
      title: esat ? "Your three module scores" : "Track your preparation",
      text: esat
        ? "Your predictions appear together once you’ve practised enough in each module. Rank reflects your scores, topic coverage and consistency."
        : "Your predicted score and rank appear as you practise. Rank reflects your scores, topic coverage and consistency.",
      target: `[aria-label="${exam.toUpperCase()} preparation overview"]`,
    },
    ...(esat ? [{
      title: "Find your subject combination",
      text: "Choose your subject combination to see all matching tests. The portal remembers your choice.",
      section: "practice" as const, target: "[data-tour-tracks]",
    }] : []),
    {
      title: "Preview a practice test",
      text: esat
        ? "Check the subjects, difficulty and duration before pressing Start. After a test, return here for attempts and solutions. This preview won’t start a timer."
        : "Pick a topic test, a full mock or an official past paper. Check the topics and duration here. You can review attempts and solutions afterwards. This preview won’t start a test.",
      section: "practice", target: "[data-tour-test]",
    },
    {
      title: "Keep revision materials handy",
      text: esat
        ? "Open Resources for the ESAT specification and a formula sheet for each module. Use the specification to check what your course requires."
        : "Open Resources for the formula sheet, specification, common mistakes and shortcut notebook. Start with the formula sheet, then revisit it after a practice paper.",
      section: "resources", target: "[data-tour-resources]",
    },
    {
      title: esat ? "Choose your module" : "Start with five questions",
      text: esat
        ? "Choose a module to start practising. You can switch modules or pick a topic whenever you like."
        : "Try a set of five or continue your last set. You can also choose a topic and save harder questions for later.",
      section: "bank", target: ".practice-launch",
    },
    {
      title: "Find a question",
      text: "Choose a topic. Under Progress, select Not attempted for fresh questions or Needs review to retry mistakes.",
      section: "bank", scene: "filters",
    },
    {
      title: "Try a question first",
      text: "After a correct answer, move to the next question. For a mistake, open the worked solution and try again.",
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
