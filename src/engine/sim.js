// The simulator core: no React, no 3D, no timers of its own. The screen calls
// tick() with real seconds; everything else is a discrete choice by the player.
import { ACTION, TASK, TEAM, actionSecs, describe } from "./catalog.js";
import { DRUG, drugBlocked, drugDanger } from "./drugs.js";
import { summarise } from "./score.js";

const clone = (x) => structuredClone(x);
const NORMAL = { rhythm: "Sinus", hr: 78, sbp: 124, dbp: 78, spo2: 98, rr: 15, etco2: 5, temp: 36.8, glucose: 5.6, gcs: 15, pain: 0 };
const FLOOR = { hr: 0, sbp: 0, dbp: 0, spo2: 30, rr: 0, etco2: 0, temp: 24, glucose: 0.5, gcs: 3, pain: 0 };
const IN_ARREST = new Set(["checkResponse", "headTilt", "jawThrust", "suction", "opa", "npa", "igel", "ventilate", "airway", "startCpr", "resumeCpr", "rhythm", "charge", "shock", "iv", "io", "reversible", "say", "wait", "airwayKit", "tag"]);
const HANDS_FREE = new Set(["say", "charge", "stopCpr", "rhythm", "reversible", "wait", "handover", "diagnose", "resumeCpr"]);

export function createSim(scenario, mode = "training") {
  const patients = scenario.patients.map((p) => ({
    position: "flat", allergies: [], findings: {}, ...clone(stripFns(p)), findingsFn: p.findings || {},
    v: { ...NORMAL, ...p.v }, flags: { ...p.flags }, fluidMl: 0, oxygen: null, arrest: p.arrest ? { rhythm: p.arrest, since: 0, noFlow: 0, shocks: 0, lastShock: -999 } : null,
  }));
  const s = {
    scenario, mode, t: 0, patients, active: patients[0].id,
    team: Object.fromEntries(TEAM.map((m) => [m.id, { ...m, task: null, left: 0, doing: null }])),
    cpr: null, lastCpr: null, charged: false, clearUntil: -1, busy: null,
    events: [], log: [], comms: [], met: {}, failures: [], result: null, toast: null, alerted: {}, answers: {}, rounds: {}, flags: {},
    ended: null, sounds: [],
  };
  if (scenario.opening) speak(s, scenario.opening.who, scenario.opening.text);
  return s;
}

/** A running case as plain data, and back. Only the scenario's own functions are left out. */
export const freeze = (s) => ({ ...s, scenario: s.scenario.id, patients: s.patients.map(({ findingsFn, ...p }) => p) });
export function thaw(data, scenario) {
  return { ...data, scenario, patients: data.patients.map((p) => ({ ...p, findingsFn: scenario.patients.find((x) => x.id === p.id)?.findings || {} })) };
}

function stripFns(p) {
  const { findings, ...rest } = p;
  return rest;
}

export const patient = (s, id = s.active) => s.patients.find((p) => p.id === id);
const memberName = (id) => TEAM.find((m) => m.id === id)?.name || id;

export function speak(s, who, text) {
  s.comms.push({ t: s.t, who, text });
  s.toast = { who, text, t: s.t, kind: "speech" };
}

// ------------------------------------------------------------------ queries
const matches = (ev, m) => !m || (typeof m === "function" ? m(ev.params, ev) : Object.entries(m).every(([k, val]) => (Array.isArray(val) ? val.includes(ev.params[k]) : ev.params[k] === val)));

/** Read-only questions about what has happened, used by scenario checklists. */
export function query(s) {
  const all = (id, m, pid) => s.events.filter((e) => e.id === id && !e.failed && (!pid || e.pid === pid) && matches(e, m));
  const q = {
    s,
    all,
    did: (id, m, pid) => all(id, m, pid)[0],
    n: (id, m, pid) => all(id, m, pid).length,
    drug: (drug, { min = 0, max = Infinity, route } = {}, pid) => all("drug", (p) => p.drug === drug && p.dose >= min * 0.98 && p.dose <= max * 1.02 && (!route || route.includes(p.route)), pid),
    asked: (task) => s.events.find((e) => e.id === "task" && e.params.task === task),
    right: (task, qid) => s.answers[`${task}.${qid}`]?.ok === true,
    allRight: (task) => s.scenario.tasks.find((x) => x.id === task).questions.every((x) => q.right(task, x.id)),
    access: (pid) => all("iv", null, pid)[0] || all("io", null, pid)[0],
    oxygen: (pid) => all("oxygen", { dose: "nrb15" }, pid)[0],
  };
  return q;
}

