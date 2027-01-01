// The ACLS code simulator. The learner is team leader: they speak, the team acts.
// No React and no 3D here. The screen calls tick() with seconds.
import { RHYTHM, NAME_OF, trace } from "./rhythms.js";
import { DRUG, needsFlush, orderProblem, say as sayDrug, tenfold } from "./drugs.js";

export const TEAM = [
  { id: "ada", name: "Ada", role: "Compressor 1" },
  { id: "musa", name: "Musa", role: "Compressor 2 and airway support" },
  { id: "grace", name: "Nurse Grace", role: "IV access and medicines" },
  { id: "dr", name: "Dr Tunde", role: "Airway, timer and recorder" },
];
const nameOf = (id) => TEAM.find((m) => m.id === id).name;
export const TASKS = [
  { id: "cpr", label: "Chest compressions", ask: "start chest compressions, 100 to 120 a minute, 5 to 6 cm deep", reply: "Starting compressions", secs: 2 },
  { id: "standby", label: "Stand by for compressions", ask: "stand by the chest, ready for compressions", reply: "Standing by for compressions", secs: 1 },
  { id: "pads", label: "Attach pads and monitor", ask: "attach the defibrillator pads and monitor", reply: "Pads and monitor going on", secs: 7 },
  { id: "bvm", label: "Bag-mask ventilation with oxygen", ask: "take the airway: bag-mask with oxygen", reply: "Taking the airway", secs: 5 },
  { id: "igel", label: "Place an i-gel and connect capnography", ask: "place an i-gel and connect capnography", reply: "Placing an i-gel", secs: 18 },
  { id: "iv", label: "Place an IV line", ask: "place an IV line", reply: "Placing an IV line", secs: 20 },
  { id: "io", label: "Place an IO line", ask: "place an IO line", reply: "Placing an IO line", secs: 18 },
  { id: "record", label: "Keep the time and record", ask: "keep the time and record everything", reply: "Timer and record started", secs: 2 },
];
export const TASK = Object.fromEntries(TASKS.map((t) => [t.id, t]));
const o = (...pairs) => pairs.map(([v, label]) => ({ v, label }));
export const ACTIONS = [
  { id: "pulse", group: "assess", label: "Check pulse and breathing", secs: 5 },
  { id: "stable", group: "assess", label: "Check stability: BP, alertness, chest pain, shock", secs: 5 },
  { id: "femoral", group: "assess", label: "Feel the femoral pulse while pacing", secs: 4 },
  { id: "ecg", group: "assess", label: "Record a 12-lead ECG", secs: 12 },
  { id: "leads", group: "assess", label: "Check the leads, gain and another view", secs: 3 },
  { id: "listen", group: "assess", label: "Look at and listen to the chest and neck", secs: 5 },
  { id: "history", group: "assess", label: "Ask what happened and the medical history", secs: 6 },
  { id: "glucose", group: "assess", label: "Blood glucose", secs: 5 },
  { id: "blood", group: "assess", label: "Bedside blood gas and potassium", secs: 10 },
  { id: "pupils", group: "assess", label: "Pupils", secs: 3 },
  { id: "temp", group: "assess", label: "Temperature", secs: 4 },
  { id: "befast", group: "assess", label: "BE-FAST stroke check", secs: 8 },
  { id: "lkw", group: "assess", label: "Ask when they were last known well", secs: 5 },
  { id: "oxygen", group: "treat", label: "Oxygen", secs: 3, options: o(["high", "High flow, 15 L/min"], ["target", "Adjust to SpO2 92 to 98%"], ["off", "No oxygen"]) },
  { id: "rate", group: "treat", label: "Set the breathing rate", secs: 2, options: o(["6", "1 breath every 6 seconds"], ["3", "1 breath every 3 seconds"], ["12", "1 breath every 12 seconds"]) },
  { id: "fluid", group: "treat", label: "0.9% sodium chloride, fast", secs: 4, options: o([250, "250 mL"], [500, "500 mL"], [1000, "1000 mL"]) },
  { id: "needle", group: "treat", label: "Needle decompression", secs: 8 },
  { id: "vagal", group: "treat", label: "Vagal manoeuvre (modified Valsalva)", secs: 10 },
  { id: "cool", group: "treat", label: "Temperature control: no fever", secs: 4 },
  { id: "nbm", group: "treat", label: "Nothing by mouth until a swallow screen", secs: 2 },
  { id: "lysis", group: "call", label: "Fibrinolysis contraindication checklist", secs: 10 },
  { id: "telemed", group: "call", label: "Call the telemedicine doctor", secs: 8 },
  { id: "medevac", group: "call", label: "Request medevac", secs: 4, options: o(["p1", "Priority 1"], ["p2", "Priority 2"], ["p3", "Priority 3"]) },
  { id: "handover", group: "call", label: "Hand over and finish the case", secs: 2 },
];
export const ACTION = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
export const CAUSES = o(
  ["hypovolaemia", "Hypovolaemia"], ["hypoxia", "Hypoxia"], ["acidosis", "Hydrogen ion (acidosis)"], ["potassium", "Low or high potassium"], ["hypothermia", "Hypothermia"],
  ["tension", "Tension pneumothorax"], ["tamponade", "Tamponade"], ["toxins", "Toxins"], ["pe", "Thrombosis, lungs"], ["coronary", "Thrombosis, heart"]);
export const PLANS = o(
  ["shock", "Shock, then straight back to CPR"], ["noshock", "No shock: CPR, adrenaline, find the cause"], ["brady", "Atropine, then pacing or an infusion"], ["capture", "Raise the pacing current and recheck the pulse"],
  ["vagal", "Vagal manoeuvre, then adenosine"], ["sync", "Synchronised cardioversion now"], ["slowamio", "Amiodarone over 10 minutes and expert advice"], ["poly", "Unsynchronised shock and magnesium"],
  ["vent", "Breathe every 6 seconds and treat the cause"], ["calcium", "Calcium now to protect the heart"], ["acs", "ECG, aspirin, expert advice, medevac"], ["stroke", "Time last known well, glucose, fast transfer"], ["post", "Post-arrest care"]);
