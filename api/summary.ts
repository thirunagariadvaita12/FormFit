// POST /api/summary  { mode, stats }  →  { summary }
// A short end-of-workout message from the coach (Hype or Roast).
// On any failure it returns 503/502 and the app shows a built-in summary instead.
import { z } from "zod";
import { askModel, LlmNotConfiguredError } from "../server/llm.js";

const bodySchema = z.object({
  mode: z.enum(["hype", "roast"]),
  stats: z.object({
    completed: z.boolean(),
    totalReps: z.number().int().min(0),
    formScore: z.number().min(0).max(100),
    hasInjuries: z.boolean(),
    exercises: z
      .array(
        z.object({
          name: z.string().max(40),
          reps: z.number().int().min(0),
          goodReps: z.number().int().min(0),
          topIssues: z.array(z.object({ label: z.string().max(60), count: z.number().int() })).max(3),
        }),
      )
      .max(5),
  }),
});

const STYLE = {
  hype: "You are an energetic, upbeat hype coach. Celebrate effort, be warm and motivating.",
  roast:
    "You are a playful roast coach. Tease ONLY the effort and the exercise form, in a light, friendly, clearly joking way, then end on something genuinely encouraging. " +
    "NEVER comment on the person's body, weight, appearance, gender, race, age, or anything personal. Never be mean or insulting.",
};

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405 });

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });
    const { mode, stats } = parsed.data;

    const system = `${STYLE[mode]}
Write a 2 to 4 sentence summary of the user's workout, spoken directly to them.
- Mention their most common form mistake (if any) by name, and give ONE practical tip to fix it next time.
- If there were no form issues, praise their clean form and give one tip to progress.
- ${stats.hasInjuries ? "They have an injury or limitation: add a short reminder to check with a doctor or physiotherapist." : "No injury reminder is needed."}
- No medical claims, no emojis, no lists. Plain text only.`;

    try {
      const text = await askModel(system, `Workout stats:\n${JSON.stringify(stats, null, 2)}`, 400);
      const summary = text.replace(/^["']|["']$/g, "").trim();
      if (!summary || summary.length > 800) throw new Error("Bad summary length");
      return Response.json({ summary });
    } catch (err) {
      if (err instanceof LlmNotConfiguredError) return Response.json({ error: "AI not configured" }, { status: 503 });
      console.error("[summary] failed", err);
      return Response.json({ error: "AI summary failed" }, { status: 502 });
    }
  },
};
