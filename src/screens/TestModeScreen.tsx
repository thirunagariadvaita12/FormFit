// Test Mode: for the accuracy study (10 good + 10 bad reps per exercise).
// The app labels each rep; the tester taps what ACTUALLY happened. Results are
// saved to localStorage (so a refresh doesn't lose them) and exported as CSV.
import { useState } from "react";
import { CameraView } from "../components/CameraView";
import { BigButton, CueBanner, VisibilityPill } from "../components/ui";
import { EXERCISES, EXERCISE_LIST, issueLabel } from "../exercises";
import type { ExerciseId } from "../exercises/types";
import { usePoseSession } from "../pose/usePoseSession";
import type { RepResult } from "../pose/RepCounter";
import { loadData, updateData, type TestRow, type TrueLabel } from "../state/storage";
import { downloadCsv, isMatch, tally } from "../state/testStats";

export function TestModeScreen({ onBack }: { onBack: () => void }) {
  const [exerciseId, setExerciseId] = useState<ExerciseId>("squat");
  const [rows, setRows] = useState<TestRow[]>(() => loadData().testResults);
  const [confirmClear, setConfirmClear] = useState(false);

  const save = (fn: (rows: TestRow[]) => TestRow[]) => {
    const next = updateData((d) => ({ ...d, testResults: fn(d.testResults) }));
    setRows(next.testResults);
  };

  const exRows = rows.filter((r) => r.exercise === exerciseId);
  const counted = exRows.filter((r) => r.appLabel !== "not_counted");
  // Big buttons label the OLDEST unlabelled rep, so a slow tester can catch up.
  const pending = counted.find((r) => r.trueLabel === null) ?? null;
  const latest = counted[counted.length - 1] ?? null;
  const t = tally(exRows);

  const label = (id: string, trueLabel: TrueLabel) =>
    save((all) => all.map((r) => (r.id === id ? { ...r, trueLabel } : r)));

  const addMissed = () =>
    save((all) => [
      ...all,
      {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        exercise: exerciseId,
        repNumber: null,
        appLabel: "not_counted",
        issues: [],
        trueLabel: "missed",
      },
    ]);

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex items-center gap-2 overflow-x-auto bg-neutral-900 p-2">
        <BigButton variant="secondary" onClick={onBack}>←</BigButton>
        {EXERCISE_LIST.map((ex) => (
          <BigButton
            key={ex.id}
            variant={ex.id === exerciseId ? "primary" : "secondary"}
            onClick={() => setExerciseId(ex.id)}
            className="whitespace-nowrap"
          >
            {ex.name}
          </BigButton>
        ))}
      </div>

      {/* key= remounts the session so rep numbers restart when switching exercise */}
      <TestCamera
        key={exerciseId}
        exerciseId={exerciseId}
        onRep={(rep) =>
          save((all) => [
            ...all,
            {
              id: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              exercise: exerciseId,
              repNumber: rep.repNumber,
              appLabel: rep.good ? "good" : "issue",
              issues: rep.issues.map((i) => issueLabel(EXERCISES[exerciseId], i)),
              trueLabel: null,
            },
          ])
        }
      />

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        <div className="rounded-2xl bg-neutral-900 p-4">
          {pending ? (
            <>
              <div className="text-sm text-neutral-400">Label rep #{pending.repNumber}. The app said:</div>
              <div className={`text-2xl font-extrabold ${pending.appLabel === "good" ? "text-accent" : "text-bad"}`}>
                {pending.appLabel === "good" ? "Good ✓" : `Issue: ${pending.issues.join(", ")}`}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <BigButton variant="good" className="min-h-20 text-xl" onClick={() => label(pending.id, "good")}>
                  Actually good
                </BigButton>
                <BigButton variant="danger" className="min-h-20 text-xl" onClick={() => label(pending.id, "bad")}>
                  Actually bad
                </BigButton>
              </div>
            </>
          ) : (
            <div className="text-lg text-neutral-300">Do a rep. Each counted rep will appear here to label.</div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <BigButton variant="secondary" onClick={addMissed}>Rep not counted</BigButton>
            <BigButton variant="secondary" disabled={!latest} onClick={() => latest && label(latest.id, "fake")}>
              Counted a fake rep
            </BigButton>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <Stat label="Detected" value={t.detected} />
          <Stat label="Matched" value={`${t.matched}/${t.labelled}`} />
          <Stat label="Accuracy" value={t.accuracy === null ? "–" : `${t.accuracy}%`} />
          <Stat label="False +" value={t.falsePositives} hint="said bad, was good" />
          <Stat label="False −" value={t.falseNegatives} hint="said good, was bad" />
          <Stat label="Missed" value={t.missed} />
          <Stat label="Extra" value={t.extra} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <BigButton onClick={() => downloadCsv(rows)} disabled={rows.length === 0}>
            Export CSV (all)
          </BigButton>
          <BigButton
            variant={confirmClear ? "danger" : "secondary"}
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true);
              save((all) => all.filter((r) => r.exercise !== exerciseId));
              setConfirmClear(false);
            }}
          >
            {confirmClear ? `Tap again to clear ${EXERCISES[exerciseId].name}` : "Clear this exercise"}
          </BigButton>
        </div>

        <ul className="space-y-1 text-sm">
          {[...exRows].reverse().map((r) => {
            const m = isMatch(r);
            return (
              <li key={r.id} className="flex justify-between rounded-lg bg-neutral-900 px-3 py-2">
                <span>
                  {r.repNumber ? `#${r.repNumber}` : "—"} app: {r.appLabel === "not_counted" ? "not counted" : r.appLabel}
                  {r.issues.length > 0 && ` (${r.issues.join(", ")})`}
                </span>
                <span className={m === null ? "text-neutral-500" : m ? "text-accent" : "text-bad"}>
                  {r.trueLabel ?? "unlabelled"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function TestCamera({ exerciseId, onRep }: { exerciseId: ExerciseId; onRep: (rep: RepResult) => void }) {
  const s = usePoseSession(EXERCISES[exerciseId], { onRep });
  return (
    <CameraView onFrame={s.onFrame} className="h-[42dvh] w-full shrink-0">
      <div className="absolute top-2 left-2 z-10 flex items-center gap-2">
        <div className="rounded-2xl bg-black/70 px-4 py-1 text-5xl font-black tabular-nums">{s.reps}</div>
        <VisibilityPill visible={s.visible} />
      </div>
      <div className="absolute inset-x-2 bottom-20 z-10">
        <CueBanner cue={s.cue} />
      </div>
    </CameraView>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl bg-neutral-900 p-2" title={hint}>
      <div className="text-2xl font-extrabold tabular-nums">{value}</div>
      <div className="text-xs text-neutral-400">{label}</div>
    </div>
  );
}
