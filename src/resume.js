// A refresh brings people back to where they were, even in the middle of a case.
// The page is kept for this tab only. The ACLS course keeps its own page: see acls/store.js.
import { resumeClock, useGame } from "./store.js";
import { freeze, thaw } from "./engine/sim.js";
import { SCENARIO } from "./scenarios/index.js";

const KEY = "field-er.page.v1";
const PLAIN = ["home", "menu", "records", "account", "acls", "circuitSetup"];
const WITH_SIM = ["briefing", "play", "results", "debrief", "stationDone"];
/** What to keep. Anything that cannot be opened again goes to the nearest page that can. */
export function snapshot(g, at = Date.now()) {
  const { screen, mode, scenarioId, muted, circuit, recordId, taskId, panel, mate } = g;
  const s = { screen, mode, scenarioId, muted, at };
  if (WITH_SIM.includes(screen) && g.sim && !g.sim.acls) return { ...s, circuit, recordId, taskId, panel, mate, sim: freeze(g.sim) };
  if (screen === "circuitResult" && circuit) return { ...s, circuit };
  if (screen === "certificate" && g.cert) return { ...s, cert: g.cert, certBack: g.certBack === "circuitResult" ? "records" : g.certBack };
  return { ...s, screen: PLAIN.includes(screen) ? screen : "menu" };
}
/** The game state for a snapshot, or null when it cannot be used. */
export function reopen(s) {
  if (!s || typeof s.screen !== "string" || !Object.hasOwn(SCENARIO, s.scenarioId)) return null;
  const { at, y, ...g } = s;
  if (WITH_SIM.includes(g.screen)) {
    if (!g.sim || !Object.hasOwn(SCENARIO, g.sim.scenario)) return null;
    g.sim = thaw(g.sim, SCENARIO[g.sim.scenario]);
    // Practice waits for you. An assessment clock does not stop for a refresh.
    if (g.screen === "play" && g.mode === "training") g.paused = true;
  } else if (!PLAIN.includes(g.screen) && !(g.screen === "circuitResult" && g.circuit) && !(g.screen === "certificate" && g.cert)) return null;
  return g;
}

let top = 0;
export function restorePage() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY));
    const g = reopen(s);
    if (!g) return;
    useGame.setState(g);
    resumeClock(s.at);
    top = s.y || 0;
  } catch { /* start at the home page */ }
}
export function keepPage() {
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...snapshot(useGame.getState()), y: Math.round(window.scrollY) })); } catch { /* a refresh will start at the home page */ } };
  const hidden = () => { if (document.hidden) save(); };
  const stop = useGame.subscribe((g, old) => { if (g.screen !== old.screen) save(); });
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", hidden);
  scrollBack();
  return () => { stop(); window.removeEventListener("pagehide", save); document.removeEventListener("visibilitychange", hidden); };
}
/** The page grows while it loads, so try for a moment, unless the person scrolls first. */
function scrollBack() {
  if (!top) return;
  const y = top; top = 0;
  const until = performance.now() + 2500;
  let moved = false;
  const stop = () => { moved = true; };
  const names = ["wheel", "touchstart", "keydown", "pointerdown"];
  names.forEach((n) => window.addEventListener(n, stop, { once: true, passive: true }));
  const go = () => {
    if (!moved) window.scrollTo({ top: y, behavior: "instant" });
    if (!moved && Math.abs(window.scrollY - y) > 2 && performance.now() < until) requestAnimationFrame(go); else names.forEach((n) => window.removeEventListener(n, stop));
  };
  requestAnimationFrame(go);
}
