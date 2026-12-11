// POST /api/plan  { profile }  →  { plan, source: "ai" | "fallback", note? }
// Asks Claude for a weekly plan, checks it with Zod AND our rule checker,
// retries once with the problems listed, then falls back to a built-in plan.
// It always answers with a valid plan, so the app never gets stuck.
import { askModel, extractJson, LlmNotConfiguredError } from "../server/llm.js";
import { planSchema, profileSchema } from "../server/planSchema.js";
import { buildDefaultPlan, checkPlanRules, type Plan, type Profile } from "../shared/plan.js";

const SYSTEM = `You are a careful, encouraging personal trainer writing a one-week workout plan for a university student who is new to the gym.

Reply with ONLY a JSON object (no markdown, no explanation) in exactly this shape:
{
  "weekSummary": "1-2 sentences",
  "days": [
    { "day": "Monday", "type": "workout" | "rest",
      "exercises": [ { "id": "squat" | "pushup" | "bicep_curl", "sets": 3, "reps": 10, "restSeconds": 60, "note": "short tip" } ] }
  ],
  "safetyNote": "string"
}

Rules (all must be followed):
- "days" has exactly 7 entries, Monday to Sunday in order. Rest days have an empty "exercises" array.
- Only use exercise ids "squat", "pushup", "bicep_curl". If equipment is "none", do NOT include "bicep_curl".
- The number of workout days must exactly equal daysPerWeek. All other days are rest days.
- Never put workouts on more than 2 days in a row (within Monday to Sunday).
- experience "beginner": 2-3 sets, 8-12 reps. experience "some": 2-4 sets, 6-15 reps.
- restSeconds between 30 and 180.
- Each session must fit within minutesPerSession, estimating 3 seconds per rep plus restSeconds after every set:
  minutes = sum over exercises of (sets * reps * 3 + sets * restSeconds) / 60.
- If "injuries" is not empty: make the plan lighter (fewer sets, more rest) and say in safetyNote to check with a doctor or physiotherapist before starting.
- Keep it conservative and beginner-safe. No medical claims. Notes are short form tips (under 15 words).`;

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405 });

    let profile: Profile;
    try {
      const body = (await request.json()) as { profile?: unknown };
      profile = profileSchema.parse(body.profile) as Profile;
    } catch {
      return Response.json({ error: "Invalid profile" }, { status: 400 });
    }

    const fallback = (note: string) =>
      Response.json({ plan: buildDefaultPlan(profile), source: "fallback", note });

    let userMessage = `Profile:\n${JSON.stringify(profile, null, 2)}`;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const reply = await askModel(SYSTEM, userMessage);
        const parsed = planSchema.safeParse(extractJson(reply));
        const problems = parsed.success
          ? checkPlanRules(parsed.data as Plan, profile)
          : parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".")}: ${i.message}`);
        if (problems.length === 0) return Response.json({ plan: parsed.data, source: "ai" });

        console.warn(`[plan] attempt ${attempt} invalid:`, problems);
        // Retry once, telling the model exactly what was wrong.
        userMessage += `\n\nYour previous plan broke these rules:\n- ${problems.join("\n- ")}\nReturn a corrected JSON plan.`;
      } catch (err) {
        if (err instanceof LlmNotConfiguredError) return fallback("AI not configured");
        console.error(`[plan] attempt ${attempt} failed`, err);
      }
    }
    return fallback("AI plan was invalid twice");
  },
};