// ------------------------------------------------------------------ actions
/** Starts an action. Returns a message when it cannot start, otherwise null. */
export function perform(s, id, params = {}) {
  if (s.ended) return "The scenario has ended.";
  if (s.busy) return `You are still busy: ${s.busy.label}.`;
  const a = ACTION[id];
  if (!a) return "Unknown action.";
  const missing = a.steps.find((x) => !x.options.some((opt) => opt.v === params[x.key]));
  if (missing) return missing.label;
  if (s.cpr?.by === "you" && !HANDS_FREE.has(id)) return "Your hands are on the chest. Ask someone to take over first.";
  const p = patient(s);
  if (id === "shock" && !p.flags.pads) return "The defibrillator pads are not on yet. Ask a teammate.";
  if ((id === "charge" || id === "rhythm") && !p.flags.pads) return "The defibrillator pads are not on yet. Ask a teammate.";
  if (id === "ecgRead" && !p.flags.ecg) return "Record a 12-lead ECG first.";
  if (id === "fluid" && !p.flags.iv && !p.flags.io) return "There is no IV or IO access yet.";
  if (id === "startCpr" && s.cpr) return `${memberName(s.cpr.by)} is already doing compressions.`;
  if ((id === "startCpr" || id === "resumeCpr") && !p.arrest) return finishNow(s, id, params, "Compressions were attempted on a patient who has a pulse.");
  if (id === "resumeCpr" && s.cpr) return "Compressions are already running.";
  let secs = actionSecs(id, params);
  if (id === "shock" && !s.charged) secs += 6;
  if (id === "rhythm") stopCpr(s);
  begin(s, { id, params: { ...params }, pid: p.id, label: describe(id, params), secs });
  return null;
}

function finishNow(s, id, params, why) {
  const ev = record(s, id, params, s.active);
  fail(s, ev, why);
  return null;
}

export function giveDrug(s, d) {
  if (s.ended) return "The scenario has ended.";
  if (s.busy) return `You are still busy: ${s.busy.label}.`;
  if (s.cpr?.by === "you") return "Your hands are on the chest. Ask someone to take over first.";
  const p = patient(s);
  const blocked = drugBlocked(p, d);
  if (blocked) return blocked;
  const drug = DRUG[d.drug];
  const route = d.route.toUpperCase();
  begin(s, { id: "drug", params: { ...d }, pid: p.id, label: `${drug.name} ${d.dose} ${drug.unit} ${route.length > 3 ? d.route : route}`, secs: s.flags.drawn ? 8 : 20 });
  s.flags.drawn = false;
  return null;
}

function begin(s, job) {
  if (s.cpr?.by === "you" && job.id !== "wait") stopIfNeeded(s, job.id);
  s.busy = { ...job, left: job.secs, total: job.secs };
}
function stopIfNeeded(s, id) {
  if (id === "handover") stopCpr(s);
}

