// The coach's voice. Tries ElevenLabs (through our /api/tts) and falls back to
// the browser's built-in speechSynthesis, so the app never goes silent.
//
// Priorities:
//  - "high" (rep counts): plays immediately, cutting off anything playing.
//  - "low" (form cues, encouragement): plays now if quiet, otherwise waits for
//    the current line to end. Only ONE low line waits; a newer one replaces it,
//    and anything waiting more than 2.5 s is dropped as stale.
//
// `isSpeaking` is used by the voice-command listener so the app doesn't
// "hear itself" and act on its own words.

type Priority = "high" | "low";

const STALE_MS = 2500;
const AFTER_SPEECH_GRACE_MS = 600; // mic echo can arrive a moment after audio ends

class Speaker {
  enabled = true;
  private audio: HTMLAudioElement | null = null;
  private cache = new Map<string, Promise<string | null>>(); // text → object URL (null = failed)
  private elevenLabsBroken = false;
  private failuresInARow = 0;
  private playing = false;
  private lastEndedAt = 0;
  private pending: { text: string; at: number } | null = null;
  private playToken = 0;

  /** Must be called from a tap (user gesture) so mobile browsers allow audio later. */
  unlock() {
    if (!this.audio) this.audio = new Audio();
    // A silent play() inside the tap "unlocks" this audio element on Android/iOS.
    this.audio.src = SILENT_WAV;
    this.audio.play().catch(() => {});
    window.speechSynthesis?.cancel();
  }

  get isSpeaking() {
    return this.playing || Date.now() - this.lastEndedAt < AFTER_SPEECH_GRACE_MS;
  }

  /** Download lines ahead of time (e.g. numbers 1–20) so they play instantly. */
  prefetch(lines: string[]) {
    if (!this.enabled) return;
    lines.forEach((l) => void this.fetchAudio(l));
  }

  say(text: string, priority: Priority = "low") {
    if (!this.enabled || !text) return;
    if (priority === "high" || !this.playing) {
      this.pending = null;
      void this.play(text);
    } else {
      this.pending = { text, at: Date.now() };
    }
  }

  stop() {
    this.pending = null;
    this.playToken++;
    this.audio?.pause();
    window.speechSynthesis?.cancel();
    this.finished();
  }

  private async play(text: string) {
    const token = ++this.playToken;
    this.audio?.pause();
    window.speechSynthesis?.cancel();
    this.playing = true;

    const url = await this.fetchAudio(text);
    if (token !== this.playToken) return; // something newer started while we waited

    if (url && this.audio) {
      this.audio.src = url;
      this.audio.onended = () => token === this.playToken && this.finished();
      this.audio.onerror = () => token === this.playToken && this.finished();
      try {
        await this.audio.play();
        return;
      } catch {
        /* fall through to browser voice */
      }
    }
    this.speakWithBrowser(text, token);
  }

  private speakWithBrowser(text: string, token: number) {
    const synth = window.speechSynthesis;
    if (!synth) return this.finished();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.1;
    u.onend = () => token === this.playToken && this.finished();
    u.onerror = () => token === this.playToken && this.finished();
    synth.speak(u);
  }

  private finished() {
    this.playing = false;
    this.lastEndedAt = Date.now();
    const next = this.pending;
    this.pending = null;
    if (next && Date.now() - next.at < STALE_MS) void this.play(next.text);
  }

  /** After 2 failures in a row, use the browser voice for the rest of the session. */
  private failed(): null {
    if (++this.failuresInARow >= 2) this.elevenLabsBroken = true;
    return null;
  }

  private fetchAudio(text: string): Promise<string | null> {
    if (this.elevenLabsBroken) return Promise.resolve(null);
    let p = this.cache.get(text);
    if (!p) {
      p = fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      })
        .then(async (res) => {
          if (!res.ok) {
            // Missing key (503) or no /api (404): stop trying for this session.
            if (res.status === 503 || res.status === 404) this.elevenLabsBroken = true;
            return this.failed();
          }
          this.failuresInARow = 0;
          return URL.createObjectURL(await res.blob());
        })
        .catch(() => this.failed());
      this.cache.set(text, p);
      // Don't cache failures forever: allow a retry next time.
      p.then((url) => url === null && this.cache.delete(text));
    }
    return p;
  }
}

/** A valid 0.1 s silent WAV file, built in code (used only to unlock audio). */
const SILENT_WAV = (() => {
  const samples = 800; // 0.1 s at 8 kHz, 8-bit mono
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true); view.setUint32(28, 8000, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, "data"); view.setUint32(40, samples, true);
  bytes.fill(128, 44); // 128 = silence for 8-bit audio
  return "data:audio/wav;base64," + btoa(String.fromCharCode(...bytes));
})();

/** One shared coach voice for the whole app. */
export const speaker = new Speaker();