export const ENERGIES = [10, 30, 50, 70, 100, 120, 150, 200, 300, 360];
const SHOCKABLE = new Set(["vf", "vffine", "pvt"]);
const NORMAL = { hr: 78, sbp: 124, dbp: 76, spo2: 97, rr: 15, etco2: 38, temp: 36.7, glucose: 5.8, gcs: 15, pain: 0 };
const DEAD = { hr: 0, sbp: 0, dbp: 0, rr: 0, gcs: 3, spo2: 74, etco2: 8, pain: 0 };

export function createCode(def, { mode = "learn", error = null } = {}) {
  const p = { id: "p", pose: "bed", position: "flat", look: { shirt: "#5b6d78", trousers: "#2f3a44" }, age: 50, sex: "male", weight: 80, ...def.patient, v: { ...NORMAL }, flags: {}, arrest: null, oxygen: null, fluidMl: 0, rhythm: "sinus", wave: trace };
  const s = {
    acls: true, def, mode, error, scenario: { id: def.id, code: def.code, title: def.title, place: "resus", acls: true }, t: 0, patients: [p], active: "p",
    team: Object.fromEntries(TEAM.map((m) => [m.id, { ...m, task: null, left: 0, doing: null, assigned: null, worked: 0 }])),
    cpr: null, lastCpr: null, busy: null, events: [], log: [], comms: [], flags: {}, toast: null, sounds: [], result: null, answers: {}, met: {},
    stage: -1, stageAt: 0, done: [], harms: [], failures: [], defib: { energy: null, sync: false, charged: 0, charging: 0, pacer: { on: false, rate: 70, ma: 0 } },
    clear: false, touching: null, readback: null, airway: null, cycleAt: null, lastAdr: null, adrGaps: [], arrestSecs: 0, flowSecs: 0, noFlow: 0, pauseAt: null, pauses: [], overworked: 0,
    resumes: [], lastShock: null, fast: 0, ended: null, summary: null, manual: false,
  };
  s.clocks = () => clocks(s);
  Object.assign(p.flags, def.flags);
  if (p.flags.igel) s.airway = { type: "igel", by: "dr", rate: "6" };
  enter(s, 0);
  return s;
}
const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
/** Arrest time, time left in the 2-minute cycle, and time since adrenaline. */
function clocks(s) {
  const p = person(s);
  const left = s.cycleAt === null ? null : 120 - (s.t - s.cycleAt);
  const adr = s.lastAdr === null ? null : s.t - s.lastAdr;
  return [["Arrest", p.arrest ? mmss(s.arrestSecs) : "--", false], ["CPR cycle", left === null ? "--" : left > 0 ? mmss(left) : "CHECK", left !== null && left <= 0], ["Adrenaline", adr === null ? "--" : mmss(adr), Boolean(p.arrest) && adr >= 180]];
}
export const person = (s) => s.patients[0];
export const stageOf = (s) => s.def.stages[s.stage];

export function speak(s, who, text) { s.comms.push({ t: s.t, who, text }); s.toast = { who, text, t: s.t, kind: "speech" }; }
export const lower = (x) => x[0].toLowerCase() + x.slice(1);
const note = (s, text, bad) => s.log.push({ t: s.t, text, bad });
const show = (s, title, text, verdict = "ok") => { s.result = { title, text, verdict }; };
function record(s, id, params = {}) { const e = { t: s.t, id, params, stage: s.stage }; s.events.push(e); return e; }

/** Questions about this stage, used by the cases. */
export function ask(s, stage = s.stage) {
  const here = s.events.filter((e) => e.stage === stage);
  const match = (e, m) => !m || Object.entries(m).every(([k, x]) => (Array.isArray(x) ? x.includes(e.params[k]) : e.params[k] === x));
  const all = (id, m) => here.filter((e) => e.id === id && match(e, m));
  return {
    s, p: person(s), all, did: (id, m) => all(id, m)[0], ever: (id, m) => s.events.find((e) => e.id === id && match(e, m)),
    drug: (drug, lo, hi = lo, m = {}) => all("drug", { drug, ...m }).filter((e) => e.params.dose >= lo * 0.98 && e.params.dose <= hi * 1.02 && (!needsFlush(DRUG[drug]) || e.params.flush || e.params.route === "im")),
    shocks: all("shock").filter((e) => e.params.ok), secs: s.t - s.stageAt,
    flow: s.flowSecs - (s.stageFlow || 0), flowSinceShock: s.flowSecs - (s.flowAtShock || 0),
    adrenaline: s.lastAdr !== null && s.t - s.lastAdr <= 300,
    ventilated: Boolean(s.airway && (s.airway.type === "bvm" ? person(s).arrest || s.airway.rate === "6" : s.airway.rate === "6")),
  };
}
export const needsOf = (s) => { const q = ask(s); return stageOf(s).needs.map((n) => ({ ...n, ok: Boolean(n.done(q)) })); };
const named = (s, i = s.stage) => s.events.find((e) => e.stage === i && e.id === "name" && e.params.ok);

function enter(s, i) {
  const st = s.def.stages[i];
  const p = person(s);
  const was = Boolean(p.arrest);
  s.stage = i; s.stageAt = s.t; s.readyAt = null; s.clear = false; s.stageFlow = s.flowSecs;
  p.rhythm = st.rhythm; p.ecgRate = st.rate || st.v?.hr || RHYTHM[NAME_OF[st.rhythm] || st.rhythm].hr;
  if (st.pulse) {
    p.arrest = null; s.noFlow = 0; s.pauseAt = null; s.cycleAt = null;
    if (was) { stopCpr(s, true); Object.assign(p.v, { hr: 96, sbp: 84, dbp: 50, rr: 6, spo2: 90, etco2: 44, gcs: 4 }, st.v); } else Object.assign(p.v, i === 0 ? { ...NORMAL, ...st.v } : st.v);
  } else {
    Object.assign(p.v, DEAD, { temp: p.v.temp, glucose: p.v.glucose });
    p.arrest = { rhythm: "Check patient", since: s.t, noFlow: 0, shocks: 0, lastShock: -999 };
    p.position = "flat"; s.defib.pacer.on = false;
    if (!was) { s.noFlow = 0; s.pauseAt = null; if (i > 0) s.sounds.push("alarm"); }
  }
  paceEffect(s);
  if (st.cue) speak(s, st.cue[0], /CO2/.test(st.cue[1]) && !s.airway ? "The trace looks organised now." : st.cue[1]);
  note(s, `Rhythm change ${i + 1}`);
}
function advance(s, treated) {
  const st = stageOf(s);
  const harm = s.harms.find((h) => h.stage === s.stage);
  s.done[s.stage] = { rhythm: st.rhythm, text: st.treat, ok: treated && !harm, why: harm?.why || (treated ? "" : needsOf(s).filter((n) => !n.ok).map((n) => n.text).join("; ")) };
  if (s.stage + 1 < s.def.stages.length) enter(s, s.stage + 1);
  else finish(s, treated ? "complete" : "treatment came too late");
}

