// Student-facing learning objectives. Assessment briefs stay out of this catalogue.
export type Course = "MS" | "ME" | "PHY" | "CHE" | "BIO" | "INT";
export type Objective = { id: string; topic: string; objective: string };
export type Unit = { family: string; name: string; objectives: Objective[] };

export const courses: { id: Course; name: string }[] = [
  { id: "MS", name: "Mathematics Standard" },
  { id: "ME", name: "Mathematics Extended" },
  { id: "PHY", name: "Physics" },
  { id: "CHE", name: "Chemistry" },
  { id: "BIO", name: "Biology" },
  { id: "INT", name: "Integrated Sciences" },
];

export function isCourse(value: unknown): value is Course {
  return courses.some(course => course.id === value);
}

export function criteriaFor(course: Course): Record<"A" | "B" | "C" | "D", string> {
  if (course === "MS" || course === "ME") {
    return {
      A: "Knowing and understanding",
      B: "Investigating patterns",
      C: "Communicating",
      D: "Applying mathematics in real-life contexts",
    };
  }
  return {
    A: "Knowing and understanding",
    B: "Inquiring and designing",
    C: "Processing and evaluating",
    D: "Reflecting on the impacts of science",
  };
}


export type Row = Objective & { unit_name: string };
export function getUnits(rows: Row[], course: Course): Unit[] {
  const units = new Map<string, Unit>();
  for (const row of rows) {
    const pool = row.id.slice(0,3);
    if (!(pool === course || (pool === "MAT" && (course === "MS" || course === "ME"))
        || (pool === "EXT" && course === "ME"))) continue;
    const family = row.id.split(".")[0];
    const unit:Unit = units.get(family) ?? {family, name:row.unit_name, objectives:[]};
    unit.objectives.push({id: row.id, topic: row.topic, objective: row.objective});
    units.set(family,unit);
  }
  return Array.from(units.values());
}
