// Draws the pose skeleton on a canvas: green joints are fine, red joints have a form problem.
import { PoseLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";

const GOOD = "#39ff88";
const BAD = "#ff3b4f";
// Skip face landmarks (0–10); we only care about the body.
const BODY_CONNECTIONS = PoseLandmarker.POSE_CONNECTIONS.filter((c) => c.start >= 11 && c.end >= 11);

export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[] | null,
  badIndices: Set<number>,
  trackedIndices: Set<number>,
) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (!landmarks) return;

  const scale = Math.max(w, h) / 640; // keep lines readable at any resolution
  const seen = (i: number) => (landmarks[i]?.visibility ?? 0) > 0.5;

  ctx.lineWidth = 4 * scale;
  ctx.lineCap = "round";
  for (const { start, end } of BODY_CONNECTIONS) {
    if (!seen(start) || !seen(end)) continue;
    const bad = badIndices.has(start) && badIndices.has(end);
    ctx.strokeStyle = bad ? BAD : "rgba(57,255,136,0.6)";
    ctx.beginPath();
    ctx.moveTo(landmarks[start].x * w, landmarks[start].y * h);
    ctx.lineTo(landmarks[end].x * w, landmarks[end].y * h);
    ctx.stroke();
  }

  for (let i = 11; i < landmarks.length; i++) {
    if (!seen(i)) continue;
    const tracked = trackedIndices.has(i);
    ctx.fillStyle = badIndices.has(i) ? BAD : GOOD;
    ctx.beginPath();
    ctx.arc(landmarks[i].x * w, landmarks[i].y * h, (tracked ? 9 : 5) * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}
