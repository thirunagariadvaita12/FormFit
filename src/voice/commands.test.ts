import { describe, expect, it } from "vitest";
import { parseCommand } from "./commands";

describe("voice command matching", () => {
  const cases: [string, string | null][] = [
    ["Start", "start"],
    ["let's go!", "start"],
    ["okay begin", "start"],
    ["pause", "pause"],
    ["Stop.", "pause"],
    ["resume", "resume"],
    ["continue please", "resume"],
    ["next", "next"],
    ["next exercise", "next"],
    ["skip rest", "skip_rest"],
    ["how many reps", "how_many"],
    ["How many?", "how_many"],
    ["how's my form", "form_check"],
    ["Hype mode", "hype_mode"],
    ["roast mode", "roast_mode"],
    ["rose mode", "roast_mode"],
    ["end workout", "end"],
    ["stop workout", "end"],
    ["finish", "end"],
    ["restart my phone", null],       // "start" inside "restart" must NOT match
    ["what's for dinner", null],
    ["", null],
  ];
  it.each(cases)("%s → %s", (said, expected) => {
    expect(parseCommand(said)).toBe(expected);
  });
});
