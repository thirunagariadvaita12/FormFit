import { describe, expect, it } from "vitest";
import { buildDefaultPlan, type Profile } from "../../shared/plan";
import { computeStreak, levelInfo, pointsForWorkout, totalPoints } from "./progress";
import type { WorkoutRecord } from "./storage";

// 3 days/week → Monday, Wednesday, Friday are workout days.
const profile: Profile = {
  name: "", ageRange: "18-24", experience: "beginner", goal: "general",
  daysPerWeek: 3, minutesPerSession: 30, equipment: "none", injuries: "",
};
const plan = buildDefaultPlan(profile);
const created = new Date(2026, 10, 1).toISOString(); // plan made 1 Nov 2026

function done(y: number, m: number, d: number, extra: Partial<WorkoutRecord> = {}): WorkoutRecord {
  return {
    date: new Date(y, m, d, 18, 0).toISOString(),
    exercises: [], totalReps: 20, goodReps: 15, formScore: 75,
    completed: true, planned: true, points: 0, ...extra,
  };
}

describe("points and level", () => {
  it("10 per good rep, 4 per issue rep, 50 bonus", () => {
    expect(pointsForWorkout(15, 5, true)).toBe(150 + 20 + 50);
    expect(pointsForWorkout(15, 5, false)).toBe(170);
  });
  it("level = floor(points / 500) + 1", () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(499).level).toBe(1);
    expect(levelInfo(500).level).toBe(2);
    expect(levelInfo(1250)).toMatchObject({ level: 3, into: 250, toNext: 250 });
  });
  it("total adds up history (old records without points count as 0)", () => {
    expect(totalPoints([done(2026, 11, 2, { points: 100 }), { ...done(2026, 11, 4), points: undefined }])).toBe(100);
  });
});

describe("streak (Mon/Wed/Fri plan)", () => {
  // Dec 2026: Mon 30 Nov, Wed 2, Fri 4, Mon 7, Wed 9
  it("counts consecutive planned days; rest days don't break it", () => {
    const h = [done(2026, 10, 30), done(2026, 11, 2), done(2026, 11, 4)];
    // Sunday 6 Dec (rest day): streak = 3
    expect(computeStreak(h, plan, created, new Date(2026, 11, 6, 12))).toBe(3);
  });

  it("today's planned workout not done yet doesn't break the streak", () => {
    const h = [done(2026, 11, 2), done(2026, 11, 4)];
    expect(computeStreak(h, plan, created, new Date(2026, 11, 7, 9))).toBe(2); // Monday morning
  });

  it("doing today's workout adds to the streak", () => {
    const h = [done(2026, 11, 2), done(2026, 11, 4), done(2026, 11, 7)];
    expect(computeStreak(h, plan, created, new Date(2026, 11, 7, 20))).toBe(3);
  });

  it("missing a planned day resets to 0", () => {
    const h = [done(2026, 11, 2)]; // skipped Friday 4th
    expect(computeStreak(h, plan, created, new Date(2026, 11, 6, 12))).toBe(0);
  });

  it("ended-early or unplanned workouts don't count", () => {
    const h = [done(2026, 11, 2), done(2026, 11, 4, { completed: false })];
    expect(computeStreak(h, plan, created, new Date(2026, 11, 5))).toBe(0);
    const h2 = [done(2026, 11, 2), done(2026, 11, 4, { planned: false })];
    expect(computeStreak(h2, plan, created, new Date(2026, 11, 5))).toBe(0);
  });

  it("days before the plan existed don't count as missed", () => {
    const h = [done(2026, 11, 4)];
    expect(computeStreak(h, plan, new Date(2026, 11, 3).toISOString(), new Date(2026, 11, 5))).toBe(1);
  });
});
