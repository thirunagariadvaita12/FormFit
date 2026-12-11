// Tests /api/plan with a FAKE model, so we can check parsing, validation,
// retry and fallback without calling the real Claude API.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDefaultPlan, type Profile } from "../shared/plan";

const askModel = vi.fn();
let override: ((...args: unknown[]) => Promise<string>) | null = null;
vi.mock("./llm.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("./llm")>();
  return { ...real, askModel: (...args: unknown[]) => (override ? override(...args) : askModel(...args)) };
});
const { default: handler } = await import("../api/plan");
const { LlmNotConfiguredError } = await import("./llm.js");

const profile: Profile = {
  name: "Sam", ageRange: "18-24", experience: "beginner", goal: "general",
  daysPerWeek: 3, minutesPerSession: 30, equipment: "none", injuries: "",
};
const call = async (body: unknown) => {
  const res = await handler.fetch(new Request("http://x/api/plan", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json() };
};

beforeEach(() => {
  askModel.mockReset();
  override = null;
});

describe("/api/plan", () => {
  it("accepts a valid AI plan, even wrapped in ```json fences", async () => {
    const plan = buildDefaultPlan(profile);
    plan.weekSummary = "AI-made week";
    askModel.mockResolvedValueOnce("Here you go:\n```json\n" + JSON.stringify(plan) + "\n```");
    const r = await call({ profile });
    expect(r.json.source).toBe("ai");
    expect(r.json.plan.weekSummary).toBe("AI-made week");
    expect(askModel).toHaveBeenCalledTimes(1);
  });

  it("retries once with the problems listed, then accepts the fixed plan", async () => {
    const bad = buildDefaultPlan({ ...profile, equipment: "dumbbells" }); // has curls, user has no dumbbells
    askModel.mockResolvedValueOnce(JSON.stringify(bad)).mockResolvedValueOnce(JSON.stringify(buildDefaultPlan(profile)));
    const r = await call({ profile });
    expect(r.json.source).toBe("ai");
    expect(askModel).toHaveBeenCalledTimes(2);
    expect(askModel.mock.calls[1][1]).toMatch(/no bicep curls without dumbbells/);
  });

  it("falls back to the built-in plan after two invalid replies", async () => {
    askModel.mockResolvedValue("sorry, I can't do JSON today");
    const r = await call({ profile });
    expect(r.json.source).toBe("fallback");
    expect(r.json.plan.days).toHaveLength(7);
    expect(askModel).toHaveBeenCalledTimes(2);
  });

  it("falls back immediately when no API key is set", async () => {
    // A plain function (not vi.fn): this test-runner version flags any rejected vi.fn promise as a failure.
    let calls = 0;
    override = async () => {
      calls++;
      throw new LlmNotConfiguredError("no key");
    };
    const r = await call({ profile });
    expect(r.json).toMatchObject({ source: "fallback", note: "AI not configured" });
    expect(calls).toBe(1);
  });

  it("rejects a bad profile", async () => {
    expect((await call({ profile: { ...profile, daysPerWeek: 9 } })).status).toBe(400);
  });
});
