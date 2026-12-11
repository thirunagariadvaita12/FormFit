// Copies MediaPipe's WebAssembly files into /public so the app serves them itself
// (no CDN needed, and the version always matches the installed package).
// Runs automatically after `npm install`.
import { cpSync, existsSync, mkdirSync } from "node:fs";

const from = "node_modules/@mediapipe/tasks-vision/wasm";
const to = "public/mediapipe/wasm";

if (existsSync(from)) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  console.log("[formfit] Copied MediaPipe wasm files to " + to);
} else {
  console.warn("[formfit] MediaPipe wasm folder not found; run npm install again.");
}
