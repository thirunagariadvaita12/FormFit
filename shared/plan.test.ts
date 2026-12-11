import { describe, expect, it } from "vitest";
import { buildDefaultPlan, checkPlanRules, dayNameOf, type Plan, type Profile } from "./plan";

const base: Profile = {
  name: "",
  ageRange: "18-24",
  experience: "beginner",
  goal: "general",
  daysPerWeek: 3,
  minutesPerSession: 30,
  equipment: "dumbbells",
  injuries: "",
};

describe("built-in default plan", () => {
  // Every combination a user could pick in onboarding.
  const combos: Profile[] = [];
  for (const experience of ["beginner", "some"] as const)
    for (const daysPerWeek of [2, 3, 4, 5] as const)
      for (const minutesPerSession of [15, 30, 45] as const)
        for (const equipment of ["none", "dumbbells"] as const)
          for (const injuries of ["", "sore knee"])
            combos.push({ ...base, experience, daysPerWeek, minutesPerSession, equipment, injuries });

  it.each(combos.map((c) => [JSON.stringify(c), c] as const))("passes all rules: %s", (_, profile) => {
    expect(checkPlanRules(buildDefaultPlan(profile), profile)).toEqual([]);
  });

  it("no bicep curls without dumbbells", () => {
    const plan = buildDefaultPlan({ ...base, equipment: "none" });
    expect(plan.days.flatMap((d) => d.exercises).some((e) => e.id === "bicep_curl")).toBe(false);
  });

  it("injuries → safety note mentions a doctor or physio", () => {
    expect(buildDefaultPlan({ ...base, injuries: "bad back" }).safetyNote).toMatch(/doctor|physio/i);
  });
});

describe("rule checker catches bad AI plans", () => {
  const good = buildDefaultPlan(base);
  const clone = (): Plan => JSON.parse(JSON.stringify(good));

  it("wrong number of workout days", () => {
    const p = clone();
    p.days[5] = { ...p.days[0], day: "Saturday" };
    expect(checkPlanRules(p, base).join()).toMatch(/exactly 3 workout days/);
  });

  it("3 workouts in a row", () => {
    const p = clone();
    p.days[1] = { ...p.days[0], day: "Tuesday" };
    p.days[2] = { ...p.days[0], day: "Wednesday" };
    expect(checkPlanRules(p, { ...base, daysPerWeek: 4 }).join()).toMatch(/2 workout days in a row/);
  });

  it("curls with no dumbbells", () => {
    expect(checkPlanRules(good, { ...base, equipment: "none" }).join()).toMatch(/bicep/);
  });

  it("too many reps for a beginner", () => {
    const p = clone();
    p.days[0].exercises[0].reps = 20;
    expect(checkPlanRules(p, base).join()).toMatch(/reps must be 8–12/);
  });

  it("session too long", () => {
    const p = clone();
    p.days[0].exercises.forEach((e) => (e.restSeconds = 180));
    p.days[0].exercises.forEach((e) => (e.sets = 3));
    expect(checkPlanRules(p, { ...base, minutesPerSession: 15 }).join()).toMatch(/over the 15 min limit/);
  });

  it("days out of order", () => {
    const p = clone();
    [p.days[0], p.days[1]] = [p.days[1], p.days[0]];
    expect(checkPlanRules(p, base).join()).toMatch(/Monday to Sunday/);
  });
});

it("dayNameOf maps JS weekdays correctly", () => {
  expect(dayNameOf(new Date(2026, 11, 7))).toBe("Monday"); // Mon 7 Dec 2026
  expect(dayNameOf(new Date(2026, 11, 6))).toBe("Sunday");
});