function crit(s, why) {
  if (s.failures.some((f) => f.why === why && s.t - f.t < 60)) return;
  s.failures.push({ t: s.t, text: why, why });
  note(s, `CRITICAL: ${why}`, true);
  show(s, "Critical failure", why, "danger");
  s.sounds.push("alarm");
  s.fast = 0;
  if (s.mode === "assess") finish(s, "stopped by a critical failure");
}
function harm(s, why) { s.harms.push({ t: s.t, stage: s.stage, why }); note(s, why, true); show(s, "Not the right treatment", why, "poor"); }

// ------------------------------------------------------------------- speaking
export function assign(s, who, taskId) {
  if (s.ended) return "The case has ended.";
  const m = s.team[who];
  const t = TASK[taskId];
  const p = person(s);
  if (!m || !t) return "Name one person and give one task.";
  if (m.task) return `${m.name} is still busy.`;
  if ((taskId === "iv" || taskId === "io") && p.flags[taskId]) return `There is already an ${taskId.toUpperCase()} line.`;
  if (taskId === "pads" && p.flags.pads) return "The pads are already on.";
  if (taskId === "cpr" && s.cpr?.by === who) return `${m.name} is already compressing.`;
  speak(s, "You", `${m.name}, ${t.ask}.`);
  m.assigned ??= s.t;
  if (taskId === "cpr" && !p.arrest) { speak(s, m.name, "I can feel a pulse, so I will not start compressions."); return null; }
  if (taskId === "bvm" && !p.arrest && p.v.rr >= 8 && p.v.gcs >= 9) { speak(s, m.name, "The patient is breathing well. I will stand by the airway."); note(s, `${m.name}: standing by the airway`); return null; }
  speak(s, m.name, `${t.reply}.`);
  note(s, `${m.name}: ${lower(t.label)}`);
  record(s, "task", { who, task: taskId });
  // Whoever leaves the chest takes the job of the person who replaces them.
  if (taskId === "cpr" && s.cpr) { const old = s.cpr.by; stopCpr(s); if (m.doing === "bvm") { s.team[old].doing = "bvm"; s.airway.by = old; m.doing = null; } }
  if (taskId === "cpr" && m.doing === "bvm") { const free = TEAM.find((x) => x.id !== who && x.id !== "grace" && !s.team[x.id].task && !s.team[x.id].doing); s.airway.by = free?.id || "dr"; s.team[s.airway.by].doing = "bvm"; m.doing = null; }
  if (s.cpr?.by === who) stopCpr(s);
  Object.assign(m, { task: taskId, pid: "p", left: t.secs });
  s.clear = false;
  return null;
}
function finishTask(s, m) {
  const p = person(s);
  const id = m.task;
  m.task = null;
  if (id === "cpr") startCpr(s, m.id);
  if (id === "pads") { p.flags.pads = p.flags.monitor = true; speak(s, m.name, "Pads on. The trace is on the screen."); }
  if (id === "iv" || id === "io") { p.flags[id] = true; speak(s, m.name, `${id.toUpperCase()} line in and flushed.`); }
  if (id === "record") s.flags.recorder = m.id;
  if (id === "bvm" || id === "igel") {
    for (const x of Object.values(s.team)) if (x.doing === "bvm") x.doing = null;
    m.doing = "bvm"; p.oxygen = "bvm"; p.flags.ventilated = true;
    s.airway = { type: id, by: m.id, rate: null };
    speak(s, m.name, id === "igel" ? "The i-gel is in, the chest rises and I have a CO2 wave. How often shall I breathe?" : p.arrest ? "The chest rises. Two breaths after every 30 compressions." : "The chest rises. How often shall I breathe?");
  }
  if (id === "drug") give(s, m.order);
}
function startCpr(s, who) {
  const p = person(s);
  const m = s.team[who];
  if (!p.arrest) { speak(s, m.name, "I can feel a pulse, so I will not start compressions."); return; }
  if (s.lastCpr !== who) m.worked = 0;
  if (s.pauseAt !== null) { s.pauses.push(s.t - s.pauseAt); s.pauseAt = null; } else if (!s.firstCpr) s.firstCpr = s.t - p.arrest.since;
  if (s.lastShock !== null) { s.resumes.push(s.t - s.lastShock); s.lastShock = null; }
  s.cpr = { by: who, since: s.t }; s.lastCpr = who; m.doing = "cpr"; s.clear = false; s.noFlow = 0;
  s.cycleAt ??= s.t;
  note(s, `Compressions: ${m.name}`);
}
function stopCpr(s, quiet) {
  if (!s.cpr) return;
  const m = s.team[s.cpr.by];
  if (m.doing === "cpr") m.doing = null;
  s.cpr = null;
  if (!quiet && person(s).arrest) s.pauseAt = s.t;
}
export const cprQuality = (s) => { if (!s.cpr) return null; const m = s.team[s.cpr.by]; const tired = Math.max(0, m.worked - 120); return { by: m.name, rate: Math.round(110 + Math.min(12, tired / 6)), depth: Math.max(3.6, 5.5 - tired / 60).toFixed(1), level: Math.max(0.35, 1 - tired / 120), secs: m.worked }; };
/** Resume with a rested compressor if there is one, otherwise the same person. */
export function resumeCpr(s, swap) {
  const pick = swap || !s.lastCpr ? ["ada", "musa", "dr"].find((id) => id !== s.lastCpr && !s.team[id].task) : s.lastCpr;
  return assign(s, pick, "cpr");
}

