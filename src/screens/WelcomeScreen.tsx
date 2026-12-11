// First launch: app name, pitch, privacy note and the disclaimer the user must accept.
import { BigButton } from "../components/ui";

export function WelcomeScreen({ onAccept }: { onAccept: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <h1 className="text-6xl font-black">
        Form<span className="text-accent">Fit</span>
      </h1>
      <p className="text-2xl font-bold">Your AI gym coach. Prop your phone up, train, and get real-time form feedback.</p>

      <div className="rounded-2xl bg-neutral-900 p-4 text-lg">
        🔒 <b>Your privacy:</b> all camera video is processed on this device. Video and images are never uploaded or
        saved anywhere.
      </div>

      <div className="rounded-2xl border border-neutral-700 p-4 text-neutral-300">
        <b className="text-white">Please read:</b> FormFit is a student project and not a substitute for a certified
        trainer or medical advice. Stop if you feel pain. Check with a doctor before starting a new exercise program if
        you have any injuries or health conditions.
      </div>

      <BigButton className="min-h-16 text-xl" onClick={onAccept}>
        I understand
      </BigButton>
    </div>
  );
}
