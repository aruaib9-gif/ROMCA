import { create } from "zustand";
import { cprQuality, createSim, tick } from "./engine/sim.js";
import { circuitResult } from "./engine/score.js";
import { SCENARIO, circuitStations } from "./scenarios/index.js";
import { compressions, play as playSound } from "./sound.js";
import { saveRecord, updateRecord } from "./records.js";
import { call, deliver, me } from "./account.js";
import { workOf } from "./engine/work.js";

export const useGame = create(() => ({
  screen: "home", mode: "training", scenarioId: "free", sim: null, v: 0, panel: null, paused: false, muted: false,
  circuit: null, notice: null, recordId: null, taskId: null, near: null, mate: "ngozi", locked: false,
}));
const set = useGame.setState;
const get = useGame.getState;
export const bump = () => set((g) => ({ v: g.v + 1 }));

export function openBriefing(scenarioId, mode) {
  set({ screen: "briefing", scenarioId, mode, sim: createSim(SCENARIO[scenarioId], mode), panel: null, paused: false, notice: null, recordId: null, near: null });
}
export function begin() {
  const { sim } = get();
  set({ screen: "play", panel: sim.scenario.tasksOnly ? "task" : null, taskId: sim.scenario.tasksOnly ? sim.scenario.tasks[0].id : null });
}
/** The account keeps every circuit that is started, finished or not. */
export async function startCircuit(diving) {
  const { id } = await call("POST", "circuit/start", { diving });
  const { name, staffId } = me();
  const stations = circuitStations(diving);
  set({ circuit: { id, name, staffId, diving, stations, i: 0, results: [] } });
  openBriefing(stations[0], "circuit");
}
export function nextStation() {
  const { circuit } = get();
  const i = circuit.i + 1;
  if (i >= circuit.stations.length) {
    saveRecord({ kind: "circuit", candidate: circuit.name, staffId: circuit.staffId, ...circuitResult(circuit.results), results: circuit.results.map(slim) });
    set({ screen: "circuitResult", sim: null });
    return;
  }
  set({ circuit: { ...circuit, i } });
  openBriefing(circuit.stations[i], "circuit");
}
export const goMenu = () => { document.exitPointerLock?.(); set({ screen: "menu", sim: null, circuit: null, panel: null, paused: false, near: null }); };

export function openPanel(panel, extra = {}) {
  if (get().screen !== "play") return;
  document.exitPointerLock?.();
  set({ panel, notice: null, ...extra });
}
export const closePanel = () => set({ panel: null, notice: null });
export const togglePause = () => { if (get().mode === "training" && get().screen === "play") { document.exitPointerLock?.(); set((g) => ({ paused: !g.paused })); } };

/** Runs an engine call that returns a refusal message or null. */
export function attempt(fn) {
  const message = fn(get().sim);
  if (!get().muted) playSound(message ? "no" : "done");
  set((g) => ({ notice: message || null, v: g.v + 1 }));
  flush();
  return !message;
}

const slim = ({ log, ...r }) => ({ ...r, items: r.items.map(({ text, status, at, pts, critical }) => ({ text, status, at, pts, critical })) });
export const saveDebrief = (debrief) => get().recordId && updateRecord(get().recordId, { debrief });

function flush() {
  const { sim, muted, mode, screen, circuit } = get();
  if (!sim) return;
  for (const name of sim.sounds.splice(0)) if (!muted && !(name === "alarm" && mode !== "training")) playSound(name);
  if (sim.ended && screen === "play") {
    document.exitPointerLock?.();
    if (circuit) set({ circuit: { ...circuit, results: [...circuit.results, sim.summary] } });
    const recordId = circuit || sim.scenario.unscored ? null : saveRecord({ kind: "scenario", ...slim(sim.summary) });
    if (recordId && mode === "assessment" && me()) deliver("results", { id: recordId, work: workOf(sim.summary) }).catch(() => {});
    set({ screen: circuit ? "stationDone" : "results", panel: null, recordId });
  }
}

let last = 0;
let shown = 0;
/** After a refresh, counts the time since the page closed. */
export const resumeClock = (at) => { last = performance.now() - Math.max(0, Date.now() - at); };
/** Moves the clock. Practice pauses with a hidden tab; assessments do not. */
export function step() {
  const now = performance.now();
  let dt = (now - last) / 1000;
  last = now;
  const g = get();
  if (g.screen !== "play" || g.paused || !g.sim) return;
  if (g.mode === "training") dt = Math.min(dt, 0.3);
  while (dt > 0 && !g.sim.ended) { const d = Math.min(dt, 0.25); tick(g.sim, d); dt -= d; }
  if (!g.muted && !g.sim.ended) compressions(cprQuality(g.sim)?.rate, now);
  flush();
  if (now - shown > 100) { shown = now; bump(); }
}