export function leaderSay(s, id, value) {
  if (s.ended) return "The case has ended.";
  const st = stageOf(s);
  const p = person(s);
  if (id === "name") {
    const right = NAME_OF[st.rhythm] || st.rhythm;
    if (!p.flags.pads) return "There is no trace yet. Ask for the pads and monitor.";
    const ok = value === (p.rhythm === st.rhythm ? right : p.rhythm);
    speak(s, "You", `This is ${RHYTHM[value].name}.`);
    record(s, "name", { value, ok });
    note(s, `Named: ${RHYTHM[value].name}${ok ? "" : " (incorrect)"}`, !ok);
    show(s, "Rhythm", ok ? `Yes. ${RHYTHM[value].look}` : `Look again. ${RHYTHM[value].name}: ${RHYTHM[value].look}`, ok ? "good" : "poor");
  }
  if (id === "plan") {
    const ok = value === st.plan;
    const text = PLANS.find((x) => x.v === value).label;
    speak(s, "You", `The plan: ${text[0].toLowerCase()}${text.slice(1)}. Is everyone clear?`);
    record(s, "plan", { value, ok });
    note(s, `Plan: ${text}${ok ? "" : " (not right for this rhythm)"}`, !ok);
    show(s, "Plan", ok ? "The whole team knows what comes next." : "That plan does not fit this rhythm.", ok ? "good" : "poor");
  }
  if (id === "cause") {
    const ok = value === st.cause;
    const text = CAUSES.find((x) => x.v === value).label;
    speak(s, "You", `I think the cause is: ${text.toLowerCase()}.`);
    record(s, "cause", { value, ok });
    note(s, `Cause: ${text}${ok ? "" : " (not supported by the findings)"}`, !ok);
    show(s, "Cause", ok ? "That fits the findings. Now treat it." : "Nothing found so far supports that.", ok ? "good" : "poor");
  }
  if (id === "ideas") { speak(s, "You", "Does anyone see something I have missed?"); speak(s, "Dr Tunde", s.def.idea || "I agree with the plan. Keep looking for a cause."); record(s, "ideas"); }
  if (id === "summary") { speak(s, "You", "Dr Tunde, please summarise."); speak(s, "Dr Tunde", summaryText(s)); record(s, "summary"); note(s, "Summary requested"); }
  if (id === "stop") {
    speak(s, "You", s.touching ? `Stop! ${nameOf(s.touching)}, step back and do not touch the patient.` : "Stop. Everyone check your hands and your task.");
    if (s.touching) { speak(s, nameOf(s.touching), "Stepping back. Sorry, leader."); s.flags.corrected = true; s.touching = null; note(s, "Unsafe action corrected"); }
  }
  return null;
}
const mins = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
function summaryText(s) {
  const n = s.events.filter((e) => e.id === "shock").length;
  const drugs = s.events.filter((e) => e.id === "drug").map((e) => DRUG[e.params.drug].name);
  return `${mins(s.t)} on the clock. ${n} shock${n === 1 ? "" : "s"}. Medicines: ${drugs.length ? [...new Set(drugs)].join(", ") : "none yet"}. Airway: ${{ bvm: "bag-mask", igel: "i-gel" }[s.airway?.type] || "nothing yet"}.`;
}

// -------------------------------------------------------------- examination
export function act(s, id, value) {
  if (s.ended) return "The case has ended.";
  if (s.busy) return `You are still busy: ${s.busy.label}.`;
  const a = ACTION[id];
  if (!a) return "Unknown action.";
  if (a.options && !a.options.some((x) => x.v === value)) return "Choose an option.";
  const p = person(s);
  if (id === "fluid" && !p.flags.iv && !p.flags.io) return "There is no IV or IO line yet.";
  if (id === "rate" && !s.airway) return "Nobody is breathing for the patient yet.";
  if (id === "pulse" && p.arrest) stopCpr(s);
  const label = a.options ? `${a.label}: ${a.options.find((x) => x.v === value).label}` : a.label;
  s.busy = { id, value, label, left: a.secs, total: a.secs };
  return null;
}
function finishAct(s, { id, value, label }) {
  const p = person(s);
  const st = stageOf(s);
  note(s, label);
  record(s, id, { value });
  const low = p.v.sbp < 90 || p.v.gcs < 14;
  const found = { ...s.def.findings, ...st.findings }[id];
  let text = typeof found === "function" ? found(s) : found;
  if (id === "pulse") text = p.arrest ? "No pulse. Not breathing normally." : `Pulse present, ${Math.round(p.v.hr)} a minute. ${p.v.rr < 8 ? "Hardly breathing." : "Breathing."}`;
  if (id === "stable") text = p.arrest ? "Unresponsive with no pulse." : `BP ${Math.round(p.v.sbp)}/${Math.round(p.v.dbp)}. ${p.v.gcs < 14 ? "Drowsy or confused." : "Alert."} ${st.plan === "post" && p.v.sbp > 90 ? "Blood pressure is holding." : low ? "UNSTABLE: poor perfusion." : "Stable for now."}`;
  if (id === "femoral") text = p.arrest ? "No pulse." : s.defib.pacer.on ? (captured(s) ? `A pulse with every paced beat, ${s.defib.pacer.rate} a minute. Mechanical capture.` : "The pulse is slow and does not match the pacer spikes. No capture.") : "A weak, slow pulse. The pacer is off.";
  if (id === "femoral") s.events.at(-1).params.captured = captured(s);
  if (id === "glucose") text ??= `Glucose ${p.v.glucose} mmol/L.`;
  if (id === "temp") text ??= `Temperature ${p.v.temp} °C.`;
  if (id === "oxygen") { p.oxygen = value === "off" ? null : value; text = value === "off" ? "Oxygen removed." : value === "target" ? "Oxygen adjusted to keep SpO2 between 92 and 98%." : "High-flow oxygen is on."; }
  if (id === "rate") { s.airway.rate = value; text = value === "6" ? "One breath every 6 seconds, just enough to see the chest rise." : value === "3" ? "That is too fast. It raises chest pressure and cuts blood flow." : "That is too slow to keep oxygen up."; }
  if (id === "fluid") { p.fluidMl += value; text = `${value} mL going in under pressure.`; }
  if (id === "telemed") text ??= "The telemedicine doctor has the history and the ECG, and agrees with the plan.";
  if (id === "medevac") text = `Medevac requested: priority ${value.slice(1)}.`;
  const plain = { ecg: "No ST elevation. The tracing is saved.", leads: "All leads connected, gain turned up, second view checked. The trace is real.", listen: "Air entry on both sides. Neck veins normal.", history: "Nothing more to add.", blood: "Potassium 4.3. pH 7.32.", pupils: "Equal and reacting.", vagal: "The rhythm does not change.", needle: "No air comes out. Nothing changes.", befast: "Face, arms and speech are normal.", lkw: "Seen well just before this happened.", cool: "Temperature is being watched. Fever will be prevented.", nbm: "Nothing by mouth until swallowing is checked.", lysis: "Checklist read aloud and recorded for the cardiologist." };
  if (id === "needle" && st.cause !== "tension") harm(s, "Needle decompression was done without signs of a tension pneumothorax.");
  show(s, label, text || plain[id] || "Done.");
  if (id === "handover") finish(s, "handed over");
}

