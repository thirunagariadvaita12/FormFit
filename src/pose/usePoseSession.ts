// React hook that glues the posture engine together for one exercise:
// landmarks → PoseAnalyzer (angles) → RepCounter (reps + form) → cues.
// CameraView calls `onFrame` ~30×/s; React state only updates when something changes.
//
// Options (used by the workout flow):
//  - enabled: when false, reps aren't counted (rest timer, setup, paused) but the
//    "full body visible" check keeps working
//  - onRep / onIssue / onLost: events for the coach to react to
// If `exercise` changes (next exercise in a workout), the engine is rebuilt.
import { useCallback, useEffect, useRef, useState } from "react";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { ExerciseConfig } from "../exercises/types";
import { PoseAnalyzer, LANDMARK_INDEX } from "./PoseAnalyzer";
import { RepCounter, type RepResult } from "./RepCounter";
import { CueThrottle } from "./CueThrottle";

export const STEP_BACK_CUE = "Step back so I can see your whole body.";

export interface FrameDrawInfo {
  badIndices: Set<number>;
  trackedIndices: Set<number>;
}

export interface PoseSessionOptions {
  enabled?: boolean;
  onRep?: (rep: RepResult) => void;
  onIssue?: (issueId: string) => void; // live form issue mid-rep (called often; throttle it)
  onLost?: () => void;                 // body out of view > 1.5 s (called often; throttle it)
}

export function usePoseSession(exercise: ExerciseConfig, opts: PoseSessionOptions = {}) {
  const engine = useRef({ ex: exercise, analyzer: new PoseAnalyzer(exercise), counter: new RepCounter(exercise) });
  const throttle = useRef(new CueThrottle());
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const [reps, setReps] = useState(0);
  const [visible, setVisible] = useState(false);
  const [cue, setCue] = useState<{ text: string; bad: boolean; at: number } | null>(null);
  const [lastRep, setLastRep] = useState<RepResult | null>(null);
  const visibleRef = useRef(false);

  // Rebuild the engine when the exercise changes.
  useEffect(() => {
    if (engine.current.ex === exercise) return;
    engine.current = { ex: exercise, analyzer: new PoseAnalyzer(exercise), counter: new RepCounter(exercise) };
    setReps(0);
    setLastRep(null);
  }, [exercise]);

  const showCue = useCallback((text: string, bad: boolean, now: number) => {
    if (throttle.current.allow(text, now)) setCue({ text, bad, at: now });
  }, []);

  const onFrame = useCallback(
    (landmarks: NormalizedLandmark[] | null, w: number, h: number, now: number): FrameDrawInfo => {
      const { ex, analyzer, counter } = engine.current;
      const o = optsRef.current;
      const a = analyzer.update(landmarks, w, h, now);
      const sideIdx = a.side === "left" ? 0 : 1;
      const trackedIndices = new Set(ex.keyJoints.map((j) => LANDMARK_INDEX[j][sideIdx]));

      if (a.visible !== visibleRef.current) {
        visibleRef.current = a.visible;
        setVisible(a.visible);
      }
      const enabled = o.enabled ?? true;
      if (!a.metrics || !enabled) {
        if (enabled && a.lostTooLong && landmarks) {
          if (o.onLost) o.onLost();
          else showCue(STEP_BACK_CUE, true, now);
        }
        return { badIndices: new Set(), trackedIndices };
      }

      const out = counter.update(a.metrics);
      if (out.completedRep) {
        const rep = out.completedRep;
        setReps(out.reps);
        setLastRep(rep);
        o.onRep?.(rep);
        if (!rep.good && !o.onIssue) {
          const first = rep.issues[0];
          const text =
            first === ex.depthIssue.id ? ex.depthIssue.cue : ex.checks.find((c) => c.id === first)?.cue ?? "";
          showCue(text, true, now);
        }
      } else if (out.liveIssues.length > 0) {
        if (o.onIssue) o.onIssue(out.liveIssues[0].id);
        else showCue(out.liveIssues[0].cue, true, now);
      }

      const badIndices = new Set([...out.badJoints].map((j) => LANDMARK_INDEX[j][sideIdx]));
      return { badIndices, trackedIndices };
    },
    [showCue],
  );

  const reset = useCallback(() => {
    engine.current.counter.reset();
    setReps(0);
    setLastRep(null);
    setCue(null);
  }, []);

  return { reps, visible, cue, lastRep, onFrame, reset };
}