export function assign(s, who, taskId) {
  if (s.ended) return "The scenario has ended.";
  const m = s.team[who];
  const task = TASK[taskId];
  if (!m || !task) return "Name one person and give one task.";
  if (m.task) return `${m.name} is still busy with the last task.`;
  const p = patient(s);
  if (taskId === "cpr" && s.cpr?.by === who) return `${m.name} is already doing compressions.`;
  if (s.scenario.hazard && !s.flags.safe) return "Nobody can reach the casualties until the area is safe.";
  speak(s, "You", `${m.name}, ${task.ask}.`);
  if (taskId === "cpr" && !p.arrest) {
    speak(s, m.name, "I can feel a pulse, so I will not start compressions.");
    return null;
  }
  if (s.cpr?.by === who) stopCpr(s);
  if (m.doing) m.doing = null;
  m.task = taskId;
  m.pid = p.id;
  m.left = task.secs;
  speak(s, m.name, `${task.reply}.`);
  const ev = record(s, "task", { who, task: taskId }, p.id);
  ev.label = `Asked ${m.name} to ${task.label.toLowerCase()}`;
  s.log.push({ t: s.t, text: ev.label });
  review(s);
  return null;
}

/** Answers one question in a case task. Each question is answered once. */
export function answer(s, taskId, qid, value) {
  const task = s.scenario.tasks?.find((x) => x.id === taskId);
  const item = task?.questions?.find((x) => x.id === qid);
  const key = `${taskId}.${qid}`;
  if (!item || s.answers[key] || s.ended) return null;
  const chosen = item.options?.[value];
  const ok = item.options ? value === item.answer : Math.abs(Number(value) - item.answer) <= (item.tol ?? item.answer * 0.02) + 1e-9;
  s.answers[key] = { ok, value };
  s.t += item.secs ?? 10;
  const ev = record(s, "answer", { task: taskId, q: qid, ok }, s.active);
  s.log.push({ t: s.t, text: `${task.label}: ${item.short || item.q} ${ok ? "" : "(incorrect)"}`.trim(), bad: !ok });
  const danger = !ok && item.danger?.[value];
  if (danger) fail(s, ev, danger);
  review(s);
  return s.answers[key];
}

/** One hour of prolonged care: the player picks what to do, then time moves on. */
export function submitRound(s, taskId, picks) {
  const task = s.scenario.tasks.find((x) => x.id === taskId);
  const i = s.rounds[taskId]?.length || 0;
  const round = task.rounds[i];
  if (!round || s.ended) return null;
  const missed = round.need.filter((x) => !picks.includes(x));
  const harm = picks.filter((x) => round.harm?.[x]);
  (s.rounds[taskId] ||= []).push({ picks, missed, harm, ok: !missed.length && !harm.length });
  s.t = Math.max(s.t, 0) + 3600;
  const ev = record(s, "round", { task: taskId, i, ok: !missed.length && !harm.length }, s.active);
  s.log.push({ t: s.t, text: `Hour ${i + 1} review ${ev.params.ok ? "complete" : "incomplete"}`, bad: !ev.params.ok });
  if (harm.length) fail(s, ev, round.harm[harm[0]]);
  Object.assign(patient(s).v, task.rounds[i + 1]?.v || {});
  review(s);
  return s.rounds[taskId][i];
}

export function selectPatient(s, id) {
  if (!s.busy && patient(s, id)) s.active = id;
}

// ------------------------------------------------------------------- effects
function record(s, id, params, pid, by = "you") {
  const ev = { t: s.t, id, params, pid, by };
  s.events.push(ev);
  return ev;
}

function fail(s, ev, why) {
  ev.failed = true;
  const text = ev.label || (ACTION[ev.id] ? describe(ev.id, ev.params) : ev.id === "drug" ? drugLabel(ev.params) : "Decision");
  s.failures.push({ t: s.t, text, why });
  s.result = { title: text, text: why, verdict: "danger", note: "Critical safety failure" };
  s.sounds.push("alarm");
}
const drugLabel = (d) => `${DRUG[d.drug].name} ${d.dose} ${DRUG[d.drug].unit} ${d.route.length > 2 ? d.route : d.route.toUpperCase()}`;

function stopCpr(s) {
  if (!s.cpr) return;
  s.lastCpr = s.cpr.by;
  if (s.team[s.cpr.by]) s.team[s.cpr.by].doing = null;
  s.cpr = null;
}
function startCpr(s, by) {
  stopCpr(s);
  s.cpr = { by, since: s.t };
  s.clearUntil = -1;
  if (s.team[by]) s.team[by].doing = "cpr";
}