// ---------------------------------------------------------------- medicines
export function order(s, d) {
  if (s.ended) return "The case has ended.";
  const p = person(s);
  const ord = { ...d, dose: Number(d.dose), volume: Number(d.volume) };
  const bad = orderProblem(ord, p);
  if (bad) return bad;
  const m = s.team.grace;
  if (s.readback) return "Answer the last read-back first.";
  if (m.task) return "Nurse Grace is still busy.";
  m.assigned ??= s.t;
  const wrong = s.error === "strength" && !s.flags.slipped && !DRUG[ord.drug].infusion && !DRUG[ord.drug].per;
  if (wrong) s.flags.slipped = true;
  s.readback = { order: ord, heard: wrong ? { ...ord, dose: ord.dose * 10 } : ord, wrong };
  speak(s, "You", `Grace, give ${sayDrug(ord)}${ord.flush ? ", then a 20 mL flush" : ""}.`);
  speak(s, "Nurse Grace", `${sayDrug(s.readback.heard)}${ord.flush ? ", then a 20 mL flush" : ""}. Is that correct?`);
  return null;
}
export function answerReadback(s, yes) {
  const r = s.readback;
  if (!r || s.ended) return null;
  s.readback = null;
  record(s, "loop", { ok: yes !== r.wrong });
  if (!yes) {
    speak(s, "You", "No, stop. Check the order and the label again.");
    if (!r.wrong) { speak(s, "Nurse Grace", "Stopped. Please say the order again."); return null; }
    s.flags.corrected = true;
    note(s, "Wrong dose caught at read-back");
    speak(s, "Nurse Grace", `Thank you. ${sayDrug(r.order)}. Is that correct?`);
    s.readback = { order: r.order, heard: r.order, wrong: false };
    return null;
  }
  speak(s, "You", "Correct. Go ahead.");
  Object.assign(s.team.grace, { task: "drug", pid: "p", left: 6, order: r.heard });
  return null;
}
function give(s, d) {
  const p = person(s);
  const st = stageOf(s);
  const arrest = Boolean(p.arrest);
  speak(s, "Nurse Grace", `${sayDrug(d)} given${d.flush ? " and flushed" : ""}.`);
  note(s, `${sayDrug(d)}${d.flush ? " + flush" : ""}`);
  const e = record(s, "drug", d);
  show(s, "Medicine given", `${sayDrug(d)}.${needsFlush(DRUG[d.drug]) && !d.flush && d.route !== "im" ? " No flush was ordered, so it may not reach the heart." : ""}`);
  if (tenfold(d, p.weight)) { crit(s, `Ten-fold dose error: ${sayDrug(d)}.`); return; }
  const sh = s.events.filter((x) => x.id === "shock" && x.params.arrest).length;
  if (d.drug === "adrenaline" && d.route !== "im") {
    if (!arrest) harm(s, "Adrenaline 1 mg was given as a bolus to a patient with a pulse.");
    else {
      const gap = s.lastAdr === null ? null : s.t - s.lastAdr;
      const early = gap === null ? SHOCKABLE.has(p.rhythm) && sh < 2 : gap < 175;
      s.adrGaps.push({ t: s.t, ok: !early && (gap === null || gap <= 305 || e.stage !== s.adrStage) });
      if (early) note(s, gap === null ? "Adrenaline given before the 2nd shock" : "Adrenaline repeated in under 3 minutes", true);
      s.lastAdr = s.t; s.adrStage = s.stage; s.flags.adrCalled = false;
    }
  }
  if (d.drug === "amiodarone") {
    if (arrest && SHOCKABLE.has(p.rhythm) && sh < 3) { s.adrGaps.push({ t: s.t, ok: false }); note(s, "Amiodarone given before the 3rd shock", true); }
    if (!arrest && d.speed === "push") harm(s, "Amiodarone was pushed fast in a patient with a pulse. It can drop the BP.");
  }
  if (d.drug === "adenosine" && p.rhythm !== "svt") harm(s, "Adenosine is only for a regular, narrow tachycardia here.");
  if (d.drug === "atropine" && arrest) harm(s, "Atropine is not used in cardiac arrest.");
  if (d.drug === "gtn" && (p.v.sbp <= 90 || st.rvInfarct)) harm(s, "GTN was given with low BP or a right ventricular infarct.");
}

