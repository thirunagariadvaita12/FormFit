// Small shared UI pieces: big buttons, cue banner, visibility pill.
import { useEffect, useState, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "good";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-black",
  good: "bg-accent text-black",
  secondary: "bg-neutral-800 text-white",
  danger: "bg-bad text-white",
};

/** Big touch target (min 56 px tall) for sweaty hands. */
export function BigButton({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`min-h-14 rounded-2xl px-5 text-lg font-bold active:scale-[0.98] disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    />
  );
}

/** Shows the latest coach cue for a few seconds. */
export interface CueInfo {
  text: string;
  at: number;
  bad?: boolean;
  tone?: "good" | "bad" | "info";
}

export function CueBanner({ cue }: { cue: CueInfo | null }) {
  const [shown, setShown] = useState(cue);
  useEffect(() => {
    setShown(cue);
    if (!cue) return;
    const t = setTimeout(() => setShown(null), 4000);
    return () => clearTimeout(t);
  }, [cue]);
  if (!shown) return null;
  return (
    <div
      className={`rounded-2xl px-5 py-4 text-center text-2xl font-extrabold sm:text-4xl ${
        shown.bad || shown.tone === "bad"
          ? "bg-bad text-white"
          : shown.tone === "info"
            ? "bg-white text-black"
            : "bg-accent text-black"
      }`}
    >
      {shown.text}
    </div>
  );
}

export function VisibilityPill({ visible }: { visible: boolean }) {
  return (
    <div
      className={`rounded-full px-4 py-2 text-base font-bold ${visible ? "bg-accent text-black" : "bg-bad text-white"}`}
    >
      {visible ? "Full body visible" : "Can't see full body"}
    </div>
  );
}
