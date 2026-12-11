// The rep state machine + form scoring. Pure logic, no camera, so it's unit-tested
// (see RepCounter.test.ts).
//
// HOW REPS ARE COUNTED (with hysteresis)
// All three exercises bend a joint during the work part of the rep, so the
// `primary` angle goes DOWN and then back UP. We use three thresholds:
//
//   angle ────────────────────────────────────────────────────────────
//   endAbove   (squat 160°) ── "at rest". Crossing back above this finishes a rep.
//   startBelow (squat 140°) ── crossing below this means a rep has started.
//   peakBelow  (squat 100°) ── crossing below this means the rep was deep enough.
//
//   States:  NOT_READY ──(angle > endAbove)──► REST ──(angle < startBelow)──► IN_REP
//            IN_REP ──(angle > endAbove)──► REST, and the rep is counted.
//
// The 20°+ gap between startBelow and endAbove is the "hysteresis": wobbling
// around one line can never start AND finish a rep, so jitter can't double-count.
//
// Partial reps (started but never reached peakBelow) are still COUNTED, but
// labelled with the exercise's depth issue ("Too shallow"). This matters for
// Test Mode: a shallow squat should show up as a bad rep, not be invisible.
import type { ExerciseConfig, FormCheck, JointName, Metrics } from "../exercises/types";

export interface RepResult {
  repNumber: number;
  good: boolean;
  issues: string[]; // issue ids, e.g. ["too_shallow", "chest_forward"]
  minPrimary: number;
}

export interface FrameOutput {
  phase: "not_ready" | "rest" | "in_rep";
  reps: number;
  completedRep: RepResult | null;  // set only on the frame a rep finishes
  liveIssues: FormCheck[];          // checks failing right now (for red joints + live cues)
  badJoints: Set<JointName>;
}

interface CheckTracker {
  min: number;
  max: number;
  atBottom: number;
}

export class RepCounter {
  private phase: FrameOutput["phase"] = "not_ready";
  private reps = 0;
  private restMax = -Infinity;      // best extension seen while resting
  private startExtension = 0;       // restMax at the moment the current rep began
  private minPrimary = Infinity;    // deepest point of the current rep
  private trackers: CheckTracker[] = [];

  constructor(private ex: ExerciseConfig) {}

  get repCount() {
    return this.reps;
  }

  reset() {
    this.phase = "not_ready";
    this.reps = 0;
    this.restMax = -Infinity;
  }

  update(m: Metrics): FrameOutput {
    const p = m.primary;
    const { endAbove, startBelow } = this.ex.motion;
    let completedRep: RepResult | null = null;

    if (this.phase === "not_ready") {
      // Wait until the person is in the start position before counting anything.
      if (p > endAbove) {
        this.phase = "rest";
        this.restMax = p;
      }
    } else if (this.phase === "rest") {
      this.restMax = Math.max(this.restMax, p);
      if (p < startBelow) this.startRep(m);
    } else {
      this.trackRep(m);
      if (p > endAbove) {
        completedRep = this.finishRep();
        this.phase = "rest";
        this.restMax = p;
      }
    }

    // Live issues: only judged mid-rep, so standing around doesn't flash red.
    const liveIssues = this.phase === "in_rep" ? this.liveChecks(m) : [];
    const badJoints = new Set<JointName>();
    liveIssues.forEach((c) => c.joints.forEach((j) => badJoints.add(j)));

    return { phase: this.phase, reps: this.reps, completedRep, liveIssues, badJoints };
  }

  private startRep(m: Metrics) {
    this.phase = "in_rep";
    this.startExtension = this.restMax;
    this.minPrimary = Infinity;
    this.trackers = this.ex.checks.map(() => ({ min: Infinity, max: -Infinity, atBottom: 0 }));
    this.trackRep(m);
  }

  private trackRep(m: Metrics) {
    const newBottom = m.primary < this.minPrimary;
    if (newBottom) this.minPrimary = m.primary;
    this.ex.checks.forEach((check, i) => {
      const v = check.value(m);
      const t = this.trackers[i];
      t.min = Math.min(t.min, v);
      t.max = Math.max(t.max, v);
      if (newBottom) t.atBottom = v; // value at the deepest frame so far
    });
  }

  private finishRep(): RepResult {
    this.reps += 1;
    const { peakBelow, fullExtensionAbove } = this.ex.motion;
    const issues: string[] = [];

    const tooShallow = this.minPrimary >= peakBelow;
    const notExtended = this.startExtension < fullExtensionAbove;
    if (tooShallow || notExtended) issues.push(this.ex.depthIssue.id);

    this.ex.checks.forEach((check, i) => {
      if (check.isBad(summarise(check, this.trackers[i]))) issues.push(check.id);
    });

    return { repNumber: this.reps, good: issues.length === 0, issues, minPrimary: this.minPrimary };
  }

  private liveChecks(m: Metrics): FormCheck[] {
    const nearBottom = m.primary < this.ex.motion.peakBelow + 15;
    return this.ex.checks.filter((check, i) => {
      if (check.aggregate === "range") {
        const t = this.trackers[i];
        return check.isBad(t.max - t.min);
      }
      if (check.aggregate === "atBottom" && !nearBottom) return false;
      return check.isBad(check.value(m));
    });
  }
}

function summarise(check: FormCheck, t: CheckTracker): number {
  switch (check.aggregate) {
    case "max": return t.max;
    case "min": return t.min;
    case "range": return t.max - t.min;
    case "atBottom": return t.atBottom;
  }
}
