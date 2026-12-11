// What a workout looks like, plus built-in workouts for Day 2 testing.
// On Day 3 the AI weekly plan produces today's list in exactly this shape.
import type { ExerciseId } from "../exercises/types";
import type { WorkoutRecord } from "./storage";

export interface PlannedExercise {
  id: ExerciseId;
  sets: number;
  reps: number;
  restSeconds: number;
  note?: string;
}

/** A normal beginner session. */
export const DEMO_WORKOUT: PlannedExercise[] = [
  { id: "squat", sets: 2, reps: 10, restSeconds: 60 },
  { id: "pushup", sets: 2, reps: 8, restSeconds: 60 },
  { id: "bicep_curl", sets: 2, reps: 10, restSeconds: 60 },
];

/** Tiny workout to test the whole flow in ~2 minutes. */
export const QUICK_TEST_WORKOUT: PlannedExercise[] = [
  { id: "squat", sets: 2, reps: 3, restSeconds: 15 },
  { id: "pushup", sets: 1, reps: 3, restSeconds: 15 },
  { id: "bicep_curl", sets: 1, reps: 3, restSeconds: 15 },
];

/** Most common issue ids across the given reps, most frequent first. */
export function commonIssues(reps: { issues: string[] }[]): { id: string; count: number }[] {
  const counts = new Map<string, number>();
  reps.forEach((r) => r.issues.forEach((i) => counts.set(i, (counts.get(i) ?? 0) + 1)));
  return [...counts.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}

export function allReps(record: Pick<WorkoutRecord, "exercises">) {
  return record.exercises.flatMap((e) => e.sets.flatMap((s) => s.reps));
}
