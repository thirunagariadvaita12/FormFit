// Full-size camera feed with the pose skeleton drawn on top.
// Opens the camera, runs MediaPipe on every new video frame, and hands the
// landmarks to `onFrame`. Nothing is recorded or uploaded.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { getPoseLandmarker } from "../pose/detector";
import { drawSkeleton } from "../pose/drawSkeleton";
import type { FrameDrawInfo } from "../pose/usePoseSession";

interface Props {
  onFrame: (landmarks: NormalizedLandmark[] | null, w: number, h: number, now: number) => FrameDrawInfo;
  children?: ReactNode; // overlays (rep counter, cue banner, buttons)
  className?: string;
  flipClassName?: string; // where to put the "Flip camera" button
}

type Status = "loading" | "running" | "error";

export function CameraView({ onFrame, children, className = "", flipClassName = "right-3 bottom-3" }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let cancelled = false;
    setStatus("loading");

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera needs HTTPS. Open the https:// link (or localhost) in Chrome.");
        }
        const [landmarker, s] = await Promise.all([
          getPoseLandmarker(),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
        ]);
        stream = s;
        if (cancelled) return;
        const video = videoRef.current!;
        video.srcObject = s;
        await video.play();
        setStatus("running");

        let lastVideoTime = -1;
        const loop = () => {
          if (cancelled) return;
          const canvas = canvasRef.current;
          // Only run the model when the camera has produced a NEW frame.
          if (canvas && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            const w = video.videoWidth;
            const h = video.videoHeight;
            if (canvas.width !== w) canvas.width = w;
            if (canvas.height !== h) canvas.height = h;
            const now = performance.now();
            const result = landmarker.detectForVideo(video, now);
            const landmarks = result.landmarks[0] ?? null;
            const info = onFrameRef.current(landmarks, w, h, now);
            drawSkeleton(canvas.getContext("2d")!, landmarks, info.badIndices, info.trackedIndices);
          }
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
      } catch (err) {
        if (cancelled) return;
        const e = err as Error;
        setError(
          e.name === "NotAllowedError"
            ? "Camera permission was blocked. Allow camera access in your browser settings and reload."
            : e.message === "Failed to fetch"
              ? "Couldn't download the pose model. Check your internet connection and reload."
              : e.message || "Couldn't start the camera.",
        );
        setStatus("error");
      }
    }
    start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  // Mirror the selfie camera so it feels like a mirror. Video and canvas are
  // flipped together, so the skeleton still lines up.
  const mirror = facing === "user" ? "-scale-x-100" : "";

  return (
    <div className={`relative overflow-hidden bg-black ${className}`}>
      <video ref={videoRef} playsInline muted className={`absolute inset-0 h-full w-full object-contain ${mirror}`} />
      <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full object-contain ${mirror}`} />

      {status === "loading" && (
        <div className="absolute inset-0 grid place-items-center text-xl text-neutral-300">
          Loading camera and pose model…
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-xl text-bad">{error}</div>
      )}

      {children}

      <button
        onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
        className={`absolute z-20 h-14 rounded-full bg-black/60 px-5 text-base font-semibold ${flipClassName}`}
      >
        Flip camera
      </button>
    </div>
  );
}
