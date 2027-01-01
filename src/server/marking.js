// The server marks every assessment again from what was done and when.
// A score sent by the browser is never used.
import { circuitResult, summarise } from "../engine/score.js";
import { SCENARIO, circuitStations } from "../scenarios/index.js";
import { WRITTEN_PASS, level, stageOpen } from "../acls/course.js";

const time = (x) => (typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 1e6 ? x : null);
const text = (x, n) => String(x ?? "").slice(0, n);

export function markCase(work) {
  const scenario = Object.hasOwn(SCENARIO, text(work?.scenario, 10)) ? SCENARIO[work.scenario] : null;
  if (!scenario || scenario.unscored || time(work.time) === null || !work.met || typeof work.met !== "object" || !Array.isArray(work.failures)) return null;
  const met = {};
  for (const { id } of scenario.checklist) if (Object.hasOwn(work.met, id) && time(work.met[id]) !== null) met[id] = work.met[id];
  const { log, ...r } = summarise({ scenario, met, mode: "assessment", t: work.time, ended: { reason: text(work.reason, 80) }, failures: work.failures.slice(0, 50).map((f) => ({ t: time(f?.t) ?? 0, text: text(f?.text, 300), why: text(f?.why, 600) })), log: [] });
  return r;
}
export function markCircuit(list, diving) {
  const order = circuitStations(diving);
  if (!Array.isArray(list) || list.length !== order.length) return null;
  const results = list.map(markCase);
  if (results.some((r, i) => !r || r.scenario !== order[i])) return null;
  return { ...circuitResult(results), results };
}

const percent = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : 0);
/** The scores printed on an ACLS certificate, or null when the course is not finished. */
export function aclsScores(c) {
  try {
    if (!stageOpen(c, "result")) return null;
    const best = (id) => c.parts[id].attempts.filter((a) => a.pass === true).sort((a, b) => (b.score || 0) - (a.score || 0))[0];
    const written = best("written"); const mega = best("mega");
    if (!(written.right >= WRITTEN_PASS && written.right <= 25)) return null;
    return { level: level(c), lines: [
      { name: "Written test", score: percent(written.right * 4), note: `${written.right} of 25 correct` },
      { name: "Megacode assessment", score: percent(mega.score), note: `Case ${text(mega.code, 4).toUpperCase()}` },
      { name: "BLS and defibrillation station", score: percent(best("bls").score) },
      { name: "Airway station", score: percent(best("airway").score) },
    ] };
  } catch { return null; }
}
/** Only an instructor can open stages, add attempts or sign off hands-on skills. */
export function protect(next, old, instructor) {
  if (instructor) { if (next.handsOn) next.handsOn = { name: instructor, at: old?.handsOn?.name === instructor ? old.handsOn.at : new Date().toISOString() }; return next; }
  next.handsOn = old?.handsOn ?? null;
  next.unlocked = old?.unlocked ?? false;
  for (const id of ["bls", "airway", "written", "mega"]) next.parts[id].extra = old?.parts[id].extra ?? 0;
  return next;
}
