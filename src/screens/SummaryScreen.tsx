// Workout summary: total reps, form score, points earned, streak, a short AI coach
// summary (Hype/Roast) and one confetti burst.
import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { BigButton } from "../components/ui";
import { EXERCISES, issueLabel } from "../exercises";
import { hasInjuries } from "../../shared/plan";
import { requestSummary } from "../state/aiClient";
import { computeStreak } from "../state/progress";
import { loadData, type WorkoutRecord } from "../state/storage";
import { commonIssues } from "../state/workout";
import { PHRASES, pick } from "../voice/phrases";
import { speaker } from "../voice/speaker";

// Remembers which workouts already got confetti + the spoken line (React's dev mode runs effects twice).
const celebrated = new WeakSet<WorkoutRecord>();
const summaries = new WeakMap<WorkoutRecord, Promise<string>>();

export function SummaryScreen({ record, onHome }: { record: WorkoutRecord; onHome: () => void }) {
  const [aiText, setAiText] = useState<string | null>(null);
  const data = loadData();
  const streak = data.plan ? computeStreak(data.history, data.plan.plan, data.plan.createdAt) : 0;

  useEffect(() => {
    const { settings, profile } = loadData();
    if (record.completed && !celebrated.has(record)) {
      celebrated.add(record);
      speaker.say(pick(PHRASES[settings.coachMode].workoutComplete, `${settings.coachMode}:workoutComplete`), "high");
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.3 }, colors: ["#39ff88", "#ffffff", "#ffd60a"] });
    }
    let cancelled = false;
    if (!summaries.has(record)) {
      summaries.set(record, requestSummary(record, settings.coachMode, profile ? hasInjuries(profile) : false));
    }
    summaries.get(record)!.then((text) => {
      if (!cancelled) setAiText(text);
    });
    return () => {
      cancelled = true;
    };
  }, [record]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6 pb-12">
      <h1 className="text-4xl font-black">{record.completed ? "Workout complete! 🎉" : "Workout ended"}</h1>

      <div className="grid grid-cols-2 gap-3">
        <Stat value={record.totalReps} label="total reps" />
        <Stat
          value={record.totalReps === 0 ? "–" : `${record.formScore}%`}
          label="form score"
          good={record.totalReps === 0 ? undefined : record.formScore >= 70}
        />
        <Stat value={`+${record.points ?? 0}`} label={record.completed && record.planned ? "points (incl. +50 bonus)" : "points"} />
        <Stat value={`🔥 ${streak}`} label="day streak" />
      </div>

      <div className="rounded-2xl bg-neutral-900 p-4">
        <div className="mb-1 text-sm font-semibold tracking-widest text-neutral-400 uppercase">
          Coach says ({data.settings.coachMode === "hype" ? "🔥 Hype" : "😈 Roast"})
        </div>
        <p className="text-lg">{aiText ?? "Thinking about your workout…"}</p>
      </div>

      {record.totalReps > 0 && <h2 className="mt-2 text-xl font-bold">By exercise</h2>}
      {record.exercises
        .filter((e) => e.sets.some((s) => s.reps.length > 0))
        .map((e) => {
          const ex = EXERCISES[e.id];
          const reps = e.sets.flatMap((s) => s.reps);
          const good = reps.filter((r) => r.good).length;
          const top = commonIssues(reps)[0];
          return (
            <div key={e.id} className="rounded-2xl bg-neutral-900 p-4">
              <div className="flex justify-between text-lg font-bold">
                <span>{ex.name}</span>
                <span className="tabular-nums">
                  {good}/{reps.length} clean reps
                </span>
              </div>
              <div className="mt-1 text-neutral-400">
                {top ? `Most common mistake: ${issueLabel(ex, top.id)} (${top.count}×)` : "No form issues. Nice!"}
              </div>
            </div>
          );
        })}

      <BigButton className="mt-4 text-xl" onClick={onHome}>Done</BigButton>
    </div>
  );
}

function Stat({ value, label, good }: { value: string | number; label: string; good?: boolean }) {
  return (
    <div className="rounded-2xl bg-neutral-900 p-4">
      <div className={`text-4xl font-black tabular-nums ${good === undefined ? "" : good ? "text-accent" : "text-bad"}`}>
        {value}
      </div>
      <div className="text-sm text-neutral-400">{label}</div>
    </div>
  );
}
