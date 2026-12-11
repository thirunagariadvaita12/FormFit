// Squat, filmed from the side. All numbers are starting points: tune them in Test Mode.
import { angleAt, angleFromVertical } from "../pose/angles";
import type { ExerciseConfig } from "./types";

export const squat: ExerciseConfig = {
  id: "squat",
  name: "Squat",
  keyJoints: ["shoulder", "hip", "knee", "ankle"],

  computeMetrics: (j) => ({
    primary: angleAt(j.hip, j.knee, j.ankle),        // knee angle
    hipAngle: angleAt(j.shoulder, j.hip, j.knee),    // measured for future tuning
    torsoLean: angleFromVertical(j.hip, j.shoulder), // 0° = chest fully upright
  }),

  motion: {
    endAbove: 160,           // UP
    startBelow: 140,         // rep has started
    peakBelow: 100,          // DOWN (deep enough)
    fullExtensionAbove: 160, // same as UP for squats
  },

  depthIssue: { id: "too_shallow", label: "Too shallow", cue: "Go deeper, hips back and down" },

  checks: [
    {
      id: "chest_forward",
      label: "Chest falling forward",
      cue: "Chest up",
      value: (m) => m.torsoLean,
      aggregate: "atBottom",
      isBad: (v) => v > 45,
      joints: ["shoulder", "hip"],
    },
  ],

  setupHint: "Stand side-on to the camera, full body in view, about 2–3 m away.",
};
