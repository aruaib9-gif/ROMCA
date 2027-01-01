// Shared between the page (which listens) and the 3D view (which moves).
import { openPanel, useGame } from "./store.js";
import { selectPatient } from "./engine/sim.js";
export const keys = new Set();
export const look = { dx: 0, dy: 0 };
export const goTo = { patient: false, tap: null };
/** True on phones and tablets, where there are no keys to press. */
export const touch = () => window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
export function use(near) {
  const g = useGame.getState();
  if (!near) return;
  if (g.sim.acls) { useGame.setState({ panel: near.kind, notice: null, ...(near.kind === "team" ? { mate: near.id } : {}) }); return; }
  if (g.sim.scenario.tasksOnly) { openPanel("task", { taskId: g.taskId || g.sim.scenario.tasks[0].id }); return; }
  if (near.kind === "patient") { selectPatient(g.sim, near.id); openPanel("patient"); } else openPanel(near.kind, near.kind === "team" ? { mate: near.id } : {});
}
