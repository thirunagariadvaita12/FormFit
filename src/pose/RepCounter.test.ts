// Run with `npm test`. Feeds fake angle sequences into the rep counter.
import { describe, expect, it } from "vitest";
import { RepCounter } from "./RepCounter";
import { angleAt, angleFromVertical, hipOffsetFromLine } from "./angles";
import { squat } from "../exercises/squat";
import { bicepCurl } from "../exercises/bicepCurl";
import { pushup } from "../exercises/pushup";
import type { Metrics } from "../exercises/types";

/** Smoothly move the primary angle through the given waypoints, with optional jitter. */
function path(points: number[], extra: Metrics = {}, jitter = 0): Metrics[] {
  const out: Metrics[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < 10; s++) {
      const v = points[i] + ((points[i + 1] - points[i]) * s) / 10;
      out.push({ primary: v + (s % 2 ? jitter : -jitter), ...extra });
    }
  }
  out.push({ primary: points[points.length - 1], ...extra });
  return out;
}

function run(counter: RepCounter, frames: Metrics[]) {
  const reps = [];
  for (const f of frames) {
    const o = counter.update(f);
    if (o.completedRep) reps.push(o.completedRep);
  }
  return reps;
}

describe("angles", () => {
  it("straight line is 180°, right angle is 90°", () => {
    expect(angleAt({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })).toBeCloseTo(180);
    expect(angleAt({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(90);
  });
  it("torso lean from vertical", () => {
    expect(angleFromVertical({ x: 0, y: 10 }, { x: 0, y: 0 })).toBeCloseTo(0);
    expect(angleFromVertical({ x: 0, y: 10 }, { x: 10, y: 0 })).toBeCloseTo(45);
  });
  it("hip offset: positive above line, negative below", () => {
    expect(hipOffsetFromLine({ x: 0, y: 100 }, { x: 50, y: 80 }, { x: 100, y: 100 })).toBeGreaterThan(0);
    expect(hipOffsetFromLine({ x: 0, y: 100 }, { x: 50, y: 120 }, { x: 100, y: 100 })).toBeLessThan(0);
  });
});

describe("squat rep counting", () => {
  const upright = { torsoLean: 10, hipAngle: 170 };

  it("counts 3 good deep squats", () => {
    const c = new RepCounter(squat);
    const reps = run(c, path([175, 80, 175, 80, 175, 80, 175], upright));
    expect(reps).toHaveLength(3);
    expect(reps.every((r) => r.good)).toBe(true);
  });

  it("jitter around a threshold does not double-count", () => {
    const c = new RepCounter(squat);
    // wobble around the 140° start line, do one rep, then wobble around the 160° end line (±6° noise)
    const frames = path([175, 142, 138, 142, 138, 80, 175, 158, 162, 158, 175], upright, 6);
    expect(run(c, frames)).toHaveLength(1);
  });

  it("shallow squat is counted but flagged too_shallow", () => {
    const c = new RepCounter(squat);
    const [rep] = run(c, path([175, 120, 175], upright));
    expect(rep.good).toBe(false);
    expect(rep.issues).toContain("too_shallow");
  });

  it("flags chest forward at the bottom", () => {
    const c = new RepCounter(squat);
    const [rep] = run(c, path([175, 80, 175], { torsoLean: 55, hipAngle: 90 }));
    expect(rep.issues).toContain("chest_forward");
  });

  it("ignores movement before reaching the start position", () => {
    const c = new RepCounter(squat);
    expect(run(c, path([90, 130, 90]))).toHaveLength(0);
  });
});

describe("push-up", () => {
  it("flags sagging hips", () => {
    const c = new RepCounter(pushup);
    const [rep] = run(c, path([170, 80, 170], { bodyLine: 150, hipOffset: -20 }));
    expect(rep.issues).toEqual(["hips_sagging"]);
  });
  it("good push-up with straight body", () => {
    const c = new RepCounter(pushup);
    const [rep] = run(c, path([170, 80, 170], { bodyLine: 175, hipOffset: 2 }));
    expect(rep.good).toBe(true);
  });
});

describe("bicep curl", () => {
  const still = { elbowDrift: 10, torsoLean: 5 };
  it("counts full curls as good", () => {
    const c = new RepCounter(bicepCurl);
    const reps = run(c, path([165, 40, 165, 40, 165], still));
    expect(reps).toHaveLength(2);
    expect(reps.every((r) => r.good)).toBe(true);
  });
  it("not extending past 150° between reps flags the next rep as partial", () => {
    const c = new RepCounter(bicepCurl);
    const reps = run(c, path([165, 40, 140, 40, 140], still));
    expect(reps[0].good).toBe(true);
    expect(reps[1].issues).toContain("partial_rep");
  });
  it("flags swinging when torso angle changes > 15°", () => {
    const c = new RepCounter(bicepCurl);
    const frames = path([165, 40, 165], still).map((f, i) => ({ ...f, torsoLean: i < 10 ? 5 : 25 }));
    const [rep] = run(c, frames);
    expect(rep.issues).toContain("swinging");
  });
});
