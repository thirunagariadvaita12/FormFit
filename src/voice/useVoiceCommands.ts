// Always-on listening during a workout, using the browser's free Web Speech API.
//  - continuous mode, restarts itself whenever the browser stops it
//  - ignores anything heard while the coach is talking (so it can't hear itself)
//  - pushToTalk(): manual fallback that (re)starts listening on a tap
// Note: SpeechRecognition isn't in TypeScript's built-in types, hence the small
// declarations below.
import { useCallback, useEffect, useRef, useState } from "react";
import { parseCommand, type Command } from "./commands";
import { speaker } from "./speaker";

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getRecognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const voiceSupported = typeof window !== "undefined" && getRecognitionCtor() !== null;

export function useVoiceCommands(enabled: boolean, onCommand: (cmd: Command, heard: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastHeard, setLastHeard] = useState("");
  const recRef = useRef<Recognition | null>(null);
  const wantOn = useRef(false);
  const restartTimes = useRef<number[]>([]);
  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;

  const startRecognition = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    recRef.current?.abort();

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";

    rec.onresult = (e) => {
      if (speaker.isSpeaking) return; // probably the coach's own voice
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r.isFinal) continue;
        const heard = r[0].transcript;
        setLastHeard(heard);
        const cmd = parseCommand(heard);
        if (cmd) onCommandRef.current(cmd, heard);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wantOn.current = false;
        setError("Microphone blocked. Allow mic access, or use the buttons.");
      }
      // "no-speech" and "aborted" are normal; onend will restart us.
    };
    rec.onend = () => {
      setListening(false);
      if (!wantOn.current) return;
      // Browsers stop recognition every so often; restart, but back off if it
      // keeps dying instantly (otherwise Android can get stuck in a beep loop).
      const now = Date.now();
      restartTimes.current = [...restartTimes.current.filter((t) => now - t < 10_000), now];
      if (restartTimes.current.length > 6) {
        wantOn.current = false;
        setError("Voice stopped. Tap the mic to listen again.");
        return;
      }
      setTimeout(() => wantOn.current && startRecognition(), 300);
    };

    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
      setError(null);
    } catch {
      /* already started */
    }
  }, []);

  useEffect(() => {
    if (!enabled || !voiceSupported) return;
    wantOn.current = true;
    startRecognition();
    return () => {
      wantOn.current = false;
      recRef.current?.abort();
      recRef.current = null;
      setListening(false);
    };
  }, [enabled, startRecognition]);

  /** Fallback button: restarts listening (e.g. after errors or the browser giving up). */
  const pushToTalk = useCallback(() => {
    if (!voiceSupported) return;
    restartTimes.current = [];
    wantOn.current = true;
    startRecognition();
  }, [startRecognition]);

  return { supported: voiceSupported, listening, error, lastHeard, pushToTalk };
}
