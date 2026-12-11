// The full workout flow:
//   intro (permissions) → for each exercise: camera setup → set → rest → set … → summary
//
// The camera stays on for the whole workout (re-opening it is slow), and the
// phase decides what's drawn on top and whether reps are counted.
//
// Why refs + an `update()` helper: rep events arrive from the camera loop ~30×/s,
// outside React's normal flow. Reading state through `wsRef` guarantees each
// handler sees the latest phase, not a stale copy from an older render.
import { useCallback, useEffect, useRef, useState } from "react";
import { CameraView } from "../components/CameraView";
import { BigButton, CueBanner, type CueInfo } from "../components/ui";
import { MicControls, PausedOverlay, RestOverlay, SetupSheet } from "../components/WorkoutOverlays";
import { EXERCISES, issueLabel } from "../exercises";
import type { RepResult } from "../pose/RepCounter";
import { usePoseSession } from "../pose/usePoseSession";
import { loadData, updateData, type CoachMode, type WorkoutRecord } from "../state/storage";
import { allReps, commonIssues, type PlannedExercise } from "../state/workout";
import { Coach } from "../voice/coach";
import type { Command } from "../voice/commands";
import { NUMBER_WORDS, PHRASES, pick } from "../voice/phrases";
import { speaker } from "../voice/speaker";
import { useVoiceCommands } from "../voice/useVoiceCommands";

type Phase = "setup" | "active" | "rest" | "paused";

interface WorkoutState {
  phase: Phase;
  pausedFrom: Phase | null;
  exIndex: number;
  setIndex: number;
  restLeft: number;
}

interface Props {
  workout: PlannedExercise[];
  onFinish: (record: WorkoutRecord) => void;
  onQuit: () => void;
}

export function WorkoutScreen(props: Props) {
  const [ready, setReady] = useState<boolean | null>(null); // null = still checking
  useEffect(() => {
    alreadyAllowed().then(setReady);
  }, []);
  if (ready === null) return null;
  if (!ready) return <PermissionIntro onReady={() => setReady(true)} onBack={props.onQuit} />;
  return <ActiveWorkout {...props} />;
}

/** True if camera AND mic were already allowed before, so we can skip the intro. */
async function alreadyAllowed(): Promise<boolean> {
  try {
    const [cam, mic] = await Promise.all([
      navigator.permissions.query({ name: "camera" as PermissionName }),
      navigator.permissions.query({ name: "microphone" as PermissionName }),
    ]);
    return cam.state === "granted" && mic.state === "granted";
  } catch {
    return false; // browser can't tell us: show the intro
  }
}

/** Explains why we need camera + mic, then asks. The tap also unlocks audio on phones. */
function PermissionIntro({ onReady, onBack }: { onReady: () => void; onBack: () => void }) {
  const [msg, setMsg] = useState("");
  const go = async () => {
    speaker.unlock();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      s.getTracks().forEach((t) => t.stop()); // we only wanted the permission here
      onReady();
    } catch {
      setMsg("Camera or mic was blocked. You can still continue: use the on-screen buttons instead of your voice.");
    }
  };
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <h1 className="text-4xl font-black">Before we start</h1>
      <p className="text-lg text-neutral-300">
        📷 <b>Camera</b>: so I can watch your form and count reps. Video stays on this phone and is never uploaded or
        saved.
      </p>
      <p className="text-lg text-neutral-300">
        🎤 <b>Microphone</b>: so you can say “pause”, “skip rest” or “how many” without touching your phone.
      </p>
      <BigButton className="text-xl" onClick={go}>Allow camera & mic</BigButton>
      {msg && (
        <>
          <p className="text-bad">{msg}</p>
          <BigButton variant="secondary" onClick={onReady}>Continue anyway</BigButton>
        </>
      )}
      <BigButton variant="secondary" onClick={onBack}>← Back</BigButton>
    </div>
  );
}