// ------------------------------------------------------------- defibrillator
export const captured = (s) => { const c = s.defib.pacer; return Boolean(c.on && stageOf(s).threshold && c.ma >= stageOf(s).threshold && c.rate >= 50); };
function paceEffect(s) {
  const p = person(s);
  const st = stageOf(s);
  const c = s.defib.pacer;
  p.pacing = null;
  if (p.arrest || s.manual) return;
  if (captured(s)) { p.rhythm = "paced"; p.ecgRate = c.rate; p.v.hr = c.rate; } else { p.rhythm = st.rhythm; p.ecgRate = st.rate || st.v?.hr || p.ecgRate; if (c.on && c.ma > 0) p.pacing = c.rate; }
}
export function defib(s, id, value) {
  if (s.ended) return "The case has ended.";
  const p = person(s);
  const d = s.defib;
  if (!p.flags.pads) return "The pads are not on yet.";
  if (id === "energy") { d.energy = value; d.charged = 0; d.charging = 0; }
  if (id === "sync") { d.sync = !d.sync; note(s, d.sync ? "SYNC on" : "SYNC off"); }
  if (id === "charge") {
    if (!d.energy) return "Set the energy first.";
    d.charging = 3; d.charged = 0; s.sounds.push("charge"); speak(s, "You", `Charging to ${d.energy} joules. Keep compressing until I say clear.`); if (!p.arrest) s.comms.at(-1).text = s.toast.text = `Charging to ${d.energy} joules.`;
  }
  if (id === "disarm") { d.charged = d.charging = 0; note(s, "Charge cancelled"); }
  if (id === "clear") {
    stopCpr(s); s.clear = true; speak(s, "You", "Everyone clear. Oxygen away. I am clear, you are clear.");
    if (s.error === "touch" && !s.flags.slipped) { s.flags.slipped = true; s.touching = "musa"; speak(s, "Dr Tunde", "Musa is leaning in to fix the mask!"); }
  }
  if (id === "pacer") {
    Object.assign(d.pacer, value);
    if (d.pacer.on && value.on && !(ask(s).did("pulse") && ask(s).did("stable"))) crit(s, "Pacing was started without checking the pulse and stability.");
    if (s.ended) return null;
    if (value.on !== undefined) note(s, value.on ? "Pacer on" : "Pacer off");
    record(s, "pacer", { ...d.pacer });
    paceEffect(s);
  }
  if (id === "shock") return shock(s);
  return null;
}
function shock(s) {
  const p = person(s);
  const d = s.defib;
  const q = ask(s);
  if (!d.charged) return "The defibrillator is not charged.";
  const r = p.rhythm;
  if (d.sync && p.arrest) return "SYNC is on and the machine cannot find an R wave, so it will not fire. Turn SYNC off.";
  const first = !q.all("shock", { ok: true }).length;
  const j = d.charged;
  const sync = d.sync;
  const unsafe = s.cpr || !s.clear || s.touching || Object.values(s.team).some((m) => m.task === "cpr");
  s.sounds.push("shock");
  Object.assign(d, { charged: 0, sync: false });
  s.clear = false;
  const fits = p.arrest ? SHOCKABLE.has(r) && j >= 120 : { svt: sync && j >= 50 && j <= (first ? 100 : 200), af: sync && j >= 120 && j <= 200, vt: sync && j >= 100 && j <= (first ? 100 : 200), torsades: !sync && j >= 120 }[r] || false;
  const soon = p.arrest && q.shocks.length && s.t - q.shocks.at(-1).t < 100;
  note(s, `Shock ${j} J${sync ? ", synchronised" : ""}`);
  record(s, "shock", { j, sync, rhythm: r, arrest: Boolean(p.arrest), ok: Boolean(fits && !soon && !unsafe) });
  if (p.arrest) { s.lastShock = s.t; s.flowAtShock = s.flowSecs; }
  show(s, `Shock ${j} J`, p.arrest ? "Shock delivered. Go straight back to compressions. Do not check for a pulse now." : "Shock delivered. Check the pulse and rhythm. Press SYNC again before another synchronised shock.");
  if (unsafe) { s.touching = null; return crit(s, "A shock was given while someone was touching the patient."), null; }
  if (!p.arrest && !sync && r !== "torsades") return crit(s, "An unsynchronised shock was given to a patient with a pulse."), null;
  if (!p.arrest && !(q.did("pulse") && q.did("stable"))) return crit(s, "Cardioversion was given without checking the pulse and stability."), null;
  if (p.arrest && !SHOCKABLE.has(r)) harm(s, "A shock was given to a rhythm that cannot be shocked.");
  else if (soon) note(s, "Shock too soon: give 2 minutes of CPR between shocks", true);
  else if (!fits) harm(s, `${j} J is not the right energy${!p.arrest && !["svt", "af", "vt", "torsades"].includes(r) ? ", and this rhythm does not need a shock" : ""}.`);
  return null;
}
export function rhythmCheck(s) {
  if (s.ended) return "The case has ended.";
  if (s.busy) return `You are still busy: ${s.busy.label}.`;
  if (!person(s).arrest) return "The patient has a pulse. Check the pulse and stability instead.";
  if (!person(s).flags.pads) return "The pads are not on yet.";
  stopCpr(s);
  speak(s, "You", "Hold compressions. Rhythm check.");
  s.busy = { id: "check", label: "Rhythm check", left: 3, total: 3 };
  return null;
}
function finishCheck(s) {
  record(s, "check");
  note(s, "Rhythm check");
  s.cycleAt = s.t; s.flags.cycleCalled = false;
  const st = stageOf(s);
  if (!s.manual && needsOf(s).every((n) => n.ok)) { advance(s, true); show(s, "Rhythm check", "The rhythm has changed. Look at the screen, check for a pulse if it is organised, and say what you see."); } else show(s, "Rhythm check", SHOCKABLE.has(st.rhythm) ? "No change. Back on the chest while the machine charges." : "No change. Carry on with CPR.");
}

