// Loads MediaPipe's PoseLandmarker once and shares it across screens.
// Everything runs in the browser: video frames never leave the device.
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

// The wasm runtime is served from our own /public folder (copied by scripts/copy-wasm.mjs).
const WASM_PATH = "/mediapipe/wasm";
// Google's hosted "lite" pose model (~5 MB, downloaded once, then cached by the browser).
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let landmarkerPromise: Promise<PoseLandmarker> | null = null;

export function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = create().catch((err) => {
      landmarkerPromise = null; // allow a retry later
      throw err;
    });
  }
  return landmarkerPromise;
}

async function create(): Promise<PoseLandmarker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO" as const,
    numPoses: 1,
  });
  try {
    return await PoseLandmarker.createFromOptions(fileset, options("GPU"));
  } catch (err) {
    console.warn("[formfit] GPU delegate failed, falling back to CPU", err);
    return PoseLandmarker.createFromOptions(fileset, options("CPU"));
  }
}
