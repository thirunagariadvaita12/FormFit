// Strict shape of the AI plan, checked with Zod before we trust it.
import { z } from "zod";
import { WEEK } from "../shared/plan.js";

export const planSchema = z.object({
  weekSummary: z.string().min(1).max(400),
  days: z
    .array(
      z.object({
        day: z.enum(WEEK),
        type: z.enum(["workout", "rest"]),
        exercises: z.array(
          z.object({
            id: z.enum(["squat", "pushup", "bicep_curl"]),
            sets: z.number().int(),
            reps: z.number().int(),
            restSeconds: z.number().int().min(30).max(180),
            note: z.string().max(160).default(""),
          }),
        ),
      }),
    )
    .length(7),
  safetyNote: z.string().min(1).max(400),
});

export const profileSchema = z.object({
  name: z.string().max(40).default(""),
  ageRange: z.enum(["18-24", "25-34", "35+"]),
  experience: z.enum(["beginner", "some"]),
  goal: z.enum(["strength", "muscle", "general", "habit"]),
  daysPerWeek: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  minutesPerSession: z.union([z.literal(15), z.literal(30), z.literal(45)]),
  equipment: z.enum(["none", "dumbbells"]),
  injuries: z.string().max(300).default(""),
});
