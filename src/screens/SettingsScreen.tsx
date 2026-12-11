// Settings: coach mode, voice on/off, Test Mode toggle, edit profile, reset all data.
import { useState } from "react";
import { BigButton } from "../components/ui";
import { loadData, resetAllData, updateData, type Settings } from "../state/storage";

export function SettingsScreen(props: { onBack: () => void; onEditProfile: () => void; onReset: () => void }) {
  const [settings, setSettings] = useState<Settings>(() => loadData().settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const change = (patch: Partial<Settings>) => {
    setSettings(updateData((d) => ({ ...d, settings: { ...d.settings, ...patch } })).settings);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 p-6 pb-12">
      <div className="flex items-center gap-3">
        <BigButton variant="secondary" onClick={props.onBack}>←</BigButton>
        <h1 className="text-3xl font-black">Settings</h1>
      </div>

      <section>
        <div className="mb-2 text-lg font-bold">Coach personality</div>
        <div className="grid grid-cols-2 gap-3">
          <BigButton variant={settings.coachMode === "hype" ? "primary" : "secondary"} onClick={() => change({ coachMode: "hype" })}>
            🔥 Hype
          </BigButton>
          <BigButton variant={settings.coachMode === "roast" ? "primary" : "secondary"} onClick={() => change({ coachMode: "roast" })}>
            😈 Roast
          </BigButton>
        </div>
      </section>

      <Toggle label="Coach voice" hint="Speak cues out loud (text cues always show)" on={settings.voiceOn} onChange={(v) => change({ voiceOn: v })} />
      <Toggle label="Test Mode" hint="Show accuracy testing and quick-test tools on Home" on={settings.testMode} onChange={(v) => change({ testMode: v })} />

      <BigButton variant="secondary" onClick={props.onEditProfile}>✏️ Edit my profile (makes a new plan)</BigButton>

      <BigButton
        variant={confirmReset ? "danger" : "secondary"}
        className="mt-6"
        onClick={() => {
          if (!confirmReset) return setConfirmReset(true);
          resetAllData();
          props.onReset();
        }}
      >
        {confirmReset ? "Tap again to delete EVERYTHING" : "🗑 Reset all data"}
      </BigButton>
      {confirmReset && (
        <p className="-mt-3 text-sm text-neutral-400">This deletes your profile, plan, workouts, points and test results.</p>
      )}
    </div>
  );
}

function Toggle(props: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => props.onChange(!props.on)}
      className="flex min-h-16 items-center justify-between gap-4 rounded-2xl bg-neutral-900 px-4 py-3 text-left"
      role="switch"
      aria-checked={props.on}
    >
      <span>
        <span className="block text-lg font-bold">{props.label}</span>
        <span className="block text-sm text-neutral-400">{props.hint}</span>
      </span>
      <span className={`flex h-9 w-16 shrink-0 items-center rounded-full p-1 ${props.on ? "justify-end bg-accent" : "justify-start bg-neutral-700"}`}>
        <span className="h-7 w-7 rounded-full bg-white" />
      </span>
    </button>
  );
}
