// Home dashboard: today's workout (or rest day), Start button, streak, points,
// level progress and the last 5 workouts. If the mic was already allowed,
// saying "start" here begins today's workout.
import { useEffect, useState } from "react";
import { BigButton } from "../components/ui";
import { EXERCISES, EXERCISE_LIST } from "../exercises";
import type { ExerciseConfig } from "../exercises/types";
import { dayNameOf, type Profile } from "../../shared/plan";
import { completedPlannedToday, computeStreak, levelInfo, totalPoints } from "../state/progress";
import { loadData, type SavedPlan, type StoredData } from "../state/storage";
import { QUICK_TEST_WORKOUT, type PlannedExercise } from "../state/workout";
import { speaker } from "../voice/speaker";
import { useVoiceCommands } from "../voice/useVoiceCommands";

interface Props {
  onStart: (workout: PlannedExercise[], planned: boolean) => void;
  onPlan: () => void;
  onSettings: () => void;
  onPractice: (ex: ExerciseConfig) => void;
  onTestMode: () => void;
}

export function HomeScreen(props: Props) {
  const data = loadData();
  if (!data.profile || !data.plan) return null; // App routes to onboarding in this case
  return <Dashboard {...props} data={{ ...data, profile: data.profile, plan: data.plan }} />;
}

function Dashboard(props: Props & { data: StoredData & { profile: Profile; plan: SavedPlan } }) {
  const { profile, plan: saved, history, settings } = props.data;

  const now = new Date();
  const today = saved.plan.days.find((d) => d.day === dayNameOf(now));
  const isWorkoutDay = today?.type === "workout" && today.exercises.length > 0;
  const doneToday = completedPlannedToday(history, now);
  const points = totalPoints(history);
  const lvl = levelInfo(points);
  const streak = computeStreak(history, saved.plan, saved.createdAt, now);
  const recent = [...history].reverse().slice(0, 5);

  // A rest day can still have a bonus workout: use the first workout day's exercises.
  const firstWorkout = saved.plan.days.find((d) => d.type === "workout")?.exercises ?? [];
  const startWorkout = (exercises: typeof firstWorkout, planned: boolean) => {
    speaker.unlock(); // this tap lets the coach's voice play on phones
    props.onStart(exercises.map((e) => ({ ...e })), planned);
  };

  // Voice "start" on Home, only if the mic was already allowed (no surprise permission popup).
  const [micAllowed, setMicAllowed] = useState(false);
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((s) => setMicAllowed(s.state === "granted"))
      .catch(() => {});
  }, []);
  useVoiceCommands(micAllowed && isWorkoutDay && !doneToday, (cmd) => {
    if (cmd === "start" && today) startWorkout(today.exercises, true);
  });

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6 pb-12">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-black">
          {profile.name ? `Hey ${profile.name}` : "Form"}
          {!profile.name && <span className="text-accent">Fit</span>}
        </h1>
        <BigButton variant="secondary" onClick={props.onSettings} aria-label="Settings">⚙️</BigButton>
      </div>

      {/* streak / points / level */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-neutral-900 p-4">
          <div className="text-4xl font-black">🔥 {streak}</div>
          <div className="text-neutral-400">day streak</div>
        </div>
        <div className="rounded-2xl bg-neutral-900 p-4">
          <div className="text-4xl font-black tabular-nums">{points}</div>
          <div className="text-neutral-400">points</div>
        </div>
      </div>
      <div className="rounded-2xl bg-neutral-900 p-4">
        <div className="flex justify-between font-bold">
          <span>Level {lvl.level}</span>
          <span className="text-neutral-400">{lvl.toNext} pts to level {lvl.level + 1}</span>
        </div>
        <div className="mt-2 h-4 overflow-hidden rounded-full bg-neutral-800">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(lvl.progress * 100)}%` }} />
        </div>
      </div>

      {/* today */}
      <div className="rounded-2xl bg-neutral-900 p-5">
        <div className="text-sm font-semibold tracking-widest text-neutral-400 uppercase">Today · {dayNameOf(now)}</div>
        {isWorkoutDay ? (
          <>
            <ul className="mt-2 space-y-1 text-lg">
              {today.exercises.map((e) => (
                <li key={e.id} className="flex justify-between">
                  <span className="font-bold">{EXERCISES[e.id].name}</span>
                  <span className="text-neutral-300 tabular-nums">
                    {e.sets} × {e.reps}
                  </span>
                </li>
              ))}
            </ul>
            {doneToday ? (
              <div className="mt-4 rounded-2xl bg-accent/15 p-4 text-center text-lg font-bold text-accent">
                ✅ Done for today. Nice work!
              </div>
            ) : (
              <>
                <BigButton className="mt-4 min-h-20 w-full text-2xl" onClick={() => startWorkout(today.exercises, true)}>
                  Start Workout
                </BigButton>
                <p className="mt-2 text-center text-neutral-400">
                  {micAllowed ? "Say “start” to begin" : "Tap Start, then say “start” when you’re in position"}
                </p>
              </>
            )}
          </>
        ) : (
          <>
            <div className="mt-2 text-3xl font-black">Rest day 😴</div>
            <p className="mt-1 text-neutral-400">Recovery is part of training. See you next workout!</p>
            <BigButton variant="secondary" className="mt-4 w-full" onClick={() => startWorkout(firstWorkout, false)}>
              Do a bonus workout anyway
            </BigButton>
          </>
        )}
      </div>

      <BigButton variant="secondary" onClick={props.onPlan}>📅 This week’s plan</BigButton>

      {/* recent workouts */}
      <h2 className="mt-2 text-xl font-bold">Recent workouts</h2>
      {recent.length === 0 ? (
        <p className="text-neutral-400">No workouts yet. Your first one is waiting!</p>
      ) : (
        <ul className="space-y-2">
          {recent.map((r) => (
            <li key={r.date} className="flex items-center justify-between rounded-2xl bg-neutral-900 px-4 py-3">
              <div>
                <div className="font-bold">
                  {new Date(r.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                </div>
                <div className="text-sm text-neutral-400">
                  {r.totalReps} reps · {r.completed ? "completed" : "ended early"}
                </div>
              </div>
              <div className="text-right">
                <div className={`text-xl font-black ${r.totalReps === 0 ? "text-neutral-500" : r.formScore >= 70 ? "text-accent" : "text-bad"}`}>
                  {r.totalReps === 0 ? "–" : `${r.formScore}%`}
                </div>
                <div className="text-sm text-neutral-400">+{r.points ?? 0} pts</div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* developer tools, only when Test Mode is on in Settings */}
      {settings.testMode && (
        <div className="mt-4 space-y-3 rounded-2xl border border-dashed border-neutral-700 p-4">
          <div className="font-bold">🧪 Test tools</div>
          <BigButton variant="secondary" className="w-full" onClick={props.onTestMode}>Test Mode (accuracy testing)</BigButton>
          <BigButton variant="secondary" className="w-full" onClick={() => startWorkout(QUICK_TEST_WORKOUT.map((e) => ({ ...e, note: "" })), false)}>
            ⚡ Quick test workout
          </BigButton>
          <div className="grid grid-cols-3 gap-2">
            {EXERCISE_LIST.map((ex) => (
              <BigButton key={ex.id} variant="secondary" className="px-2 text-sm" onClick={() => props.onPractice(ex)}>
                {ex.name}
              </BigButton>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
