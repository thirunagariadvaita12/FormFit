// Registry of supported exercises. To add one: create its config file and add it here.
import { squat } from "./squat";
import { pushup } from "./pushup";
import { bicepCurl } from "./bicepCurl";
import type { ExerciseConfig, ExerciseId } from "./types";

export const EXERCISES: Record<ExerciseId, ExerciseConfig> = {
  squat,
  pushup,
  bicep_curl: bicepCurl,
};

export const EXERCISE_LIST: ExerciseConfig[] = Object.values(EXERCISES);

/** Look up any issue id (e.g. "too_shallow") to get its readable label. */
export function issueLabel(exercise: ExerciseConfig, issueId: string): string {
  if (issueId === exercise.depthIssue.id) return exercise.depthIssue.label;
  return exercise.checks.find((c) => c.id === issueId)?.label ?? issueId;
}
