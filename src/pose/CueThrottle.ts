// Decides whether a cue is allowed out right now, so the coach isn't annoying.
//  - at most one cue every 3 s
//  - the same cue never repeats within 8 s
//  - "high" priority cues (rep counts) always go out and don't use up the 3 s gap,
//    so a form cue can still follow straight after "Five!"
// Keys are cue TYPES (e.g. "too_shallow"), not exact text, because the coach
// varies the wording each time.
const MIN_GAP_MS = 3000;
const NO_REPEAT_MS = 8000;

export class CueThrottle {
  private lastCueAt = -Infinity;
  private lastSaid = new Map<string, number>();

  /** Returns true if the cue should be shown/spoken now. */
  allow(key: string, now: number, priority: "high" | "low" = "low"): boolean {
    if (priority === "high") return true;
    if (now - this.lastCueAt < MIN_GAP_MS) return false;
    const last = this.lastSaid.get(key);
    if (last !== undefined && now - last < NO_REPEAT_MS) return false;
    this.lastCueAt = now;
    this.lastSaid.set(key, now);
    return true;
  }
}
