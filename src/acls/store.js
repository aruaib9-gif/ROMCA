import { create } from "zustand";
import { useGame } from "../store.js";
import { compressions, play as playSound } from "../sound.js";
import { cprQuality, createCode, tick } from "./engine.js";
import { CASE } from "./cases.js";
import { MODULE } from "./content.js";
import { closePending, finishAttempt, finishCheck, megaFix, newLearner, pickMegacode, reopenPage, stamp, startAttempt } from "./course.js";
import { call, me } from "../account.js";

/** record: the course of the person who is signed in. instructor: the name of an instructor who is signed in here too. */
export const useAcls = create(() => ({ record: null, owner: null, page: "home", args: {}, v: 0, instructor: null, problem: "" }));
const get = useAcls.getState;
const set = useAcls.setState;
export const learner = () => get().record;
/** Changes the record, keeps a copy on this device and sends it to the account. */
export function update(fn) { const c = learner(); if (!c) return; fn(c); stamp(c); changes += 1; copy(); set((g) => ({ v: g.v + 1 })); clearTimeout(timer); timer = setTimeout(send, 1200); }

// The open page is kept for this tab, so that a refresh comes back to it.
const PAGE_KEY = "field-er.acls-page.v1";
useAcls.subscribe((g, old) => { if (g.owner && g.record && (g.page !== old.page || g.args !== old.args)) try { sessionStorage.setItem(PAGE_KEY, JSON.stringify({ owner: g.owner, page: g.page, args: g.args })); } catch { /* a refresh will open the course home */ } });
let first = true;
function keptPage(owner) {
  if (!first) return { page: "home", args: {} };
  first = false;
  try { const k = JSON.parse(sessionStorage.getItem(PAGE_KEY)); if (k?.owner === owner) return reopenPage(k.page, k.args || {}); } catch { /* open the course home */ }
  return { page: "home", args: {} };
}
const key = () => `field-er.acls.v2.${get().owner}`;
let rev = 0;
let changes = 0; // edits the server does not have yet
let timer = 0;
let sending = null;
const copy = () => { try { localStorage.setItem(key(), JSON.stringify({ rev, changes, record: get().record })); } catch { /* the server copy is enough */ } };
/** Opens the account's course. Unsent work on this device is used if nothing newer was saved elsewhere. */
export async function loadCourse() {
  const user = me();
  const d = await call("GET", "acls");
  let mine = null;
  set({ owner: user.id });
  try { mine = JSON.parse(localStorage.getItem(key())); } catch { /* no copy here */ }
  rev = d.rev;
  const unsent = mine?.changes && mine.rev === d.rev;
  changes = unsent ? mine.changes : 0;
  const record = (unsent ? mine.record : d.record) || newLearner({ ...user, date: new Date().toISOString() });
  closePending(record);
  set({ record, instructor: d.instructor, problem: "", ...keptPage(user.id) });
  if (unsent) send();
}
/** Sends the record. Only one send runs at a time. */
export function send() {
  clearTimeout(timer);
  sending ||= push().finally(() => { sending = null; });
  return sending;
}
async function push() {
  const owner = get().owner;
  while (changes && get().owner === owner) {
    const n = changes;
    try {
      const d = await call("PUT", "acls", { rev, record: get().record });
      rev = d.rev; changes -= n; copy(); set({ problem: "" });
    } catch (e) {
      if (e.status === 409) { await loadCourse(); set({ problem: "Your course was changed on another device. This is the newest copy." }); return; }
      set({ problem: `Your latest progress is only on this device. ${e.message}` });
      timer = setTimeout(send, 20000);
      return;
    }
  }
}
export async function certify() {
  if (!changes) changes = 1;
  await send();
  if (changes) throw new Error("Your progress could not be saved yet. Try again in a moment.");
  const d = await call("POST", "acls/certificate", {});
  rev = d.rev;
  const { no, at, until, level } = d.certificate;
  get().record.certificate = { no, at, until, level };
  stamp(get().record);
  copy();
  set((g) => ({ v: g.v + 1 }));
}
export async function instructorIn(email, password) { await send(); const { name } = await call("POST", "auth/instructor", { email, password }); set({ instructor: name }); }
export async function instructorOut() { await send(); await call("POST", "auth/instructor-out", {}); set({ instructor: null }); }
/** Re-renders on any change and returns the current learner. */
export function useLearner() { useAcls((g) => g.v); return useAcls((g) => g.record); }

