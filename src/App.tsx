// Top-level screen switcher. Deliberately no router library: just a piece of state.
// First launch: Welcome (disclaimer) → Onboarding → Home.
import { useState } from "react";
import type { ExerciseConfig } from "./exercises/types";
import { completedPlannedToday, pointsForWorkout } from "./state/progress";
import { loadData, updateData, type WorkoutRecord } from "./state/storage";
import type { PlannedExercise } from "./state/workout";
import { HomeScreen } from "./screens/HomeScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { PlanScreen } from "./screens/PlanScreen";
import { PracticeScreen } from "./screens/PracticeScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { SummaryScreen } from "./screens/SummaryScreen";
import { TestModeScreen } from "./screens/TestModeScreen";
import { WelcomeScreen } from "./screens/WelcomeScreen";
import { WorkoutScreen } from "./screens/WorkoutScreen";

type Route =
  | { name: "home" }
  | { name: "welcome" }
  | { name: "onboarding"; editing: boolean }
  | { name: "plan" }
  | { name: "settings" }
  | { name: "practice"; exercise: ExerciseConfig }
  | { name: "test" }
  | { name: "workout"; workout: PlannedExercise[]; planned: boolean }
  | { name: "summary"; record: WorkoutRecord };

function startRoute(): Route {
  const d = loadData();
  if (!d.disclaimerAccepted) return { name: "welcome" };
  if (!d.profile || !d.plan) return { name: "onboarding", editing: false };
  return { name: "home" };
}

/** Adds points + the "planned" flag to a finished workout and saves it to history. */
function saveWorkout(record: WorkoutRecord, planned: boolean): WorkoutRecord {
  const history = loadData().history;
  // The +50 bonus only once per day, and only for the planned workout.
  const earnsBonus = planned && record.completed && !completedPlannedToday(history);
  const full: WorkoutRecord = {
    ...record,
    planned,
    points: pointsForWorkout(record.goodReps, record.totalReps - record.goodReps, earnsBonus),
  };
  updateData((d) => ({ ...d, history: [...d.history, full] }));
  return full;
}

export default function App() {
  const [route, setRoute] = useState<Route>(startRoute);
  const home = () => setRoute({ name: "home" });

  switch (route.name) {
    case "welcome":
      return (
        <WelcomeScreen
          onAccept={() => {
            updateData((d) => ({ ...d, disclaimerAccepted: true }));
            setRoute(startRoute());
          }}
        />
      );
    case "onboarding":
      return <OnboardingScreen onDone={home} onCancel={route.editing ? () => setRoute({ name: "settings" }) : undefined} />;
    case "plan":
      return <PlanScreen onBack={home} />;
    case "settings":
      return (
        <SettingsScreen
          onBack={home}
          onEditProfile={() => setRoute({ name: "onboarding", editing: true })}
          onReset={() => setRoute(startRoute())}
        />
      );
    case "practice":
      return <PracticeScreen exercise={route.exercise} onBack={home} />;
    case "test":
      return <TestModeScreen onBack={home} />;
    case "workout":
      return (
        <WorkoutScreen
          workout={route.workout}
          onFinish={(record) => setRoute({ name: "summary", record: saveWorkout(record, route.planned) })}
          onQuit={home}
        />
      );
    case "summary":
      return <SummaryScreen record={route.record} onHome={home} />;
    default:
      return (
        <HomeScreen
          onStart={(workout, planned) => setRoute({ name: "workout", workout, planned })}
          onPlan={() => setRoute({ name: "plan" })}
          onSettings={() => setRoute({ name: "settings" })}
          onPractice={(exercise) => setRoute({ name: "practice", exercise })}
          onTestMode={() => setRoute({ name: "test" })}
        />
      );
  }
}
