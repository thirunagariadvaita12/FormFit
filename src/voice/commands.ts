// Turns whatever the speech recogniser heard into a command, matching loosely:
// lowercase, punctuation and filler words removed, close variants accepted.
// Order matters: longer/more specific phrases are checked first
// (e.g. "next exercise" before "next", "skip rest" before "rest").

export type Command =
  | "start"
  | "pause"
  | "resume"
  | "next"
  | "skip_rest"
  | "how_many"
  | "form_check"
  | "hype_mode"
  | "roast_mode"
  | "end";

const FILLER = new Set(["um", "uh", "please", "hey", "ok", "okay", "coach", "formfit", "the", "a", "now", "can", "you", "lets", "let's"]);

// Each entry: command + phrases (word sequences) that trigger it.
const RULES: [Command, string[]][] = [
  ["end", ["end workout", "end the workout", "finish workout", "finish", "finished", "im done", "end session", "stop workout"]],
  ["skip_rest", ["skip rest", "skip the rest", "skip break", "skip", "skip it"]],
  ["next", ["next exercise", "next one", "next", "skip exercise"]],
  ["how_many", ["how many reps", "how many", "rep count", "what rep", "how much"]],
  ["form_check", ["hows my form", "how is my form", "how's my form", "my form", "form check", "check my form", "how am i doing"]],
  ["hype_mode", ["hype mode", "hype", "hyp mode", "type mode", "high mode"]],
  ["roast_mode", ["roast mode", "roast", "rose mode", "roast me", "roost mode", "ghost mode"]],
  ["resume", ["resume", "continue", "unpause", "keep going", "carry on"]],
  ["pause", ["pause", "stop", "hold on", "wait", "paws", "pours"]],
  ["start", ["start", "let's go", "lets go", "go", "begin", "ready", "started", "starts"]],
];

export function normalize(transcript: string): string[] {
  return transcript
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w));
}

/** True if `words` contains the phrase as consecutive whole words. */
function hasPhrase(words: string[], phrase: string): boolean {
  const p = normalize(phrase);
  if (p.length === 0) return false;
  for (let i = 0; i + p.length <= words.length; i++) {
    if (p.every((w, j) => words[i + j] === w)) return true;
  }
  return false;
}

export function parseCommand(transcript: string): Command | null {
  const words = normalize(transcript);
  if (words.length === 0 || words.length > 8) return null; // long sentences are just chatter
  for (const [cmd, phrases] of RULES) {
    if (phrases.some((ph) => hasPhrase(words, ph))) return cmd;
  }
  return null;
}
