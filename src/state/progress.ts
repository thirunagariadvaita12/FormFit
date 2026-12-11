// Gamification maths: points, streak and level. All worked out from history.
//
//  Points: +10 per good rep, +4 per rep with an issue, +50 for completing the planned workout.
//  Streak: consecutive PLANNED workout days completed. Rest days don't break it.
//          Missing a planned workout day resets it to 0. (Today doesn't count as
//          missed until the day is over.)
//  Level:  floor(points / 500) + 1
import { dayNameOf, type Plan } from "../../shared/plan";
import type { WorkoutRecord } from "./storage";

export const POINTS_GOOD_REP = 10;
export const POINTS_ISSUE_REP = 4;
export const POINTS_COMPLETION_BONUS = 50;
export const POINTS_PER_LEVEL = 500;

export function pointsForWorkout(goodReps: number, issueReps: number, earnsBonus: boolean): number {
  return goodReps * POINTS_GOOD_REP + issueReps * POINTS_ISSUE_REP + (earnsBonus ? POINTS_COMPLETION_BONUS : 0);
}

export function totalPoints(history: WorkoutRecord[]): number {
  return history.reduce((s, r) => s + (r.points ?? 0), 0);
}

export function levelInfo(points: number) {
  const level = Math.floor(points / POINTS_PER_LEVEL) + 1;
  const into = points % POINTS_PER_LEVEL;
  return { level, into, toNext: POINTS_PER_LEVEL - into, progress: into / POINTS_PER_LEVEL };
}

/** "2026-12-03" in LOCAL time (not UTC), so late-night workouts land on the right day. */
export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Days on which the planned workout was completed. */
function completedPlannedDays(history: WorkoutRecord[]): Set<string> {
  return new Set(history.filter((r) => r.planned && r.completed).map((r) => localDateKey(new Date(r.date))));
}

export function completedPlannedToday(history: WorkoutRecord[], now = new Date()): boolean {
  return completedPlannedDays(history).has(localDateKey(now));
}

export function computeStreak(history: WorkoutRecord[], plan: Plan, planCreatedAt: string, now = new Date()): number {
  const done = completedPlannedDays(history);
  const start = localDateKey(new Date(planCreatedAt));
  let streak = 0;

  // Walk backwards one day at a time, from today to the day the plan was made.
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < 400; i++) {
    const key = localDateKey(d);
    if (key < start) break;
    const planned = plan.days.find((x) => x.day === dayNameOf(d));
    if (planned?.type === "workout") {
      if (done.has(key)) streak++;
      else if (i > 0) break; // a past planned day was missed → streak ends here
      // i === 0: today's workout not done yet, but the day isn't over
    }
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