/** Lets time run fast while nothing needs a decision. */
export function carryOn(s) {
  if (s.ended || s.busy || s.readback) return "Finish what is waiting first.";
  if (person(s).arrest && !s.cpr) return "Nobody is compressing. Start compressions first.";
  s.fast = person(s).arrest ? 125 : 30;
  return null;
}
const SPEED = 14;
export function tick(s, real) {
  let left = s.fast > 0 ? real * SPEED : real;
  while (left > 0 && !s.ended) { const dt = Math.min(0.25, left); const quick = s.fast > 0; left -= dt; step(s, dt); if (quick && !s.fast) left /= SPEED; }
}
function step(s, dt) {
  const p = person(s);
  s.t += dt;
  if (s.fast > 0) s.fast = Math.max(0, s.fast - dt);
  for (const m of Object.values(s.team)) { if (m.doing !== "cpr" && s.lastCpr !== m.id) m.worked = 0; if (m.task) { m.left -= dt; if (m.left <= 0) finishTask(s, m); } if (s.ended) return; }
  if (s.busy) { s.busy.left -= dt; if (s.busy.left <= 0) { const b = s.busy; s.busy = null; if (b.id === "check") finishCheck(s); else finishAct(s, b); if (s.ended) return; } }
  if (s.defib.charging > 0) { s.defib.charging -= dt; if (s.defib.charging <= 0) { s.defib.charging = 0; s.defib.charged = s.defib.energy; } }
  p.artefact = Boolean(s.cpr);
  const st = stageOf(s);
  if (p.arrest) {
    s.arrestSecs += dt;
    if (s.cpr) { s.flowSecs += dt; const m = s.team[s.cpr.by]; const was = m.worked; m.worked += dt; if (was <= 150 && m.worked > 150) { s.overworked += 1; note(s, `${m.name} has compressed for over 2 and a half minutes`, true); } } else { s.noFlow += dt; if (s.noFlow > 30 && s.noFlow - dt <= 30) { crit(s, "No chest compressions for more than 30 seconds without a pulse."); if (s.ended) return; } }
    const level = cprQuality(s)?.level || 0;
    move(p.v, "etco2", s.cpr ? 8 + 14 * level : 6, 1.2 * dt);
    move(p.v, "spo2", s.cpr && s.airway ? 90 : 62, 0.8 * dt);
    if (!s.manual && SHOCKABLE.has(st.rhythm) && s.t - s.stageAt > 120 && !named(s) && !s.events.some((e) => e.stage === s.stage && e.id === "shock") && !s.flags[`slow${s.stage}`]) { s.flags[`slow${s.stage}`] = true; crit(s, "A shockable rhythm was not recognised within 2 minutes."); if (s.ended) return; }
    if (s.flags.recorder && s.cpr && s.cycleAt !== null && s.t - s.cycleAt >= 120 && !s.flags.cycleCalled) { s.flags.cycleCalled = true; s.fast = 0; speak(s, nameOf(s.flags.recorder), "Two minutes. Rhythm check, and change compressor."); }
    if (s.flags.recorder && s.lastAdr !== null && s.t - s.lastAdr >= 180 && !s.flags.adrCalled) { s.flags.adrCalled = true; s.fast = 0; speak(s, nameOf(s.flags.recorder), "Three minutes since adrenaline."); }
  } else {
    const q = ask(s);
    const to = { ...st.v, ...(typeof st.goal === "function" ? st.goal(q) : null) };
    if (captured(s)) Object.assign(to, { hr: s.defib.pacer.rate, sbp: 106, dbp: 64, gcs: 15 });
    if (!s.manual) for (const k of ["sbp", "dbp", "gcs", "rr", "etco2"]) if (to[k] !== undefined) move(p.v, k, to[k], (k === "gcs" ? 0.5 : 2) * dt);
    if (!s.manual && !captured(s) && to.hr) { move(p.v, "hr", to.hr, 4 * dt); }
    if (!s.manual) move(p.v, "spo2", s.airway ? (q.ventilated ? 97 : 88) : p.oxygen === "high" ? Math.max(to.spo2 || 97, 99) : p.oxygen ? Math.max(to.spo2 || 97, 95) : to.spo2 || 97, 1.2 * dt);
  }
  if (s.manual) return;
  const limit = st.limit || (st.pulse ? 420 : 900);
  if (st.pulse && needsOf(s).every((n) => n.ok)) { s.readyAt ??= s.t; if (s.t - s.readyAt > 5 && !s.busy && !s.readback && !st.last) advance(s, true); } else if (s.t - s.stageAt > limit) {
    note(s, st.pulse ? "Treatment was late and the patient got worse" : "The arrest went on too long", true);
    if (st.pulse && s.stage + 1 < s.def.stages.length) { s.harms.push({ t: s.t, stage: s.stage, why: "Treatment was not completed in time." }); advance(s, false); } else { s.done[s.stage] = { rhythm: st.rhythm, text: st.treat, ok: false, why: needsOf(s).filter((n) => !n.ok).map((n) => n.text).join("; ") }; finish(s, "ran out of time"); }
  }
}
function move(v, k, to, by) { v[k] += Math.sign(to - v[k]) * Math.min(Math.abs(to - v[k]), by); }

// ---------------------------------------------------------------- instructor
/** The instructor takes over: the script stops until they hand it back. */
export function direct(s, patch) {
  const p = person(s);
  s.manual = true;
  if (patch.rhythm) { p.rhythm = patch.rhythm; p.ecgRate = RHYTHM[patch.rhythm].hr || 60; if (RHYTHM[patch.rhythm].arrest) patch.pulse = false; else if (patch.pulse === undefined) patch.pulse = true; }
  if (patch.pulse === false && !p.arrest) { Object.assign(p.v, DEAD); p.arrest = { rhythm: "Check patient", since: s.t, noFlow: 0, shocks: 0, lastShock: -999 }; s.noFlow = 0; s.pauseAt = null; s.sounds.push("alarm"); }
  if (patch.pulse && p.arrest) { stopCpr(s, true); p.arrest = null; s.noFlow = 0; s.pauseAt = null; Object.assign(p.v, { ...NORMAL, hr: p.ecgRate || 80 }); }
  Object.assign(p.v, patch.v);
  if (patch.v?.hr) p.ecgRate = patch.v.hr;
  note(s, "Instructor changed the patient");
}
export function backToScript(s) { s.manual = false; enter(s, s.stage); }
export const DISTRACTIONS = [["A relative arrives", "Relative", "That is my brother! What are you doing to him?"], ["The phone rings", "Radio room", "Medical, the operations manager wants an update right now."], ["Equipment fails", "Dr Tunde", "The suction has stopped working."], ["A helper makes an error", "Dr Tunde", "Musa is leaning on the bed rail and touching the patient!"]];
export function distract(s, i) { const [, who, text] = DISTRACTIONS[i]; speak(s, who, text); note(s, `Distraction: ${text}`); if (i === 3) s.touching = "musa"; }

