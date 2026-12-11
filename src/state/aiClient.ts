// Browser side of the AI calls. Both functions ALWAYS return something usable:
// if the server or AI is unavailable, they fall back to built-in content.
import { buildDefaultPlan, type CoachMode, type Plan, type Profile } from "../../shared/plan";
import { EXERCISES, issueLabel } from "../exercises";
import type { WorkoutRecord } from "./storage";
import { commonIssues } from "./workout";

export async function requestPlan(profile: Profile): Promise<{ plan: Plan; source: "ai" | "fallback" }> {
  try {
    const res = await fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data?.plan?.days) throw new Error("No plan in response");
    return { plan: data.plan, source: data.source === "ai" ? "ai" : "fallback" };
  } catch (err) {
    console.warn("[formfit] Plan request failed; using built-in plan", err);
    return { plan: buildDefaultPlan(profile), source: "fallback" };
  }
}

/** Stats we send for the summary (no personal info, just numbers and issue names). */
function summaryStats(record: WorkoutRecord, hasInjuries: boolean) {
  return {
    completed: record.completed,
    totalReps: record.totalReps,
    formScore: record.formScore,
    hasInjuries,
    exercises: record.exercises
      .map((e) => {
        const ex = EXERCISES[e.id];
        const reps = e.sets.flatMap((s) => s.reps);
        return {
          name: ex.name,
          reps: reps.length,
          goodReps: reps.filter((r) => r.good).length,
          topIssues: commonIssues(reps).slice(0, 3).map((i) => ({ label: issueLabel(ex, i.id), count: i.count })),
        };
      })
      .filter((e) => e.reps > 0),
  };
}

export async function requestSummary(record: WorkoutRecord, mode: CoachMode, hasInjuries: boolean): Promise<string> {
  const stats = summaryStats(record, hasInjuries);
  try {
    const res = await fetch("/api/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, stats }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (typeof data?.summary !== "string" || !data.summary) throw new Error("No summary");
    return data.summary;
  } catch {
    return fallbackSummary(stats, mode);
  }
}

/** Built-in summary when the AI isn't available. */
function fallbackSummary(stats: ReturnType<typeof summaryStats>, mode: CoachMode): string {
  const issues = stats.exercises.flatMap((e) => e.topIssues).sort((a, b) => b.count - a.count);
  const top = issues[0];
  const parts: string[] = [];
  if (stats.totalReps === 0) {
    parts.push(mode === "hype" ? "Every workout starts with showing up, and you did!" : "Zero reps? Bold. Next time, let's actually move.");
  } else if (mode === "hype") {
    parts.push(`${stats.totalReps} reps with a ${stats.formScore}% form score. Great work!`);
  } else {
    parts.push(`${stats.totalReps} reps at ${stats.formScore}% clean form. Not bad. Not legendary either.`);
  }
  if (top) parts.push(`Your most common mistake was "${top.label}". Slow down and focus on that one cue next time.`);
  else if (stats.totalReps > 0) parts.push("Clean form all the way. Next time, try adding a couple of reps.");
  if (stats.hasInjuries) parts.push("And remember to check with a doctor or physiotherapist about your injury.");
  return parts.join(" ");
}
