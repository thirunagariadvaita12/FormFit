// Onboarding: shown once after the disclaimer, and again from Settings → "Edit my profile".
// "Generate my plan" calls /api/plan (Claude) and shows a loading state.
import { useState, type ReactNode } from "react";
import { BigButton } from "../components/ui";
import type { CoachMode, Profile } from "../../shared/plan";
import { requestPlan } from "../state/aiClient";
import { loadData, updateData } from "../state/storage";

const DEFAULT_PROFILE: Profile = {
  name: "",
  ageRange: "18-24",
  experience: "beginner",
  goal: "general",
  daysPerWeek: 3,
  minutesPerSession: 30,
  equipment: "none",
  injuries: "",
};

export function OnboardingScreen({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const stored = loadData();
  const [p, setP] = useState<Profile>(stored.profile ?? DEFAULT_PROFILE);
  const [mode, setMode] = useState<CoachMode>(stored.settings.coachMode);
  const [loading, setLoading] = useState(false);
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setP((prev) => ({ ...prev, [key]: value }));

  const generate = async () => {
    setLoading(true);
    const profile = { ...p, name: p.name.trim().slice(0, 40), injuries: p.injuries.trim().slice(0, 300) };
    const { plan, source } = await requestPlan(profile);
    updateData((d) => ({
      ...d,
      profile,
      plan: { plan, source, createdAt: new Date().toISOString() },
      settings: { ...d.settings, coachMode: mode },
    }));
    onDone();
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="h-16 w-16 rounded-full border-8 border-neutral-800 border-t-accent" style={{ animation: "spin 1s linear infinite" }} />
        <div className="text-2xl font-bold">Building your plan…</div>
        <div className="text-neutral-400">This takes a few seconds.</div>
        <style>{"@keyframes spin { to { transform: rotate(360deg) } }"}</style>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-6 pb-12">
      <div>
        <h1 className="text-4xl font-black">Let’s set you up</h1>
        <p className="mt-1 text-neutral-400">A few questions so your plan fits you.</p>
      </div>

      <Field label="Name (optional)">
        <input
          value={p.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={40}
          placeholder="What should the coach call you?"
          className="min-h-14 w-full rounded-2xl bg-neutral-900 px-4 text-lg outline-none focus:ring-2 focus:ring-accent"
        />
      </Field>

      <Choice label="Age range" value={p.ageRange} onChange={(v) => set("ageRange", v)}
        options={[["18-24", "18–24"], ["25-34", "25–34"], ["35+", "35+"]]} />

      <Choice label="Experience" value={p.experience} onChange={(v) => set("experience", v)}
        options={[["beginner", "Complete beginner"], ["some", "Some experience"]]} />

      <Choice label="Goal" value={p.goal} onChange={(v) => set("goal", v)} cols={2}
        options={[["strength", "Build strength"], ["muscle", "Build muscle"], ["general", "General fitness"], ["habit", "Build a habit"]]} />

      <Choice label="Days per week" value={p.daysPerWeek} onChange={(v) => set("daysPerWeek", v)} cols={4}
        options={[[2, "2"], [3, "3"], [4, "4"], [5, "5"]]} />

      <Choice label="Minutes per session" value={p.minutesPerSession} onChange={(v) => set("minutesPerSession", v)}
        options={[[15, "15"], [30, "30"], [45, "45"]]} />

      <Choice label="Equipment" value={p.equipment} onChange={(v) => set("equipment", v)}
        options={[["none", "None"], ["dumbbells", "Dumbbells"]]} />

      <Field label="Any injuries or limitations? (optional)">
        <textarea
          value={p.injuries}
          onChange={(e) => set("injuries", e.target.value)}
          maxLength={300}
          rows={2}
          placeholder="e.g. sore left knee"
          className="w-full rounded-2xl bg-neutral-900 p-4 text-lg outline-none focus:ring-2 focus:ring-accent"
        />
        {p.injuries.trim() && (
          <p className="mt-2 text-sm text-neutral-400">We’ll keep your plan extra gentle. Please check with a doctor or physio too.</p>
        )}
      </Field>

      <Choice label="Coach personality" value={mode} onChange={setMode}
        options={[["hype", "🔥 Hype"], ["roast", "😈 Roast"]]} />
      <p className="-mt-4 text-sm text-neutral-400">
        {mode === "hype" ? "All energy and encouragement." : "Playful teasing about your effort and form. Never personal."}
      </p>

      <BigButton className="min-h-16 text-xl" onClick={generate}>Generate my plan</BigButton>
      {onCancel && <BigButton variant="secondary" onClick={onCancel}>Cancel</BigButton>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-2 text-lg font-bold">{label}</div>
      {children}
    </label>
  );
}

function Choice<T extends string | number>(props: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
  cols?: number;
}) {
  const cols = props.cols ?? props.options.length;
  return (
    <div>
      <div className="mb-2 text-lg font-bold">{props.label}</div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {props.options.map(([v, text]) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => props.onChange(v)}
            className={`min-h-14 rounded-2xl px-2 text-base font-bold ${
              props.value === v ? "bg-accent text-black" : "bg-neutral-900 text-white"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