// ------------------------------------------------------------------- scoring
export function nextHint(s) {
  const p = person(s);
  const st = stageOf(s);
  const q = ask(s);
  const m = s.team;
  if (s.touching) return "Musa is touching the patient. Stop him.";
  if (s.readback) return "Listen to the read-back. Confirm it, or stop it if it is wrong.";
  if (p.arrest && !s.cpr && !s.clear && !m.ada.task && !m.musa.task && !m.dr.task && s.busy?.id !== "check") return q.did("pulse") || s.pauses.length || s.stage ? "No pulse: start compressions now." : "Check for a pulse and breathing.";
  if (!p.flags.pads) return "Ask for the pads and monitor.";
  if (s.def.lead && TEAM.some((x) => m[x.id].assigned === null)) return "Give every team member a named job in the first minute.";
  if (!named(s)) return "Say aloud what rhythm you see.";
  if (!q.did("plan", { ok: true })) return "Tell the team the plan.";
  if (p.arrest && cprQuality(s)?.secs > 120) return "Change the compressor.";
  const open = needsOf(s).find((n) => !n.ok);
  if (open) return open.text;
  if (p.arrest) return "Keep compressing for 2 minutes, then check the rhythm.";
  if (s.def.lead && !s.events.some((e) => e.id === "summary")) return "Ask Dr Tunde for a summary.";
  return st.last ? "Hand over and finish the case." : "Keep watching the patient.";
}
export function checklist(s) {
  const d = s.def;
  const items = [];
  const add = (id, text, ok, why = "", module) => items.push({ id, text, ok: Boolean(ok), why: ok ? "" : why, module });
  const ev = (id) => s.events.filter((e) => e.id === id);
  const stages = d.stages.map((st, i) => ({ st, i, done: s.done[i] }));
  if (d.lead) {
    add("roles", "Every team member had a named job within 60 seconds", TEAM.every((m) => s.team[m.id].assigned !== null && s.team[m.id].assigned <= 60), "", "m1");
    add("plan", "The plan was said aloud for each rhythm", stages.every(({ i }) => s.events.some((e) => e.stage === i && e.id === "plan" && e.params.ok)), "", "m1");
    add("input", "Asked the team for ideas", ev("ideas").length, "", "m1");
    add("summary", "Asked for a summary", ev("summary").length, "", "m1");
  }
  if (ev("loop").length) add("loop", "Every medicine read-back was answered correctly", ev("loop").every((e) => e.params.ok), "", "m1");
  if (s.flags.slipped) add("unsafe", "An unsafe action by a helper was corrected", s.flags.corrected, "", "m1");
  if (s.arrestSecs > 20) {
    add("ccf", "Compression fraction above 80%", ccf(s) > 80, `It was ${ccf(s)}%.`, "m1");
    add("pauses", "Every pause in compressions was under 10 seconds", !s.pauses.some((x) => x > 10), `The longest was ${Math.round(Math.max(0, ...s.pauses))} seconds.`, "m1");
    if (s.arrestSecs > 150) add("change", "Compressors changed about every 2 minutes", !s.overworked, "", "m1");
  }
  const shocks = ev("shock");
  if (shocks.length) add("safe", "Every shock was given with everyone clear", !s.failures.some((f) => /touching/.test(f.why)), "", "m4");
  if (shocks.some((e) => SHOCKABLE.has(e.params.rhythm))) add("resume", "CPR restarted straight after each shock", s.resumes.length && s.resumes.every((x) => x <= 10) && s.lastShock === null, "", "m4");
  for (const { st, i } of stages) add(`name${i}`, `Recognised: ${RHYTHM[NAME_OF[st.rhythm] || st.rhythm].name}`, named(s, i), "", "m3");
  for (const { st, i, done } of stages) add(`treat${i}`, st.treat, done?.ok, done ? done.why : "Not reached.", st.module);
  if (s.adrGaps.length) add("timing", "Arrest medicines were given at the right time", s.adrGaps.every((x) => x.ok), "", "m4");
  for (const { st, i } of stages) if (st.cause) add(`cause${i}`, "Named the reversible cause", s.events.some((e) => e.stage === i && e.id === "cause" && e.params.ok), "", "m5");
  return items;
}
export const ccf = (s) => (s.arrestSecs ? Math.round((100 * s.flowSecs) / s.arrestSecs) : null);
export function finish(s, reason) {
  if (s.ended) return;
  const st = stageOf(s);
  if (!s.done[s.stage]) { const need = needsOf(s); const bad = s.harms.find((h) => h.stage === s.stage); s.done[s.stage] = { rhythm: st.rhythm, text: st.treat, ok: need.every((n) => n.ok) && !bad, why: bad?.why || need.filter((n) => !n.ok).map((n) => n.text).join("; ") }; }
  s.ended = reason;
  const items = checklist(s);
  const score = Math.round((100 * items.filter((i) => i.ok).length) / items.length);
  const exact = items.filter((i) => i.ok).length / items.length;
  const treated = s.def.stages.every((_, i) => s.done[i]?.ok);
  s.summary = {
    id: s.def.id, code: s.def.code, title: s.def.title, mode: s.mode, reason, time: Math.round(s.t), items, score, failures: s.failures, treated, pass: !s.failures.length && exact >= 0.9 && treated, ccf: ccf(s),
    longest: s.pauses.length ? Math.round(Math.max(...s.pauses)) : null, log: s.log, rhythms: s.def.stages.map((x) => NAME_OF[x.rhythm] || x.rhythm), finished: s.def.stages.every((_, i) => s.done[i]),
  };
  if (!s.failures.length) s.sounds.push("good");
}