function ActiveWorkout({ workout, onFinish, onQuit }: Props) {
  const [mode, setMode] = useState<CoachMode>(() => loadData().settings.coachMode);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const [ws, setWs] = useState<WorkoutState>({ phase: "setup", pausedFrom: null, exIndex: 0, setIndex: 0, restLeft: 0 });
  const wsRef = useRef(ws);
  const update = useCallback((next: WorkoutState) => {
    wsRef.current = next;
    setWs(next);
  }, []);

  const [cue, setCue] = useState<CueInfo | null>(null);
  const coach = useRef(
    new Coach(
      () => modeRef.current,
      (text, tone) => setCue({ text, tone, at: performance.now() }),
    ),
  ).current;

  // Everything that happened, for the summary + history.
  const log = useRef<WorkoutRecord["exercises"]>(workout.map((p) => ({ id: p.id, sets: [] })));
  const skippedSomething = useRef(false);
  const finished = useRef(false);

  const planned = workout[ws.exIndex];
  const exercise = EXERCISES[planned.id];

  // ---------- flow actions ----------
  const sessionReset = useRef<() => void>(() => {});
  const repsRef = useRef(0);

  const beginSet = useCallback(
    (setIndex: number) => {
      const st = wsRef.current;
      const p = workout[st.exIndex];
      sessionReset.current();
      coach.resetStreak();
      log.current[st.exIndex].sets[setIndex] = { targetReps: p.reps, reps: [] };
      update({ ...st, phase: "active", pausedFrom: null, setIndex, restLeft: 0 });
      coach.announce(`Set ${setIndex + 1} of ${p.sets}. Go!`, "good");
    },
    [workout, coach, update],
  );

  const finish = useCallback(
    (completedAll: boolean) => {
      if (finished.current) return;
      finished.current = true;
      const reps = allReps({ exercises: log.current });
      const good = reps.filter((r) => r.good).length;
      const record: WorkoutRecord = {
        date: new Date().toISOString(),
        exercises: log.current.map((e) => ({ ...e, sets: e.sets.filter(Boolean) })),
        totalReps: reps.length,
        goodReps: good,
        formScore: reps.length ? Math.round((good / reps.length) * 100) : 0,
        completed: completedAll && !skippedSomething.current,
      };
      onFinish(record); // App adds points/planned and saves it to history
    },
    [coach, onFinish],
  );

  const nextExercise = useCallback(() => {
    const st = wsRef.current;
    if (st.exIndex + 1 >= workout.length) return finish(true);
    const next = workout[st.exIndex + 1];
    update({ phase: "setup", pausedFrom: null, exIndex: st.exIndex + 1, setIndex: 0, restLeft: 0 });
    coach.announce(`Next up: ${EXERCISES[next.id].name}. Get into position.`);
  }, [workout, finish, coach, update]);

  const completeSet = useCallback(() => {
    const st = wsRef.current;
    const p = workout[st.exIndex];
    coach.line("setComplete", performance.now(), "good", true);
    if (st.setIndex + 1 < p.sets) update({ ...st, phase: "rest", restLeft: p.restSeconds });
    else nextExercise();
  }, [workout, coach, update, nextExercise]);

  const skipToNext = useCallback(() => {
    const st = wsRef.current;
    const p = workout[st.exIndex];
    const setsDone = log.current[st.exIndex].sets.filter((s) => s && s.reps.length >= s.targetReps).length;
    if (setsDone < p.sets) skippedSomething.current = true;
    nextExercise();
  }, [workout, nextExercise]);

  const pause = useCallback(() => {
    const st = wsRef.current;
    if (st.phase === "paused") return;
    speaker.stop();
    update({ ...st, phase: "paused", pausedFrom: st.phase });
    coach.announce("Paused.", "info");
  }, [coach, update]);

  const resume = useCallback(() => {
    const st = wsRef.current;
    if (st.phase !== "paused") return;
    update({ ...st, phase: st.pausedFrom ?? "active", pausedFrom: null });
    coach.announce("Let's go!", "good");
  }, [coach, update]);

  const endWorkout = useCallback(() => {
    speaker.stop();
    skippedSomething.current = true;
    finish(false);
  }, [finish]);

  // ---------- posture engine ----------
  const onRep = (rep: RepResult) => {
    const st = wsRef.current;
    if (st.phase !== "active") return;
    const p = workout[st.exIndex];
    log.current[st.exIndex].sets[st.setIndex]?.reps.push({ good: rep.good, issues: rep.issues });
    const now = performance.now();
    coach.repCount(rep.repNumber);
    coach.afterRep(rep, rep.repNumber, p.reps, now);
    if (rep.repNumber >= p.reps) completeSet();
  };

  const session = usePoseSession(exercise, {
    enabled: ws.phase === "active",
    onRep,
    onIssue: (id) => coach.issue(id, performance.now()),
    onLost: () => coach.line("stepBack", performance.now(), "bad"),
  });
  sessionReset.current = session.reset;
  repsRef.current = session.reps;

  // ---------- timers ----------
  // Camera setup: start automatically once the whole body has been visible for 2 s.
  useEffect(() => {
    if (ws.phase !== "setup" || !session.visible) return;
    const t = setTimeout(() => {
      if (wsRef.current.phase === "setup") beginSet(0);
    }, 2000);
    return () => clearTimeout(t);
  }, [ws.phase, ws.exIndex, session.visible, beginSet]);

  // Rest countdown.
  useEffect(() => {
    if (ws.phase !== "rest") return;
    const t = setInterval(() => {
      const st = wsRef.current;
      if (st.phase !== "rest") return;
      const left = st.restLeft - 1;
      if (left <= 0) return beginSet(st.setIndex + 1); // announces "Set X of Y. Go!"
      if (left === 10) coach.announce("10 seconds left", "info");
      update({ ...st, restLeft: left });
    }, 1000);
    return () => clearInterval(t);
  }, [ws.phase, beginSet, coach, update]);

  // Voice setup: honour the on/off setting and pre-download numbers 1–20.
  useEffect(() => {
    speaker.enabled = loadData().settings.voiceOn;
    speaker.prefetch(NUMBER_WORDS);
    return () => speaker.stop();
  }, []);

  // ---------- voice commands ----------
  const onCommand = (cmd: Command) => {
    const st = wsRef.current;
    const p = workout[st.exIndex];
    switch (cmd) {
      case "start":
        if (st.phase === "setup") beginSet(0);
        else if (st.phase === "rest") beginSet(st.setIndex + 1);
        else if (st.phase === "paused") resume();
        break;
      case "pause":
        pause();
        break;
      case "resume":
        resume();
        break;
      case "next":
        skipToNext();
        break;
      case "skip_rest":
        if (st.phase === "rest") beginSet(st.setIndex + 1);
        break;
      case "how_many":
        coach.announce(`${repsRef.current} of ${p.reps} reps. Set ${st.setIndex + 1} of ${p.sets}.`);
        break;
      case "form_check": {
        const reps = allReps({ exercises: log.current });
        const top = commonIssues(reps)[0];
        if (!top) {
          coach.announce("Looking clean!", "good");
        } else {
          const ex = EXERCISES[log.current.find((e) => e.sets.some((s) => s?.reps.some((r) => r.issues.includes(top.id))))?.id ?? p.id];
          const tip = pick(PHRASES[modeRef.current].issues[top.id] ?? [""], `${modeRef.current}:${top.id}`);
          coach.announce(`Most common issue: ${issueLabel(ex, top.id)}. ${tip}`, "bad");
        }
        break;
      }
      case "hype_mode":
      case "roast_mode": {
        const m: CoachMode = cmd === "hype_mode" ? "hype" : "roast";
        setMode(m);
        modeRef.current = m;
        updateData((d) => ({ ...d, settings: { ...d.settings, coachMode: m } }));
        coach.announce(m === "hype" ? "Hype mode on! Let's go!" : "Roast mode on. Brace yourself.", "info");
        break;
      }
      case "end":
        endWorkout();
        break;
    }
  };
  const voice = useVoiceCommands(true, onCommand);

  // ---------- UI ----------
  const nextLabel = `${exercise.name}, set ${ws.setIndex + 2} of ${planned.sets}`;

  return (
    <CameraView onFrame={session.onFrame} className="h-dvh w-full" flipClassName="right-3 top-24">
      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 bg-gradient-to-b from-black/80 to-transparent p-3">
        <div>
          <div className="text-3xl font-black">{exercise.name}</div>
          <div className="text-xl font-bold text-neutral-300">
            Set {Math.min(ws.setIndex + 1, planned.sets)} of {planned.sets} · Exercise {ws.exIndex + 1}/{workout.length}
          </div>
        </div>
        <div className="rounded-full bg-black/60 px-4 py-2 text-base font-bold">
          {mode === "hype" ? "🔥 Hype" : "😈 Roast"}
        </div>
      </div>

      {/* cue banner */}
      <div className="absolute inset-x-0 top-40 z-10 px-4">
        <CueBanner cue={cue} />
      </div>

      {/* rep counter */}
      {ws.phase === "active" && (
        <div className="absolute bottom-48 left-4 z-10 rounded-3xl bg-black/60 px-6 py-3">
          <div className="text-8xl font-black tabular-nums">
            {session.reps}
            <span className="text-5xl text-neutral-400"> / {planned.reps}</span>
          </div>
        </div>
      )}

      {/* bottom controls */}
      {ws.phase !== "setup" && (
        <div className="absolute inset-x-0 bottom-0 z-10 space-y-3 bg-gradient-to-t from-black/90 to-transparent p-4">
          <MicControls {...voice} onPushToTalk={voice.pushToTalk} />
          <div className="grid grid-cols-3 gap-3">
            <BigButton variant="secondary" className="min-h-16 text-xl" onClick={pause}>Pause</BigButton>
            <BigButton variant="secondary" className="min-h-16 text-xl" onClick={skipToNext}>Next ⏭</BigButton>
            <BigButton variant="danger" className="min-h-16 text-xl" onClick={endWorkout}>End</BigButton>
          </div>
        </div>
      )}

      {ws.phase === "setup" && (
        <>
          <div className="absolute top-24 left-3 z-20">
            <BigButton
              variant="secondary"
              onClick={() => (allReps({ exercises: log.current }).length > 0 ? endWorkout() : onQuit())}
            >
              ✕ Quit
            </BigButton>
          </div>
          <SetupSheet exerciseName={exercise.name} hint={exercise.setupHint} visible={session.visible} onStart={() => beginSet(0)}>
            <MicControls {...voice} onPushToTalk={voice.pushToTalk} />
          </SetupSheet>
        </>
      )}
      {ws.phase === "rest" && (
        <RestOverlay secondsLeft={ws.restLeft} nextLabel={nextLabel} onSkip={() => beginSet(wsRef.current.setIndex + 1)} />
      )}
      {ws.phase === "paused" && <PausedOverlay onResume={resume} onEnd={endWorkout} />}
    </CameraView>
  );
}
