// Push-up, filmed from the side. All numbers are starting points: tune them in Test Mode.
import { angleAt, hipOffsetFromLine } from "../pose/angles";
import type { ExerciseConfig } from "./types";

const BODY_LINE_MIN = 160; // below this the body isn't straight

export const pushup: ExerciseConfig = {
  id: "pushup",
  name: "Push-up",
  keyJoints: ["shoulder", "elbow", "wrist", "hip", "ankle"],

  computeMetrics: (j) => ({
    primary: angleAt(j.shoulder, j.elbow, j.wrist),       // elbow angle
    bodyLine: angleAt(j.shoulder, j.hip, j.ankle),        // 180° = perfectly straight
    hipOffset: hipOffsetFromLine(j.shoulder, j.hip, j.ankle), // + above line, − below
  }),

  motion: {
    endAbove: 155,           // UP
    startBelow: 130,         // rep has started
    peakBelow: 90,           // DOWN (low enough)
    fullExtensionAbove: 155,
  },

  depthIssue: { id: "not_low_enough", label: "Not low enough", cue: "Lower your chest" },

  checks: [
    {
      id: "hips_sagging",
      label: "Hips sagging",
      cue: "Squeeze your core, hips up",
      // Only counts as "bent" when the hip is BELOW the line; otherwise report 180 (fine).
      value: (m) => (m.hipOffset < 0 ? m.bodyLine : 180),
      aggregate: "min",
      isBad: (v) => v < BODY_LINE_MIN,
      joints: ["hip"],
    },
    {
      id: "hips_piking",
      label: "Hips piking",
      cue: "Lower your hips, straight line",
      value: (m) => (m.hipOffset > 0 ? m.bodyLine : 180),
      aggregate: "min",
      isBad: (v) => v < BODY_LINE_MIN,
      joints: ["hip"],
    },
  ],

  setupHint: "Put the camera at floor level, side-on, so your whole body is in view.",
};
