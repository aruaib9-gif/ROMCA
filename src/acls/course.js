// The ACLS course record: what is open, what is passed, and the certificate.
// Pure functions over one learner's record. Saving is at the bottom.
import { MODULES, QUESTIONS, TOPICS, SKILLS } from "./content.js";
import { MEGACODES } from "./cases.js";
import { shuffle } from "./rhythms.js";

export const WRITTEN_PASS = 21;
export const WRITTEN_SECS = 45 * 60;
export const PRACTICE_NEEDED = 3;
export const STAGES = [["pre", "Pre-course"], ["learn", "Learning modules"], ["practice", "Practice megacodes"], ["skills", "Skills stations"], ["written", "Written test"], ["mega", "Megacode assessment"], ["fix", "Remediation"], ["result", "Result and certificate"]];
export const PARTS = { bls: "Station 1: BLS and defibrillation", airway: "Station 2: airway", written: "Written test", mega: "Megacode assessment" };

export const newLearner = (profile) => ({
  profile, startedAt: now(), selfCheck: null, pretest: null, modules: {}, practice: {}, parts: { bls: part(), airway: part(), written: part(), mega: part() },
  stageAt: {}, unlocked: false, test: null, handsOn: null, certificate: null, sheets: [], place: null,
});
const part = () => ({ attempts: [], extra: 0, fix: [] });
const now = () => new Date().toISOString();

export const moduleDone = (c, id) => Boolean(c.modules[id]?.checkAt);
/** Where a refresh leads. A case or station that was running starts again from its first page. */
export function reopenPage(page, args) {
  if (page === "station") return { page: "skills", args: {} };
  if (page === "code" || page === "brief") return args.ctx?.kind === "mega" ? { page: "megaIntro", args: {} } : { page: "brief", args };
  return { page, args };
}
export const moduleOpen = (c, id) => { const i = MODULES.findIndex((m) => m.id === id); return stageOpen(c, "learn") && (c.unlocked || i === 0 || moduleDone(c, MODULES[i - 1].id)); };
export const practiceCount = (c) => Object.values(c.practice).reduce((a, b) => a + b, 0);
/** passed, ready, retake, fix (modules to repeat) or instructor (no attempts left). */
export function partStatus(c, id) {
  const p = c.parts[id];
  if (p.attempts.some((a) => a.pass)) return "passed";
  const n = p.attempts.length;
  if (!n) return "ready";
  if (n >= 2 + p.extra) return "instructor";
  return p.fix.length ? "fix" : "retake";
}
const allParts = (c) => Object.keys(PARTS).every((id) => partStatus(c, id) === "passed");
export function stageDone(c, id) {
  return { pre: Boolean(c.selfCheck && c.pretest), learn: MODULES.every((m) => moduleDone(c, m.id)), practice: practiceCount(c) >= PRACTICE_NEEDED, skills: partStatus(c, "bls") === "passed" && partStatus(c, "airway") === "passed", written: partStatus(c, "written") === "passed", mega: partStatus(c, "mega") === "passed", fix: allParts(c), result: Boolean(c.certificate) }[id];
}
export function stageOpen(c, id) {
  if (c.unlocked && id !== "result" && id !== "fix") return true;
  if (id === "fix") return Object.keys(PARTS).some((x) => ["fix", "retake", "instructor"].includes(partStatus(c, x)));
  const order = ["pre", "learn", "practice", "skills", "written", "mega"];
  if (id === "result") return order.every((x) => stageDone(c, x));
  return order.slice(0, order.indexOf(id)).every((x) => stageDone(c, x));
}
export const stageState = (c, id) => (stageDone(c, id) && (id !== "fix" || stageOpen(c, "result")) ? (id === "fix" && !Object.values(c.parts).some((p) => p.attempts.length > 1) ? "not needed" : "complete") : stageOpen(c, id) ? "open" : "locked");
/** Dates each stage the first time it is complete. */
export function stamp(c) { for (const [id] of STAGES) if (!c.stageAt[id] && id !== "fix" && stageDone(c, id)) c.stageAt[id] = now(); return c; }

// ---------------------------------------------------------------- learning
export function finishCheck(c, id, caseId, allCases) {
  const m = (c.modules[id] ||= { passed: [] });
  m.passed ||= [];
  if (!m.passed.includes(caseId)) m.passed.push(caseId);
  if (allCases.every((x) => m.passed.includes(x))) {
    m.checkAt ||= now();
    // A repeated check clears that module from any remediation list.
    for (const p of Object.values(c.parts)) p.fix = p.fix.filter((x) => x !== id);
    m.passed = [];
  }
  return stamp(c);
}
export function suggested(c) {
  const list = [];
  for (const s of SKILLS) if ((c.selfCheck?.[s.id] || 5) <= 2) list.push(...s.modules);
  for (const [id, [ok, n]] of Object.entries(c.pretest?.topics || {})) if (ok / n < 0.84) list.push(...TOPICS[id][1]);
  return [...new Set(list)].sort((a, b) => a.slice(1) - b.slice(1));
}

