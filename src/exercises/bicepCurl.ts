// Bicep curl, filmed from the side. All numbers are starting points: tune them in Test Mode.
import { angleAt, angleFromVertical } from "../pose/angles";
import type { ExerciseConfig } from "./types";

export const bicepCurl: ExerciseConfig = {
  id: "bicep_curl",
  name: "Bicep Curl",
  keyJoints: ["shoulder", "elbow", "wrist", "hip"],

  computeMetrics: (j) => ({
    primary: angleAt(j.shoulder, j.elbow, j.wrist),    // elbow angle
    elbowDrift: angleAt(j.elbow, j.shoulder, j.hip),   // upper arm vs torso
    torsoLean: angleFromVertical(j.hip, j.shoulder),   // for swing detection
  }),

  motion: {
    // A rep finishes once the arm comes back past 130°. Separately, the arm must
    // reach 150° (full extension) before the NEXT rep starts, or that rep is
    // flagged "partial". (This is how we catch "didn't extend back > 150°".)
    endAbove: 130,
    startBelow: 110,
    peakBelow: 50,          // UP (fully curled)
    fullExtensionAbove: 150, // DOWN (arm extended)
  },

  depthIssue: { id: "partial_rep", label: "Partial rep", cue: "Full range of motion" },

  checks: [
    {
      id: "elbow_drift",
      label: "Elbow drifting forward",
      cue: "Keep your elbow pinned to your side",
      value: (m) => m.elbowDrift,
      aggregate: "max",
      isBad: (v) => v > 25,
      joints: ["elbow", "shoulder"],
    },
    {
      id: "swinging",
      label: "Swinging",
      cue: "No swinging, control it",
      value: (m) => m.torsoLean,
      aggregate: "range",
      isBad: (v) => v > 15,
      joints: ["shoulder", "hip"],
    },
  ],

  setupHint: "Stand side-on with the curling arm closest to the camera, full body in view.",
};
