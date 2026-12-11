// All app data lives in localStorage under one versioned key. If the data is
// missing or corrupted we quietly fall back to defaults instead of crashing.
//
// Points, streak and level are NOT stored as separate numbers: they're worked
// out from `history` (see progress.ts). That way they can never drift out of
// sync, and they automatically survive a page refresh.
import type { ExerciseId } from "../exercises/types";
import type { CoachMode, Plan, Profile } from "../../shared/plan";

export type { CoachMode };

const KEY = "formfit_v1";

export type TrueLabel = "good" | "bad" | "fake" | "missed";

export interface TestRow {
  id: string;
  timestamp: string;            // ISO time the row was created
  exercise: ExerciseId;
  repNumber: number | null;     // null for a "Rep not counted" row
  appLabel: "good" | "issue" | "not_counted";
  issues: string[];             // readable issue labels
  trueLabel: TrueLabel | null;  // null = tester hasn't labelled it yet
}

export interface Settings {
  coachMode: CoachMode;
  voiceOn: boolean;
  testMode: boolean; // shows Test Mode + developer shortcuts on Home
}

/** One finished (or ended-early) workout. */
export interface WorkoutRecord {
  date: string; // ISO
  exercises: {
    id: ExerciseId;
    sets: { targetReps: number; reps: { good: boolean; issues: string[] }[] }[];
  }[];
  totalReps: number;
  goodReps: number;
  formScore: number;  // % of reps with no issues (0–100)
  completed: boolean; // finished every planned set
  planned?: boolean;  // was this today's planned workout (counts for streak + bonus)
  points?: number;    // points earned by this workout
}

export interface SavedPlan {
  plan: Plan;
  source: "ai" | "fallback";
  createdAt: string; // ISO; days before this don't affect the streak
}

export interface StoredData {
  version: 1;
  disclaimerAccepted: boolean;
  profile: Profile | null;
  plan: SavedPlan | null;
  settings: Settings;
  testResults: TestRow[];
  history: WorkoutRecord[];
}

const DEFAULTS: StoredData = {
  version: 1,
  disclaimerAccepted: false,
  profile: null,
  plan: null,
  settings: { coachMode: "hype", voiceOn: true, testMode: false },
  testResults: [],
  history: [],
};

export function loadData(): StoredData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1) return structuredClone(DEFAULTS);
    const plan = parsed.plan;
    return {
      version: 1,
      disclaimerAccepted: parsed.disclaimerAccepted === true,
      profile: parsed.profile && typeof parsed.profile === "object" ? parsed.profile : null,
      plan: plan?.plan && Array.isArray(plan.plan.days) && plan.plan.days.length === 7 ? plan : null,
      settings: { ...DEFAULTS.settings, ...(parsed.settings ?? {}) },
      testResults: Array.isArray(parsed.testResults) ? parsed.testResults : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    console.warn("[formfit] Stored data was unreadable; starting fresh.");
    return structuredClone(DEFAULTS);
  }
}

export function saveData(data: StoredData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (err) {
    console.warn("[formfit] Couldn't save data", err);
  }
}

export function updateData(fn: (d: StoredData) => StoredData): StoredData {
  const next = fn(loadData());
  saveData(next);
  return next;
}

export function resetAllData() {
  localStorage.removeItem(KEY);
}
