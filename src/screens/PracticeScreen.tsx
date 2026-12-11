// Day 1 practice screen: camera + skeleton + live rep counter + text cues for one exercise.
// (Day 2 replaces this with the full workout flow: sets, rest timer, voice.)
import { CameraView } from "../components/CameraView";
import { BigButton, CueBanner, VisibilityPill } from "../components/ui";
import { issueLabel } from "../exercises";
import type { ExerciseConfig } from "../exercises/types";
import { usePoseSession } from "../pose/usePoseSession";

export function PracticeScreen({ exercise, onBack }: { exercise: ExerciseConfig; onBack: () => void }) {
  const s = usePoseSession(exercise);

  return (
    <CameraView onFrame={s.onFrame} className="h-dvh w-full">
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent p-3">
        <BigButton variant="secondary" onClick={onBack}>← Back</BigButton>
        <div className="text-2xl font-extrabold">{exercise.name}</div>
        <VisibilityPill visible={s.visible} />
      </div>

      <div className="absolute inset-x-0 top-24 z-10 px-4">
        <CueBanner cue={s.cue} />
      </div>

      <div className="absolute bottom-20 left-4 z-10 rounded-3xl bg-black/60 px-6 py-4">
        <div className="text-sm font-semibold tracking-widest text-neutral-300 uppercase">Reps</div>
        <div className="text-7xl font-black tabular-nums sm:text-8xl">{s.reps}</div>
        {s.lastRep && (
          <div className={`mt-1 text-lg font-bold ${s.lastRep.good ? "text-accent" : "text-bad"}`}>
            Last rep:{" "}
            {s.lastRep.good ? "good ✓" : s.lastRep.issues.map((i) => issueLabel(exercise, i)).join(", ")}
          </div>
        )}
        <BigButton variant="secondary" className="mt-3" onClick={s.reset}>Reset count</BigButton>
      </div>
    </CameraView>
  );
}
