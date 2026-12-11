// Pieces of the workout screen that sit on top of the camera:
// camera-setup sheet (with placement diagram), rest timer, paused card, mic controls.
import type { ReactNode } from "react";
import { BigButton, VisibilityPill } from "./ui";

/** Simple drawing: phone on the left, person side-on 2–3 m away. */
export function SetupDiagram() {
  return (
    <svg viewBox="0 0 320 130" className="h-32 w-full" aria-label="Phone placed 2 to 3 metres away, side-on view">
      {/* floor */}
      <line x1="10" y1="108" x2="310" y2="108" stroke="#525252" strokeWidth="2" />
      {/* phone on a stand */}
      <rect x="30" y="44" width="22" height="38" rx="4" fill="none" stroke="#39ff88" strokeWidth="3" />
      <line x1="41" y1="82" x2="41" y2="108" stroke="#a3a3a3" strokeWidth="3" />
      <line x1="30" y1="108" x2="52" y2="108" stroke="#a3a3a3" strokeWidth="3" />
      {/* distance arrow */}
      <line x1="64" y1="64" x2="210" y2="64" stroke="#a3a3a3" strokeWidth="2" strokeDasharray="6 5" />
      <polygon points="210,58 222,64 210,70" fill="#a3a3a3" />
      <text x="140" y="54" textAnchor="middle" fill="#e5e5e5" fontSize="16" fontWeight="700">2–3 m</text>
      {/* side-on stick figure */}
      <circle cx="260" cy="26" r="9" fill="none" stroke="#e5e5e5" strokeWidth="3" />
      <line x1="260" y1="35" x2="260" y2="72" stroke="#e5e5e5" strokeWidth="3" />
      <line x1="260" y1="45" x2="272" y2="64" stroke="#e5e5e5" strokeWidth="3" />
      <line x1="260" y1="72" x2="254" y2="108" stroke="#e5e5e5" strokeWidth="3" />
      <line x1="260" y1="72" x2="266" y2="108" stroke="#e5e5e5" strokeWidth="3" />
      <text x="260" y="122" textAnchor="middle" fill="#a3a3a3" fontSize="11">side-on, whole body</text>
    </svg>
  );
}

export function SetupSheet(props: {
  exerciseName: string;
  hint: string;
  visible: boolean;
  onStart: () => void;
  children?: ReactNode; // mic controls
}) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-20 space-y-3 rounded-t-3xl bg-neutral-950/90 p-5">
      <div className="text-sm font-semibold tracking-widest text-neutral-400 uppercase">Up next</div>
      <div className="text-3xl font-black">{props.exerciseName}</div>
      <SetupDiagram />
      <p className="text-lg text-neutral-300">{props.hint}</p>
      <div className="flex flex-wrap items-center gap-3">
        <VisibilityPill visible={props.visible} />
        <span className="text-neutral-400">
          {props.visible ? "Hold still… starting in 2 s" : "Say “start” or tap Start"}
        </span>
      </div>
      {props.children}
      <BigButton className="w-full text-xl" onClick={props.onStart}>
        Start
      </BigButton>
    </div>
  );
}

export function RestOverlay(props: { secondsLeft: number; nextLabel: string; onSkip: () => void }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/80 p-6 text-center">
      <div className="text-2xl font-bold text-neutral-300">Rest</div>
      <div className="text-[9rem] leading-none font-black tabular-nums">{props.secondsLeft}</div>
      <div className="text-xl text-neutral-300">Next: {props.nextLabel}</div>
      <BigButton className="w-64 text-xl" onClick={props.onSkip}>
        Skip rest
      </BigButton>
      <div className="text-neutral-500">or say “skip rest”</div>
    </div>
  );
}

export function PausedOverlay(props: { onResume: () => void; onEnd: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-black/85 p-6 text-center">
      <div className="text-6xl font-black">Paused</div>
      <div className="text-lg text-neutral-400">Say “resume” to keep going</div>
      <BigButton className="w-64 text-xl" onClick={props.onResume}>Resume</BigButton>
      <BigButton variant="danger" className="w-64 text-xl" onClick={props.onEnd}>End workout</BigButton>
    </div>
  );
}

/** Mic status dot + the big push-to-talk fallback button. */
export function MicControls(props: {
  supported: boolean;
  listening: boolean;
  error: string | null;
  lastHeard: string;
  onPushToTalk: () => void;
}) {
  if (!props.supported) {
    return (
      <div className="rounded-2xl bg-black/70 px-4 py-2 text-sm text-neutral-300">
        Voice commands aren’t supported in this browser. Use Chrome, or the buttons.
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={props.onPushToTalk}
        className={`flex h-16 min-w-16 items-center justify-center gap-2 rounded-full px-5 text-lg font-bold ${
          props.listening ? "bg-accent text-black" : "bg-neutral-800 text-white"
        }`}
        aria-label="Tap to talk"
      >
        <span className={`h-3 w-3 rounded-full ${props.listening ? "bg-black" : "bg-bad"}`} />
        🎤 {props.listening ? "Listening" : "Tap to talk"}
      </button>
      <div className="max-w-48 truncate text-sm text-neutral-300">
        {props.error ?? (props.lastHeard ? `Heard: “${props.lastHeard}”` : "")}
      </div>
    </div>
  );
}