// ------------------------------------------------------------- written test
/** A paper: question numbers and, for each, the shuffled option order. */
export const newPaper = (n = 25, rng = Math.random) => ({ startedAt: Date.now(), questions: shuffle(QUESTIONS.map((_, i) => i), rng).slice(0, n).map((i) => ({ i, order: shuffle([0, 1, 2, 3], rng) })), answers: {}, flags: {} });
export function markPaper(paper) {
  const topics = {};
  let right = 0;
  for (const { i } of paper.questions) { const t = (topics[QUESTIONS[i].topic] ||= [0, 0]); t[1] += 1; if (paper.answers[i] === 0) { t[0] += 1; right += 1; } }
  return { right, total: paper.questions.length, topics, pass: right >= WRITTEN_PASS };
}
export const weakModules = (topics) => [...new Set(Object.entries(topics).filter(([, [ok, n]]) => ok < n).flatMap(([id]) => TOPICS[id][1]))];

// -------------------------------------------------------------- assessments
export function startAttempt(c, id, extra = {}) { c.parts[id].attempts.push({ at: now(), pass: false, pending: true, ...extra }); return c.parts[id].attempts.length - 1; }
export function finishAttempt(c, id, result, fix) {
  const p = c.parts[id];
  const a = p.attempts.at(-1);
  if (!a?.pending) return c;
  Object.assign(a, result, { pending: false });
  p.fix = a.pass ? [] : fix;
  return stamp(c);
}
/** An attempt left half done (page closed) counts as not passed. */
export function closePending(c) {
  for (const [id, p] of Object.entries(c.parts)) { const a = p.attempts.at(-1); if (a?.pending && !(id === "written" && c.test)) { a.pending = false; a.note = "Not finished"; p.fix = a.pass ? [] : { bls: ["m1"], airway: ["m2"], written: ["m1"], mega: ["m1"] }[id]; } }
  return c;
}
export const megaFix = (sum) => { const list = [...new Set(sum.items.filter((i) => !i.ok && i.module).map((i) => i.module))]; if (sum.failures.some((f) => /cardioversion|unsynchronised/i.test(f.why))) list.push("m7"); if (sum.failures.some((f) => /Pacing/.test(f.why))) list.push("m6"); if (sum.failures.some((f) => /touching|shockable/.test(f.why))) list.push("m4"); return [...new Set(list.length ? list : ["m1"])]; };
export const pickMegacode = (c, rng = Math.random) => { const last = c.parts.mega.attempts.at(-1)?.code; const list = MEGACODES.filter((x) => x !== last); return list[Math.floor(rng() * list.length)]; };

// ------------------------------------------------------------------ results
export const LEVELS = { 4: "Independent", 3: "Independent with support", 2: "Supervised", 1: "Not yet competent" };
/** 4 and 3 need every part passed. A critical failure still standing is level 1. */
export function level(c) {
  const mega = c.parts.mega.attempts.at(-1);
  if (allParts(c)) { const best = c.parts.mega.attempts.find((a) => a.pass); return best.score === 100 && best.ccf > 85 ? 4 : 3; }
  const tried = Object.values(c.parts).some((p) => p.attempts.length);
  if (!tried) return null;
  return mega?.critical || Object.keys(PARTS).some((id) => partStatus(c, id) !== "passed" && c.parts[id].attempts.at(-1)?.critical) ? 1 : 2;
}
export function refreshDue(c, at = new Date()) {
  if (!c.certificate) return false;
  const from = new Date(c.certificate.until);
  from.setMonth(from.getMonth() - 3);
  return at >= from;
}
const sum = (text) => { let h = 7; for (const ch of text) h = (h * 31 + ch.codePointAt(0)) % 1679616; return h.toString(36).toUpperCase().padStart(4, "0"); };
const clean = (x) => String(x ?? "").replace(/[|\n\r]/g, " ").trim();
export function resultsCode(c) {
  const best = (id) => c.parts[id].attempts.find((a) => a.pass) || c.parts[id].attempts.at(-1);
  const mega = best("mega");
  const body = ["ROMCA-ACLS", clean(c.profile.name), clean(c.profile.staffId), `stages ${STAGES.filter(([id]) => stageState(c, id) === "complete").map(([id]) => STAGES.findIndex((s) => s[0] === id) + 1).join(",") || "none"}`, `written ${best("written")?.right ?? "-"}/25`, `megacode ${mega?.code ? `${mega.code.toUpperCase()} ${mega.score ?? "-"}%` : "-"}`, `level ${level(c) ?? "-"}`, (c.certificate?.at || now()).slice(0, 10)].join("|");
  return `${body}|${sum(body)}`;
}
export const codeIsIntact = (text) => { const i = text.lastIndexOf("|"); return i > 0 && sum(text.slice(0, i)) === text.slice(i + 1).trim(); };
