// Plan types and rules, shared by the browser and the server.
// No external libraries here, so it's cheap to import anywhere.
// (The strict Zod schema lives in server/planSchema.ts.)

export type ExerciseId = "squat" | "pushup" | "bicep_curl";
export type CoachMode = "hype" | "roast";

export interface Profile {
  name: string;                         // optional, "" if not given
  ageRange: "18-24" | "25-34" | "35+";
  experience: "beginner" | "some";
  goal: "strength" | "muscle" | "general" | "habit";
  daysPerWeek: 2 | 3 | 4 | 5;
  minutesPerSession: 15 | 30 | 45;
  equipment: "none" | "dumbbells";
  injuries: string;                     // optional free text, "" if none
}

export const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type DayName = (typeof WEEK)[number];

export interface PlanExercise {
  id: ExerciseId;
  sets: number;
  reps: number;
  restSeconds: number;
  note: string;
}

export interface PlanDay {
  day: DayName;
  type: "workout" | "rest";
  exercises: PlanExercise[];
}

export interface Plan {
  weekSummary: string;
  days: PlanDay[];
  safetyNote: string;
}

/** Rough session length: ~3 s per rep, plus rest after every set. */
export function estimateMinutes(exercises: PlanExercise[]): number {
  const seconds = exercises.reduce((s, e) => s + e.sets * e.reps * 3 + e.sets * e.restSeconds, 0);
  return seconds / 60;
}

export function hasInjuries(p: Profile) {
  return p.injuries.trim().length > 0;
}

/**
 * Checks every rule from the spec that a schema can't express.
 * Returns a list of problems (empty = the plan is fine).
 */
export function checkPlanRules(plan: Plan, profile: Profile): string[] {
  const problems: string[] = [];

  if (plan.days.length !== 7 || plan.days.some((d, i) => d.day !== WEEK[i])) {
    problems.push("days must be exactly Monday to Sunday, in order");
    return problems; // the other checks assume a proper week
  }

  const workoutDays = plan.days.filter((d) => d.type === "workout");
  if (workoutDays.length !== profile.daysPerWeek) {
    problems.push(`must have exactly ${profile.daysPerWeek} workout days, got ${workoutDays.length}`);
  }

  // Never more than 2 workout days in a row (within Monday–Sunday).
  let run = 0;
  for (const d of plan.days) {
    run = d.type === "workout" ? run + 1 : 0;
    if (run > 2) {
      problems.push("never more than 2 workout days in a row");
      break;
    }
  }

  const maxSets = profile.experience === "beginner" ? 3 : 4;
  const [minReps, maxReps] = profile.experience === "beginner" ? [8, 12] : [6, 15];

  for (const d of plan.days) {
    if (d.type === "rest" && d.exercises.length > 0) problems.push(`${d.day} is a rest day but has exercises`);
    if (d.type === "workout" && d.exercises.length === 0) problems.push(`${d.day} is a workout day with no exercises`);
    for (const e of d.exercises) {
      if (e.id === "bicep_curl" && profile.equipment === "none") problems.push("no bicep curls without dumbbells");
      if (e.sets < 2 || e.sets > maxSets) problems.push(`${d.day} ${e.id}: sets must be 2–${maxSets}`);
      if (e.reps < minReps || e.reps > maxReps) problems.push(`${d.day} ${e.id}: reps must be ${minReps}–${maxReps}`);
    }
    if (d.type === "workout" && estimateMinutes(d.exercises) > profile.minutesPerSession) {
      problems.push(`${d.day} takes about ${Math.round(estimateMinutes(d.exercises))} min, over the ${profile.minutesPerSession} min limit`);
    }
  }
  return [...new Set(problems)];
}

/** Which days are workouts, for each days-per-week (never 3 in a row). */
const SCHEDULES: Record<Profile["daysPerWeek"], DayName[]> = {
  2: ["Monday", "Thursday"],
  3: ["Monday", "Wednesday", "Friday"],
  4: ["Monday", "Tuesday", "Thursday", "Friday"],
  5: ["Monday", "Tuesday", "Thursday", "Friday", "Sunday"],
};

/**
 * Built-in, conservative beginner plan. Used when the AI is unavailable
 * or keeps returning an invalid plan. Always passes checkPlanRules.
 */
export function buildDefaultPlan(profile: Profile): Plan {
  const gentle = hasInjuries(profile);
  const sets = gentle || profile.experience === "beginner" ? 2 : 3;
  const reps = gentle ? 8 : 10;
  const rest = gentle ? 90 : 60;

  const all: PlanExercise[] = [
    { id: "squat", sets, reps, restSeconds: rest, note: "Sit back like there's a chair behind you." },
    { id: "pushup", sets, reps: Math.max(8, reps - 2), restSeconds: rest, note: "Drop to your knees if full push-ups are too hard." },
  ];
  if (profile.equipment === "dumbbells") {
    all.push({ id: "bicep_curl", sets, reps, restSeconds: rest, note: "Light weight, slow and controlled." });
  }
  // Drop exercises from the end until the session fits the time limit.
  const exercises = [...all];
  while (exercises.length > 1 && estimateMinutes(exercises) > profile.minutesPerSession) exercises.pop();

  const workoutDays = SCHEDULES[profile.daysPerWeek];
  return {
    weekSummary: `A simple ${profile.daysPerWeek}-day starter week to learn good form and build the habit.`,
    days: WEEK.map((day) =>
      workoutDays.includes(day)
        ? { day, type: "workout" as const, exercises: exercises.map((e) => ({ ...e })) }
        : { day, type: "rest" as const, exercises: [] },
    ),
    safetyNote: gentle
      ? "You mentioned an injury or limitation: please check with a doctor or physiotherapist before starting, and stop if anything hurts."
      : "Warm up first, focus on form over speed, and stop if you feel pain.",
  };
}

/** Today's weekday name in the user's local time. */
export function dayNameOf(date: Date): DayName {
  return WEEK[(date.getDay() + 6) % 7]; // JS: 0 = Sunday → our index 6
}
