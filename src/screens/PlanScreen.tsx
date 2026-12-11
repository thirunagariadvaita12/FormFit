// Weekly plan: 7 days with exercises, sets and reps. Today is highlighted.
import { BigButton } from "../components/ui";
import { EXERCISES } from "../exercises";
import { dayNameOf } from "../../shared/plan";
import { loadData } from "../state/storage";

export function PlanScreen({ onBack }: { onBack: () => void }) {
  const saved = loadData().plan;
  if (!saved) return null;
  const { plan, source } = saved;
  const today = dayNameOf(new Date());

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6 pb-12">
      <div className="flex items-center gap-3">
        <BigButton variant="secondary" onClick={onBack}>←</BigButton>
        <h1 className="text-3xl font-black">This week</h1>
      </div>

      <p className="text-lg text-neutral-300">{plan.weekSummary}</p>
      {source === "fallback" && (
        <p className="text-sm text-neutral-500">Using FormFit’s built-in starter plan (AI plan wasn’t available).</p>
      )}

      {plan.days.map((d) => (
        <div
          key={d.day}
          className={`rounded-2xl p-4 ${d.day === today ? "bg-neutral-800 ring-2 ring-accent" : "bg-neutral-900"}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xl font-black">{d.day}</span>
            <span className={`text-sm font-bold ${d.type === "workout" ? "text-accent" : "text-neutral-500"}`}>
              {d.day === today ? "TODAY · " : ""}
              {d.type === "workout" ? "WORKOUT" : "REST"}
            </span>
          </div>
          {d.exercises.map((e) => (
            <div key={e.id} className="mt-2">
              <div className="flex justify-between text-lg">
                <span className="font-bold">{EXERCISES[e.id].name}</span>
                <span className="tabular-nums text-neutral-300">
                  {e.sets} × {e.reps} · {e.restSeconds}s rest
                </span>
              </div>
              {e.note && <div className="text-sm text-neutral-400">{e.note}</div>}
            </div>
          ))}
        </div>
      ))}

      <div className="rounded-2xl border border-neutral-700 p-4 text-neutral-300">⚠️ {plan.safetyNote}</div>
    </div>
  );
}
