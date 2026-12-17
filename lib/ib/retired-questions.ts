import retiredChemistry from "@/content/ib/chemistry-retired.json";
import mathsDuplicates from "@/content/ib/maths-duplicates.json";

// Exclude these IDs only from new practice and navigation totals. Direct lookup
// must continue returning the original question, including its own mark scheme,
// for saved work, past attempts and fixed papers with numbered questions.
export const retiredIds: ReadonlySet<string> = new Set([
  ...Object.keys(retiredChemistry),
  ...mathsDuplicates.flatMap(group => group.remove),
]);