const SHOWN = new Set(["rhythm", "ecg", "monitor", "telemed"]);
const JUDGED = new Set(["ecgRead", "diagnose", "tag"]);
function complete(s, job) {
  const p = patient(s, job.pid);
  const ev = record(s, job.id, job.params, job.pid);
  ev.label = job.label;
  const why = danger(s, p, ev);
  s.log.push({ t: s.t, text: `${s.patients.length > 1 ? `${p.name}: ` : ""}${job.label}${why ? " (DANGER)" : ""}`, bad: Boolean(why) });
  if (why) {
    fail(s, ev, why);
    s.scenario.onDanger?.(s, p, ev, api(s));
    review(s);
    return;
  }
  const text = apply(s, p, ev);
  s.scenario.on?.(s, p, ev, api(s));
  const before = Object.keys(s.met).length;
  review(s);
  const found = finding(s, p, ev);
  // `open` marks plain clinical findings, the only results an assessment shows.
  const open = !JUDGED.has(ev.id) && (Boolean(found) || SHOWN.has(ev.id));
  s.result = { title: job.label, open, text: found || text || "Done.", ...judge(s, p, ev, Object.keys(s.met).length > before) };
}

function danger(s, p, ev) {
  const own = s.scenario.unsafe?.(ev, p, s, query(s));
  if (own) return own;
  if (ev.id === "drug") return drugDanger(p, ev.params);
  if (ev.id === "shock") {
    if (s.cpr || s.clearUntil < s.t - 1) return "A shock was delivered without checking that everyone was clear. Pause compressions and say \"stand clear, oxygen away\" first.";
    if (!p.arrest) return "A patient with a pulse was shocked.";
  }
  if (ev.id === "needle" && !p.flags.tension) return "The chest was needled with no tension pneumothorax on that side, which can cause one.";
  if (ev.id === "needle" && ev.params.side !== p.flags.tension) return "The wrong side of the chest was needled.";
  if (ev.id === "needle" && ev.params.site === "7th") return "A needle that low can injure the liver or spleen.";
  if (ev.id === "burns" && ev.params.how === "ice") return "Ice deepens a burn and chills the patient. Use cool running water.";
  return null;
}