const PLACES = new Set(["map", "module", "drill", "practice", "pre", "test", "skills", "writtenIntro", "megaIntro", "result"]);
export function go(page, args = {}) { set({ page, args }); if (PLACES.has(page)) update((c) => { c.place = { page, args }; }); document.querySelector(".sheet-wrap")?.scrollTo(0, 0); }
export const resume = () => { const p = learner()?.place; set({ page: p?.page || "map", args: p?.args || {} }); };
export const leave = () => { useGame.setState({ screen: "menu", sim: null, panel: null }); set({ page: "home" }); };

// -------------------------------------------------------------------- cases
/** ctx: { kind: guided, check, practice, mega or instructor, module } */
export function openCase(id, ctx) { set({ page: "brief", args: { id, ctx } }); }
export function beginCase(id, ctx) {
  const mode = { guided: "learn", practice: "practice", instructor: "instructor" }[ctx.kind] || "assess";
  const error = CASE[id].lead && ["practice", "mega"].includes(ctx.kind) && id.startsWith("a") ? (Math.random() < 0.5 ? "touch" : "strength") : null;
  set({ page: "code", args: { id, ctx } });
  if (ctx.kind === "mega") update((c) => startAttempt(c, "mega", { code: id }));
  last = performance.now();
  useGame.setState({ screen: "acls", sim: createCode(CASE[id], { mode, error }), mode: mode === "assess" ? "assessment" : "training", panel: null, paused: false, notice: null, near: null, mate: "ada" });
}
export function startMega() { openCase(pickMegacode(learner()), { kind: "mega" }); }
export function try_(fn) { const message = fn(useGame.getState().sim); if (!useGame.getState().muted) playSound(message ? "no" : "done"); useGame.setState((g) => ({ notice: message || null, v: g.v + 1 })); settle(); return !message; }
let last = 0;
let shown = 0;
export function stepCode() {
  const now = performance.now();
  let dt = (now - last) / 1000;
  last = now;
  const g = useGame.getState();
  if (!g.sim?.acls || g.sim.ended || g.paused) return;
  if (g.sim.mode !== "assess") dt = Math.min(dt, 0.3);
  tick(g.sim, dt);
  if (!g.muted && !g.sim.ended) compressions(cprQuality(g.sim)?.rate, now);
  settle();
  if (now - shown > 100) { shown = now; useGame.setState((x) => ({ v: x.v + 1 })); }
}
function settle() {
  const g = useGame.getState();
  const s = g.sim;
  if (!s) return;
  for (const n of s.sounds.splice(0)) if (!g.muted) playSound(n);
  if (!s.ended || get().page !== "code") return;
  document.exitPointerLock?.();
  const { id, ctx } = get().args;
  const r = s.summary;
  update((c) => {
    const sheet = { ...r, kind: ctx.kind, module: ctx.module, at: new Date().toISOString(), key: Date.now().toString(36) };
    c.sheets = [sheet, ...c.sheets].slice(0, 60);
    if (ctx.kind === "guided") { const m = (c.modules[ctx.module] ||= { passed: [] }); m.guided = [...new Set([...(m.guided || []), id])]; }
    if (ctx.kind === "check" && r.pass) finishCheck(c, ctx.module, id, MODULE[ctx.module].check);
    if (ctx.kind === "practice" && r.finished && r.reason === "handed over") c.practice[id] = (c.practice[id] || 0) + 1;
    if (ctx.kind === "mega") finishAttempt(c, "mega", { code: id, score: r.score, pass: r.pass, ccf: r.ccf, critical: r.failures.length > 0 }, megaFix(r));
  });
  useGame.setState({ sim: null, panel: null });
  set({ page: "sheet", args: { sheet: 0, ctx, fresh: true } });
}
