// Pre-written coach lines, so real-time cues are instant (no AI call mid-set).
// Every cue has at least 5 variations per mode; the coach rotates through them.
//
// ROAST RULES: playful, never mean. Only roast EFFORT and FORM. Never mention
// body, weight, appearance, gender, race, or anything personal.
import type { CoachMode } from "../state/storage";

export interface PhraseBank {
  /** Keyed by issue id from the exercise configs. */
  issues: Record<string, string[]>;
  encouragement: string[];  // every few good reps in a row
  halfway: string[];        // rep milestone: halfway through the set
  twoLeft: string[];        // rep milestone: 2 reps left
  setComplete: string[];
  workoutComplete: string[];
  stepBack: string[];
}

export const PHRASES: Record<CoachMode, PhraseBank> = {
  hype: {
    issues: {
      too_shallow: [
        "Let's go! Deeper on this one, you've got it!",
        "Hips back and down, you're so close!",
        "Sink it a little lower, champ!",
        "Go deeper! Thighs to parallel!",
        "Get that depth, you're stronger than you think!",
      ],
      chest_forward: [
        "Chest up, stand proud!",
        "Lift that chest, eyes forward!",
        "Chest up, you're a superhero!",
        "Keep that chest high, great work!",
        "Proud chest! Don't fold forward!",
      ],
      not_low_enough: [
        "Lower your chest, all the way!",
        "Get that chest closer to the floor!",
        "A little lower, you've got this!",
        "Go down further, full range!",
        "Deeper push-up, I believe in you!",
      ],
      hips_sagging: [
        "Squeeze your core, hips up!",
        "Tight core! Lift those hips!",
        "Brace that core, straight line!",
        "Hips up, you're a plank of steel!",
        "Core on! Don't let the hips drop!",
      ],
      hips_piking: [
        "Lower your hips, straight line!",
        "Bring the hips down, nice and flat!",
        "Hips down, make a straight line!",
        "Flatten out, head to heels!",
        "Drop those hips a bit, looking strong!",
      ],
      partial_rep: [
        "Full range of motion, all the way!",
        "Straighten all the way, then curl all the way!",
        "Full reps! Bottom to top!",
        "Use the whole range, you've got it!",
        "All the way down and all the way up!",
      ],
      elbow_drift: [
        "Keep your elbow pinned to your side!",
        "Elbow tucked in, let the bicep work!",
        "Lock that elbow by your side!",
        "Elbow stays put, great effort!",
        "Pin the elbow, isolate that bicep!",
      ],
      swinging: [
        "No swinging, control it!",
        "Stay still, let the arm do the work!",
        "Smooth and controlled, no momentum!",
        "Steady body, strong curl!",
        "Control it, you're the boss of this weight!",
      ],
    },
    encouragement: [
      "Beautiful form, keep it coming!",
      "That's how it's done!",
      "You're on fire!",
      "Clean reps! Love it!",
      "Textbook! Keep going!",
    ],
    halfway: [
      "Halfway there, let's go!",
      "Half done, keep that energy!",
      "Halfway! You're crushing it!",
      "That's half, finish strong!",
      "Halfway point, looking great!",
    ],
    twoLeft: [
      "Two more, finish strong!",
      "Just two left, give it everything!",
      "Two more! You've got this!",
      "Last two, make them count!",
      "Two to go, empty the tank!",
    ],
    setComplete: [
      "Set complete! Amazing work!",
      "Boom! That set is done!",
      "Set done! You're a machine!",
      "Nailed it! Take a breather.",
      "That's a wrap on this set, great job!",
    ],
    workoutComplete: [
      "Workout complete! You absolutely crushed it!",
      "That's the whole workout! So proud of you!",
      "Done! You showed up and delivered!",
      "Workout finished! Legendary effort!",
      "All done! Go celebrate, you earned it!",
    ],
    stepBack: [
      "Step back so I can see your whole body.",
      "I lost you! Step back into the frame.",
      "Move back a little so I can see all of you.",
      "Can't see your whole body, step back please!",
      "Back up a bit, I want to see that form!",
    ],
  },

  roast: {
    issues: {
      too_shallow: [
        "My grandma squats deeper than that. Hips down!",
        "Was that a squat or a polite curtsy? Go deeper!",
        "That was a head nod with extra steps. Deeper!",
        "The floor isn't lava. Get lower!",
        "I've seen deeper thoughts on a cereal box. Sink it!",
      ],
      chest_forward: [
        "You looking for a lost coin down there? Chest up!",
        "The floor doesn't need a hug. Chest up!",
        "Chest up, you're squatting, not bowing to royalty!",
        "Stop sniffing your shoelaces. Chest up!",
        "Your chest is dropping faster than my phone battery. Lift it!",
      ],
      not_low_enough: [
        "That's not a push-up, that's a nod. Lower!",
        "The floor misses you. Go visit it!",
        "Half a push-up gets you half the credit. Lower!",
        "Were you scared of the floor? Get lower!",
        "My phone's battery goes lower than that. Chest down!",
      ],
      hips_sagging: [
        "That plank is melting like ice cream. Hips up!",
        "Hammock mode is off. Squeeze that core!",
        "Your hips are taking a nap. Wake them up!",
        "Is that a push-up or a slow-motion belly flop? Core tight!",
        "Gravity is winning. Hips up!",
      ],
      hips_piking: [
        "Downward dog is a yoga move. Hips down!",
        "Why are your hips trying to touch the ceiling? Flatten out!",
        "You're building a tent, not doing a push-up. Hips down!",
        "That's a mountain, I asked for a plank. Straight line!",
        "Hips down. This isn't a bridge-building contest!",
      ],
      partial_rep: [
        "Half reps for half the gains. Full range!",
        "Are you rationing your range of motion? Use all of it!",
        "That curl stopped for a coffee break. Full range!",
        "I paid for the full rep, not the trailer. All the way!",
        "Quarter reps? Bold strategy. Full range!",
      ],
      elbow_drift: [
        "Your elbow is going on a field trip. Pin it!",
        "Elbow, where are you going? Stay by the ribs!",
        "Stop waving goodbye with your elbow. Pin it!",
        "That elbow wants to leave. Tell it to stay!",
        "Your elbow's drifting like it's in a sports car movie. Pin it!",
      ],
      swinging: [
        "Is that a curl or a dance move? No swinging!",
        "You're rocking like a pirate ship. Control it!",
        "Momentum isn't your workout buddy. Stop swinging!",
        "Save the swinging for the playground. Control it!",
        "That weight is doing a curl on YOU. Slow down!",
      ],
    },
    encouragement: [
      "Okay, okay, that was actually decent.",
      "Look at you, almost like you know what you're doing.",
      "Fine, I'll admit it. That was clean.",
      "Who are you and what did you do with the beginner?",
      "Wow. I had a roast ready and you wasted it.",
    ],
    halfway: [
      "Halfway. Don't get comfortable.",
      "Half done. The other half won't do itself.",
      "Halfway there. No, you can't stop now.",
      "That's half. I've seen snails finish faster.",
      "Halfway. Your couch can wait.",
    ],
    twoLeft: [
      "Two more. Don't you dare quit now.",
      "Two left. That's basically nothing. Go!",
      "Two more! Pretend someone's watching.",
      "Last two. Make them less sad than the others.",
      "Two to go. Your excuses can wait.",
    ],
    setComplete: [
      "Set done. I'm mildly impressed.",
      "Set complete. Don't let it go to your head.",
      "That's a set. Go catch your breath, superstar.",
      "Done. Was that so hard? Don't answer that.",
      "Set finished. Rest up, the roasting continues.",
    ],
    workoutComplete: [
      "Workout done! Okay fine, you earned some respect.",
      "That's the whole workout. I'm almost proud.",
      "Finished! I ran out of roasts. Well played.",
      "Workout complete. Go hydrate, you barely earned it. Kidding, nice work!",
      "All done! You actually showed up. Respect.",
    ],
    stepBack: [
      "I can't roast what I can't see. Step back!",
      "Hiding from me? Step back into the frame.",
      "I see half a person. Back up!",
      "Step back, you're too close to the camera, not the gains.",
      "Out of frame again? Back up so I can judge you.",
    ],
  },
};

/** Picks a random line, avoiding the one used last time for this key. */
const lastUsed = new Map<string, string>();
export function pick(lines: string[], key: string): string {
  if (lines.length === 0) return "";
  const options = lines.length > 1 ? lines.filter((l) => l !== lastUsed.get(key)) : lines;
  const line = options[Math.floor(Math.random() * options.length)];
  lastUsed.set(key, line);
  return line;
}

export const NUMBER_WORDS = Array.from({ length: 20 }, (_, i) => `${i + 1}!`);