function apply(s, p, ev) {
  const { id, params } = ev;
  const f = p.flags;
  switch (id) {
    case "monitor": f.monitor = true; return "Leads, oxygen probe, cuff and capnography attached. The monitor is reading.";
    case "ecg": f.ecg = true; return p.arrest ? `The trace shows ${p.arrest.rhythm}. A 12-lead adds nothing during an arrest.` : p.ecgText || "Sinus rhythm. No acute changes.";
    case "ecgRead": return params.dx === (p.ecgAnswer || "normal") ? "That matches the trace." : "Look at the trace again: that does not match.";
    case "oxygen": p.oxygen = params.dose === "none" ? null : params.dose; return params.dose === "none" ? "Room air. Saturations will be watched." : "Oxygen is flowing.";
    case "ventilate": f.ventilated = params.rate; return params.rate === "25" ? "That is too fast. It traps air and lowers the blood pressure." : "The chest rises with each breath.";
    case "igel": f.igel = params.size; return p.v.gcs > 8 && !p.arrest ? "The patient gags and pushes it away." : "The airway is in. The chest rises and capnography shows a trace.";
    case "opa": return p.v.gcs > 8 && !p.arrest ? "The patient gags. Take it out." : "The airway is in place.";
    case "sitUp": p.position = "sit"; return "The patient is sitting up.";
    case "lieFlat": p.position = params.legs === "raised" ? "legs" : "flat"; return "The patient is lying flat.";
    case "recovery": p.position = "side"; return "The patient is on their side with an open airway.";
    case "iv": f.iv = true; return "Cannula in the forearm, flushing well.";
    case "io": f.io = true; return "IO needle in the proximal tibia, flushing well.";
    case "fluid": {
      const ml = params.volume === "30kg" ? p.weight * 30 : params.volume === "70kg" ? p.weight * 70 : params.volume;
      p.fluidMl += ml;
      return `${ml} mL given. Total so far: ${p.fluidMl} mL.`;
    }
    case "needle": f.tension = null; return "A hiss of air. Breathing eases and the neck veins settle.";
    case "startCpr": startCpr(s, "you"); return "You are compressing: hard, fast, full recoil. Hand over before you tire.";
    case "resumeCpr": startCpr(s, s.lastCpr && s.lastCpr !== "you" && !s.team[s.lastCpr].task ? s.lastCpr : "you"); return `Compressions restarted by ${s.cpr.by === "you" ? "you" : memberName(s.cpr.by)}.`;
    case "stopCpr": stopCpr(s); return "Compressions stopped.";
    case "rhythm": return p.arrest ? { VF: "Ventricular fibrillation: shockable.", PEA: "Organised rhythm but no pulse: PEA, not shockable.", Asystole: "Asystole: not shockable." }[p.arrest.rhythm] : "Organised rhythm with a pulse.";
    case "charge": s.charged = true; s.sounds.push("charge"); return "Charged and ready.";
    case "say":
      if (params.line === "clear") { stopCpr(s); s.clearUntil = s.t + 30; return "Everyone steps back. Oxygen is moved away."; }
      return "The team has heard you.";
    case "shock": return shock(s, p, ev);
    case "warm": f.warm = params.how; return "Done. The patient is out of the wind and covered.";
    case "medevac": return "The request is logged and the coordinator is arranging transport.";
    case "telemed": return s.scenario.advice || "The topside doctor agrees with your plan and wants an update in 15 minutes.";
    case "document": return "Times, findings, treatments and decisions are written down.";
    case "tag": p.tag = params.colour; return `${p.name} is tagged ${params.colour}.`;
    case "coolPt": return { immersion: "He is in cold water up to the chest, with someone holding his head.", packs: "Ice packs are in place. The skin is wet and the fan is on.", cloth: "A damp cloth will not bring the temperature down.", stop: `Cooling stopped at ${p.v.temp.toFixed(1)} °C.` }[params.how];
    case "limbCare": return params.level === "heart" ? "Tight items are off and the limb is level with the heart." : "Tight items are off, but that height reduces blood flow to the swollen muscle.";
    case "catheter": return "The catheter is draining. Volume and colour will be recorded every hour.";
    case "airwayKit": return "Suction, bag-mask, i-gels and airways are laid out and checked.";
    case "handover": end(s, "handed over"); return "Handed over.";
    default: return null;
  }
}

function shock(s, p, ev) {
  s.charged = false;
  s.sounds.push("shock");
  if (ev.params.sync === "on") { ev.effective = false; return "Nothing happened: with SYNC on, the machine cannot find a beat to follow in this rhythm."; }
  if (p.arrest.rhythm !== "VF") { ev.effective = false; return "This rhythm does not respond to shocks. Return to compressions."; }
  const a = p.arrest;
  ev.effective = ev.params.joules >= 150 && s.t - a.lastShock >= 75;
  if (ev.effective) { a.shocks += 1; a.lastShock = s.t; ev.nth = a.shocks; }
  return ev.effective ? `Shock ${a.shocks} delivered. Go straight back to compressions.` : ev.params.joules < 150 ? "Shock delivered, but the energy is too low for this device." : "Shock delivered too soon. Give 2 minutes of compressions between shocks.";
}

/** Changes a scenario may make to a patient. */
function api(s) {
  return {
    q: query(s),
    speak: (who, text) => speak(s, who, text),
    end: (reason) => end(s, reason),
    rosc(p, v) {
      p.arrest = null;
      p.flags.rosc = s.t;
      stopCpr(s);
      Object.assign(p.v, NORMAL, { hr: 98, sbp: 104, dbp: 64, spo2: 93, rr: 10, etco2: 5.6, gcs: 5 }, v);
      s.sounds.push("good");
    },
    arrest(p, rhythm) {
      if (p.arrest) return;
      p.arrest = { rhythm, since: s.t, noFlow: 0, shocks: 0, lastShock: -999 };
      p.v.gcs = 3;
      speak(s, "Ngozi", `${p.name} has no pulse!`);
      s.sounds.push("alarm");
    },
  };
}

