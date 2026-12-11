// The coach "brain" during a workout: picks the right phrase for the current
// mode (Hype/Roast), applies the cue rules, then shows it on screen AND speaks it.
import { CueThrottle } from "../pose/CueThrottle";
import type { CoachMode } from "../state/storage";
import { PHRASES, pick, type PhraseBank } from "./phrases";
import { speaker } from "./speaker";

export type CueTone = "good" | "bad" | "info";
type Category = Exclude<keyof PhraseBank, "issues">;

export class Coach {
  private throttle = new CueThrottle();
  private goodStreak = 0;

  constructor(
    private getMode: () => CoachMode,
    private show: (text: string, tone: CueTone) => void,
  ) {}

  private get bank() {
    return PHRASES[this.getMode()];
  }

  /** Rep count: spoken immediately, always. */
  repCount(n: number) {
    speaker.say(`${n}!`, "high");
  }

  /** A rep just finished. Decides whether to add a milestone / encouragement line. */
  afterRep(rep: { good: boolean; issues: string[] }, done: number, target: number, now: number) {
    if (!rep.good) {
      this.goodStreak = 0;
      this.issue(rep.issues[0], now);
      return;
    }
    this.goodStreak++;
    const left = target - done;
    if (left === 2 && target >= 4) return this.line("twoLeft", now, "good", true);
    if (target >= 8 && done === Math.floor(target / 2)) return this.line("halfway", now, "good");
    if (this.goodStreak % 3 === 0) this.line("encouragement", now, "good");
  }

  /** A form problem (live or at the end of a rep). */
  issue(issueId: string, now: number) {
    const lines = this.bank.issues[issueId];
    if (!lines || !this.throttle.allow(issueId, now)) return;
    this.emit(pick(lines, `${this.getMode()}:${issueId}`), "bad");
  }

  /** A category line like "setComplete". `force` skips the 3 s gap (used for "two more"). */
  line(category: Category, now: number, tone: CueTone = "good", force = false) {
    if (!force && !this.throttle.allow(category, now)) return;
    this.emit(pick(this.bank[category], `${this.getMode()}:${category}`), tone);
  }

  /** Something that must be said regardless of throttling (rest timer, answers to questions). */
  announce(text: string, tone: CueTone = "info") {
    this.emit(text, tone);
  }

  resetStreak() {
    this.goodStreak = 0;
  }

  private emit(text: string, tone: CueTone) {
    this.show(text, tone);
    speaker.say(text, "low");
  }
}
