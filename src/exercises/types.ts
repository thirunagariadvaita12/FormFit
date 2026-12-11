// The shape of an exercise config file. To add a new exercise later, copy
// squat.ts, change the numbers/metrics, and register it in exercises/index.ts.
// Nothing in the engine needs to change.
import type { Pt } from "../pose/angles";

export type ExerciseId = "squat" | "pushup" | "bicep_curl";

export type JointName = "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle";

/** One side of the body (left or right), already in pixel coordinates. */
export type Joints = Record<JointName, Pt>;

/** Smoothed measurements for the current frame, e.g. { primary: 132, torsoLean: 20 }. */
export type Metrics = Record<string, number>;

/**
 * How a form check summarises a whole rep into one number:
 *  - "max" / "min": the worst (highest / lowest) value during the rep
 *  - "range": max − min during the rep (e.g. how much the torso swung)
 *  - "atBottom": the value at the deepest point of the rep
 */
export type Aggregate = "max" | "min" | "range" | "atBottom";

export interface FormCheck {
  id: string;           // saved with each rep, e.g. "chest_forward"
  label: string;        // human-readable, e.g. "Chest falling forward"
  cue: string;          // what the coach says/shows
  value: (m: Metrics) => number;
  aggregate: Aggregate;
  isBad: (v: number) => boolean;
  joints: JointName[];  // turn red on the skeleton when this check fails
}

export interface ExerciseConfig {
  id: ExerciseId;
  name: string;
  /** Joints that must be visible. Also used to pick the more visible body side. */
  keyJoints: JointName[];
  /** Turns joint positions into named angles. MUST return a `primary` angle. */
  computeMetrics: (j: Joints) => Metrics;
  /**
   * The rep state machine thresholds, all on the `primary` angle (degrees).
   * For all three exercises the primary angle gets SMALLER during the work part
   * of the rep (knee bends, elbow bends).
   */
  motion: {
    endAbove: number;           // back at rest ("UP" for squat). Crossing this finishes a rep.
    startBelow: number;         // a rep has started once the angle drops below this
    peakBelow: number;          // full-depth rep ("DOWN") once the angle drops below this
    fullExtensionAbove: number; // proper lock-out between reps (curl: 150°; others = endAbove)
  };
  /** Issue logged when the rep never reached `peakBelow` or didn't fully extend first. */
  depthIssue: { id: string; label: string; cue: string };
  checks: FormCheck[];
  setupHint: string;
}