// ------------------------------------------------------------------ findings
function finding(s, p, ev) {
  const own = p.findingsFn[ev.id];
  if (own) {
    const text = typeof own === "function" ? own(p, s, ev) : own;
    if (text) return text;
  }
  const { v } = p;
  const r = Math.round;
  switch (ev.id) {
    case "checkResponse": return p.arrest ? "No response to voice or a firm shake. Not breathing normally. This is cardiac arrest." : v.gcs >= 14 ? "Awake and talking. Breathing." : "Drowsy, but responds and is breathing.";
    case "bleeding": return "No catastrophic bleeding.";
    case "airway": return v.gcs <= 8 ? "Not protecting the airway." : "Clear. Speaking.";
    case "breathing": return p.arrest ? "No normal breathing." : `Rate ${r(v.rr)}, SpO2 ${r(v.spo2)}%. Equal air entry on both sides.`;
    case "circulation": return p.arrest ? "No pulse." : `Pulse ${r(v.hr)}, BP ${r(v.sbp)}/${r(v.dbp)}. Capillary refill ${v.sbp < 95 ? 4 : 2} seconds.`;
    case "disability": return `GCS ${r(v.gcs)}. Pupils equal and reacting.`;
    case "exposure": return "No other injury or rash.";
    case "history": return p.history || "Nothing more to add.";
    case "glucose": return `Glucose ${v.glucose.toFixed(1)} mmol/L.`;
    case "temperature": return `Temperature ${v.temp.toFixed(1)} °C.`;
    case "malaria": return "Malaria rapid test negative.";
    case "pregnancy": return p.sex === "female" ? "Pregnancy test negative." : "Not applicable to this patient.";
    case "peakFlow": return "Peak flow is normal.";
    case "limb": return "No tension, pain on stretch or loss of feeling.";
    case "logRoll": return "Nothing found on the back.";
    case "neuro": return "Power, sensation, reflexes and coordination are normal.";
    default: return null;
  }
}

function judge(s, p, ev, met) {
  const { id, params } = ev;
  if (id === "ecgRead" && params.dx !== (p.ecgAnswer || "normal")) return { verdict: "poor", note: "Not the right reading." };
  if (id === "diagnose" && s.scenario.dx && params.dx !== s.scenario.dx) return { verdict: "poor", note: "That does not fit the findings." };
  if (id === "tag" && p.triage && params.colour !== p.triage) return { verdict: "poor", note: p.triageWhy };
  if (id === "shock" && !ev.effective) return { verdict: "poor", note: "That shock did not help." };
  const next = nextItem(s);
  // Slow actions of no use in an arrest are never praised, however tidy they look.
  if (p.arrest && !IN_ARREST.has(id) && id !== "drug" && !met) return { verdict: "poor", note: "Not a priority during cardiac arrest: compressions, shocks and reversible causes come first." };
  if (met) return { verdict: "good", note: "Good. That was needed." };
  if (next?.critical && next.limit && s.t > next.limit && actionSecs(id === "drug" ? "say" : id, params) >= 25) return { verdict: "poor", note: `Something more urgent is waiting: ${next.text}.` };
  return { verdict: "ok", note: "Noted." };
}

// ------------------------------------------------------------------ progress
export function nextItem(s) {
  return s.scenario.checklist.find((c) => s.met[c.id] === undefined && (!c.when || c.when(query(s), s)));
}

function review(s) {
  const q = query(s);
  for (const c of s.scenario.checklist) {
    if (s.met[c.id] === undefined && c.done(q, s)) s.met[c.id] = s.t;
  }
}

export function end(s, reason) {
  if (s.ended) return;
  review(s);
  s.busy = null;
  stopCpr(s);
  s.ended = { reason, t: s.t };
  s.summary = summarise(s);
}

