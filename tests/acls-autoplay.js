// Plays any ACLS case correctly, by reading what each stage still needs.
import { CASE } from "../src/acls/cases.js";
import { act, answerReadback, assign, carryOn, createCode, cprQuality, defib, leaderSay, needsOf, order, person, resumeCpr, rhythmCheck, stageOf, tick } from "../src/acls/engine.js";
import { NAME_OF } from "../src/acls/rhythms.js";
import { needsFlush, DRUG } from "../src/acls/drugs.js";
export const wait = (s, secs) => { for (let i = 0; i < secs * 4 && !s.ended; i++) { s.fast = 0; tick(s, 0.25); } };
const must = (m) => { if (m) throw new Error(m); };
const until = (s, ok, max = 60) => { for (let i = 0; i < max * 4 && !ok() && !s.ended; i++) tick(s, 0.25); };
export const give = (s, drug, dose, extra = {}) => {
  const d = DRUG[drug];
  const route = d.routes.includes("iv") ? "iv" : d.routes[0];
  until(s, () => !s.team.grace.task);
  must(order(s, { drug, vial: 0, dose, volume: d.infusion ? 0 : dose / d.vials[0].conc, route, speed: d.speeds ? "push" : undefined, flush: needsFlush(d), ...extra }));
  for (let i = 0; i < 3 && s.readback; i++) answerReadback(s, !s.readback.wrong);
  until(s, () => !s.team.grace.task);
};
const look = (s, id, v) => { until(s, () => !s.busy); must(act(s, id, v)); until(s, () => !s.busy); };
const clear = (s) => { defib(s, "clear"); if (s.touching) leaderSay(s, "stop"); };
function shock(s, j, sync) {
  must(defib(s, "energy", j)); if (sync) defib(s, "sync"); must(defib(s, "charge")); wait(s, 3.5); clear(s); wait(s, 1); must(defib(s, "shock"));
  if (person(s).arrest && !s.ended) { must(resumeCpr(s)); wait(s, 2.5); }
}
const cycle = (s) => { until(s, () => s.cpr && s.t - s.cycleAt >= 118, 140); };
const check = (s) => { must(rhythmCheck(s)); until(s, () => !s.busy); if (person(s).arrest && !s.ended) { must(resumeCpr(s, true)); wait(s, 2.5); } };
const DO = {
  pulse: (s) => look(s, "pulse"), stable: (s) => look(s, "stable"), ecg: (s) => look(s, "ecg"), glucose: (s) => look(s, "glucose"), cool: (s) => look(s, "cool"), telemed: (s) => look(s, "telemed"), medevac: (s) => look(s, "medevac", "p1"), lysis: (s) => look(s, "lysis"),
  leads: (s) => look(s, "leads"), befast: (s) => look(s, "befast"), lkw: (s) => look(s, "lkw"), nbm: (s) => look(s, "nbm"), vagal: (s) => look(s, "vagal"), needle: (s) => look(s, "needle"), fluid: (s) => look(s, "fluid", 500), oxygen: (s) => look(s, "oxygen", "target"), bp: (s) => { look(s, "fluid", 500); wait(s, 30); },
  adrenaline: (s) => give(s, "adrenaline", 1), calcium: (s) => give(s, "calcium", 1), bicarb: (s) => give(s, "bicarb", 50), naloxone: (s) => give(s, "naloxone", 0.4), atropine: (s) => give(s, "atropine", 1), aspirin: (s) => give(s, "aspirin", 300), magnesium: (s) => give(s, "magnesium", 2),
  amio: (s) => give(s, "amiodarone", 300), amio150: (s) => give(s, "amiodarone", 150, { speed: "slow" }), adeno6: (s) => give(s, "adenosine", 6), adeno12: (s) => give(s, "adenosine", 12),
  cause: (s) => leaderSay(s, "cause", stageOf(s).cause), igel: (s) => airway(s, "igel"), vent: (s) => airway(s, "bvm"),
  pace: (s) => pace(s), paceOn: (s) => pace(s), recapture: (s) => pace(s),
  sync: (s) => shock(s, { svt: 50, vt: 100, af: 120 }[stageOf(s).rhythm], true), unsync: (s) => shock(s, 200), shock1: (s) => shock(s, 200), shock2: (s) => { cycle(s); check(s); shock(s, 200); }, shock3: (s) => { cycle(s); check(s); shock(s, 200); },
  cpr2: (s) => cycle(s), cprShock: (s) => cycle(s),
};
function pace(s) { defib(s, "pacer", { on: true, ma: stageOf(s).threshold + 5 }); wait(s, 1); look(s, "femoral"); }
function airway(s, type) { if (s.airway?.type !== type && !(type === "bvm" && s.airway)) { const who = ["dr", "musa", "ada"].find((x) => !s.team[x].task && s.team[x].doing !== "cpr"); must(assign(s, who, type)); until(s, () => !s.team[who].task); } look(s, "rate", "6"); }

export function autoplay(id, opts = {}) {
  const s = createCode(CASE[id], { mode: "assess", ...opts });
  const p = person(s);
  for (let guard = 0; guard < 200 && !s.ended; guard++) {
    const st = stageOf(s);
    const at = s.stage;
    const done = (x) => s.events.some((e) => e.stage === at && e.id === x && (x === "task" || e.params.ok));
    if (p.arrest && !s.cpr) { must(assign(s, s.team.ada.task ? "musa" : "ada", "cpr")); wait(s, 2.5); }
    if (guard === 0) { if (!p.flags.pads) must(assign(s, "musa", "pads")); if (!p.flags.iv) must(assign(s, "grace", "iv")); must(assign(s, "dr", "record")); if (!s.cpr) { const t = s.team.ada; if (t.assigned === null) { assign(s, "ada", "standby"); } } until(s, () => p.flags.pads); }
    if (!done("name")) leaderSay(s, "name", NAME_OF[st.rhythm] || st.rhythm);
    if (!done("plan")) leaderSay(s, "plan", st.plan);
    if (guard === 1) { leaderSay(s, "ideas"); leaderSay(s, "summary"); }
    if (p.arrest && cprQuality(s)?.secs > 118) { check(s); if (s.stage !== at) continue; }
    until(s, () => p.flags.iv && !s.team.grace.task, 40);
    const open = needsOf(s).find((n) => !n.ok);
    if (open) DO[open.id](s); else if (p.arrest) check(s); else if (st.last) look(s, "handover"); else until(s, () => s.stage !== at || s.ended, 15);
  }
  return s;
}
export { carryOn };
