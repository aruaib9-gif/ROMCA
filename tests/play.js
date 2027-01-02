// Plays a scripted run through the real simulator, as a player would.
import { answer, assign, createSim, end, giveDrug, perform, selectPatient, submitRound, tick } from "../src/engine/sim.js";
import { expectedVolume } from "../src/engine/drugs.js";
import { SCENARIO } from "../src/scenarios/index.js";

export function settle(s) { for (let i = 0; s.busy && !s.ended && i < 4000; i++) tick(s, 0.1); if (s.busy) throw new Error("stuck"); }
export function pass(s, secs) { const until = s.t + secs; while (s.t < until && !s.ended) tick(s, Math.min(0.5, until - s.t)); }

/** each: changes the case after every step, such as saving and loading it. */
export function play(id, steps, mode = "assessment", each = (x) => x) {
  let s = createSim(SCENARIO[id], mode);
  for (const [kind, a, b, c] of steps) {
    let refused = null;
    if (kind === "do") refused = perform(s, a, b);
    if (kind === "team") refused = assign(s, a, b);
    if (kind === "drug") refused = giveDrug(s, { drug: a, vial: c?.vial || 0, dose: b, volume: c?.volume ?? expectedVolume(a, c?.vial || 0, b), route: c?.route || "iv" });
    if (kind === "pt") selectPatient(s, a);
    if (kind === "answer") answer(s, a, b, c);
    if (kind === "round") submitRound(s, a, b);
    if (kind === "pass") pass(s, a);
    if (refused) throw new Error(`${id}: ${kind} ${a} refused: ${refused}`);
    s = each(s); // while the action is still running
    settle(s);
    s = each(s);
    pass(s, 1.5); // a quick human pause between choices
  }
  if (!s.ended) end(s, "handed over");
  return s;
}
