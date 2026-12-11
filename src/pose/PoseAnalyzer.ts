// Turns raw MediaPipe landmarks into smoothed angles for one exercise.
//  1. picks the body side (left/right) that the camera can see best
//  2. ignores frames where key joints are too uncertain (visibility < 0.6)
//  3. converts to pixels, computes the exercise's angles, and smooths them
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { MovingAverage } from "./angles";
import type { ExerciseConfig, JointName, Joints, Metrics } from "../exercises/types";

// MediaPipe Pose landmark indices: [left, right]
export const LANDMARK_INDEX: Record<JointName, [number, number]> = {
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
};

const MIN_VISIBILITY = 0.6;
const SMOOTHING_FRAMES = 5;
const LOST_CUE_AFTER_MS = 1500;
const SIDE_SWITCH_MARGIN = 0.1; // other side must be clearly better before we switch

export type Side = "left" | "right";

export interface AnalyzerOutput {
  visible: boolean;           // key joints visible enough this frame
  lostTooLong: boolean;       // not visible for > 1.5 s → "step back" cue
  side: Side;
  metrics: Metrics | null;    // smoothed, only when visible
}

export class PoseAnalyzer {
  private side: Side = "left";
  private smoothers = new Map<string, MovingAverage>();
  private lastVisibleAt: number | null = null;
  private startedAt: number | null = null;

  constructor(private ex: ExerciseConfig) {}

  get currentSide() {
    return this.side;
  }

  update(landmarks: NormalizedLandmark[] | null, width: number, height: number, now: number): AnalyzerOutput {
    if (this.startedAt === null) this.startedAt = now;

    if (landmarks && landmarks.length >= 33) {
      this.side = this.pickSide(landmarks);
      const s = this.side === "left" ? 0 : 1;
      const minVis = Math.min(...this.ex.keyJoints.map((j) => landmarks[LANDMARK_INDEX[j][s]].visibility ?? 0));

      if (minVis >= MIN_VISIBILITY) {
        this.lastVisibleAt = now;
        // Convert normalized (0–1) coords to pixels so angles aren't distorted.
        const joints = {} as Joints;
        (Object.keys(LANDMARK_INDEX) as JointName[]).forEach((name) => {
          const lm = landmarks[LANDMARK_INDEX[name][s]];
          joints[name] = { x: lm.x * width, y: lm.y * height };
        });
        const raw = this.ex.computeMetrics(joints);
        const metrics: Metrics = {};
        for (const [key, value] of Object.entries(raw)) metrics[key] = this.smooth(key, value);
        return { visible: true, lostTooLong: false, side: this.side, metrics };
      }
    }

    const since = this.lastVisibleAt ?? this.startedAt;
    const lostTooLong = now - since > LOST_CUE_AFTER_MS;
    // After a long gap old values are stale; start smoothing fresh.
    if (lostTooLong) this.smoothers.forEach((s) => s.reset());
    return { visible: false, lostTooLong, side: this.side, metrics: null };
  }

  private pickSide(lms: NormalizedLandmark[]): Side {
    const avg = (s: 0 | 1) =>
      this.ex.keyJoints.reduce((sum, j) => sum + (lms[LANDMARK_INDEX[j][s]].visibility ?? 0), 0) /
      this.ex.keyJoints.length;
    const left = avg(0);
    const right = avg(1);
    if (this.side === "left" && right > left + SIDE_SWITCH_MARGIN) return "right";
    if (this.side === "right" && left > right + SIDE_SWITCH_MARGIN) return "left";
    return this.side;
  }

  private smooth(key: string, value: number): number {
    let s = this.smoothers.get(key);
    if (!s) {
      s = new MovingAverage(SMOOTHING_FRAMES);
      this.smoothers.set(key, s);
    }
    return s.push(value);
  }
}