/** Compression quality fades as one person tires. */
export function cprQuality(s) {
  if (!s.cpr) return null;
  const tired = Math.min(1, Math.max(0, (s.t - s.cpr.since - 110) / 130));
  return { by: s.cpr.by === "you" ? "You" : memberName(s.cpr.by), rate: Math.round(112 - 16 * tired), depth: +(5.6 - 1.5 * tired).toFixed(1), level: 1 - 0.65 * tired };
}

export function clockSpeed(s) {
  return s.busy ? Math.max(1, s.busy.total / 6) : 1;
}

export function tick(s, realSecs) {
  if (s.ended) return;
  let left = realSecs * clockSpeed(s);
  if (s.busy) left = Math.min(left, s.busy.left);
  const chunk = Math.max(1, left / 120);
  while (left > 1e-6 && !s.ended) {
    const dt = Math.min(chunk, left);
    left -= dt;
    advance(s, dt);
  }
  if (s.busy && s.busy.left <= 1e-6 && !s.ended) {
    const job = s.busy;
    s.busy = null;
    complete(s, job);
  }
}

function advance(s, dt) {
  s.t += dt;
  if (s.busy) s.busy.left -= dt;
  for (const m of Object.values(s.team)) {
    if (!m.task) continue;
    m.left -= dt;
    if (m.left <= 0) teamDone(s, m);
  }
  for (const p of s.patients) drift(s, p, dt);
  s.scenario.tick?.(s, dt, api(s));
  review(s);
  const next = nextItem(s);
  if (next?.critical && next.limit && s.t > next.limit && !s.alerted[next.id]) {
    s.alerted[next.id] = true;
    if (s.mode === "training") s.toast = { who: "Critical action overdue", text: next.text, t: s.t, kind: "overdue" };
  }
  if (s.t > (s.scenario.maxSecs || 1500)) end(s, "time ran out");
}

function teamDone(s, m) {
  const task = TASK[m.task];
  const p = patient(s, m.pid);
  m.task = null;
  if (task.id === "cpr") {
    if (p.arrest) startCpr(s, m.id);
    return;
  }
  if (task.done) speak(s, m.name, task.done);
  const f = p.flags;
  if (task.id === "defib") { f.pads = true; f.monitor = true; record(s, "pads", {}, p.id, m.id); }
  if (task.id === "bvm") { m.doing = "bvm"; f.ventilated = p.arrest ? "30:2" : "10"; record(s, "ventilate", { rate: f.ventilated }, p.id, m.id); }
  if (task.id === "oxygen") { p.oxygen = "nrb15"; record(s, "oxygen", { dose: "nrb15" }, p.id, m.id); }
  if (task.id === "monitor") { f.monitor = true; record(s, "monitor", {}, p.id, m.id); }
  if (task.id === "iv") { f.iv = true; record(s, "iv", {}, p.id, m.id); }
  if (task.id === "draw") s.flags.drawn = true;
  if (task.id === "stretcher") s.flags.stretcher = true;
}

function drift(s, p, dt) {
  const { v } = p;
  if (p.deceased) return;
  if (p.arrest) {
    const a = p.arrest;
    const quality = p.id === s.active ? cprQuality(s) : null;
    a.noFlow += quality ? dt * (1 - quality.level) * 0.2 : dt;
    v.etco2 = quality ? 1.2 + 1.3 * quality.level : 0.9;
    if (a.rhythm === "VF" && a.noFlow > 420) a.rhythm = "Asystole";
    if (a.noFlow > 600) end(s, "the patient died");
    return;
  }
  const targets = s.scenario.targets?.(p, s, query(s)) || {};
  for (const [key, [target, perMin]] of Object.entries(targets)) {
    const move = (perMin * dt) / 60;
    v[key] = Math.abs(target - v[key]) <= move ? target : v[key] + Math.sign(target - v[key]) * move;
    if (FLOOR[key] !== undefined) v[key] = Math.max(FLOOR[key], v[key]);
  }
  if (v.sbp < 45 || v.spo2 < 45) api(s).arrest(p, "PEA");
}

export { NORMAL };
