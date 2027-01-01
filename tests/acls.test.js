import test from "node:test";
import assert from "node:assert/strict";
import { CASE, CASES, MEGACODES } from "../src/acls/cases.js";
import { act, answerReadback, assign, createCode, defib, direct, leaderSay, order, person, rhythmCheck, tick } from "../src/acls/engine.js";
import { scoreStrips, strips, RHYTHMS, wave } from "../src/acls/rhythms.js";
import { autoplay, give, wait } from "./acls-autoplay.js";

for (const c of CASES) test(`ACLS ${c.id}: correct care passes with every item met`, () => {
  const r = autoplay(c.id).summary;
  assert.deepEqual(r.items.filter((i) => !i.ok).map((i) => `${i.text} (${i.why})`), []);
  assert.deepEqual(r.failures, []);
  assert.equal(r.reason, "handed over");
  assert.ok(r.pass && r.treated && r.score === 100);
});
for (const id of MEGACODES) for (const error of ["touch", "strength"]) test(`ACLS ${id}: a correct leader catches the "${error}" mistake`, () => {
  const r = autoplay(id, { error }).summary;
  assert.ok(r.pass, JSON.stringify([r.failures, r.items.filter((i) => !i.ok)]));
  assert.ok(r.items.find((i) => i.id === "unsafe")?.ok);
});
for (const id of MEGACODES) test(`ACLS ${id}: doing nothing fails and the patient gets worse`, () => {
  const s = createCode(CASE[id], { mode: "assess" });
  for (let i = 0; i < 8000 && !s.ended; i++) tick(s, 0.25);
  assert.ok(s.ended && !s.summary.pass && s.stage >= 1);
});

const ready = (id, mode = "assess", opts = {}) => { const s = createCode(CASE[id], { mode, ...opts }); assign(s, "ada", person(s).arrest ? "cpr" : "record"); assign(s, "musa", "pads"); assign(s, "grace", "iv"); wait(s, 21); return s; };
const charged = (s, j = 200) => { defib(s, "energy", j); defib(s, "charge"); wait(s, 3.5); };

test("critical: shocking without clearing, and shocking while a helper leans in", () => {
  const a = ready("m4c"); charged(a); defib(a, "shock");
  assert.match(a.summary.failures[0].why, /touching/);
  const b = ready("m4c", "assess", { error: "touch" }); charged(b); defib(b, "clear"); defib(b, "shock");
  assert.match(b.summary.failures[0].why, /touching/);
});
test("critical: an unsynchronised shock to a patient with a pulse", () => {
  const s = ready("m7b"); act(s, "pulse"); wait(s, 6); act(s, "stable"); wait(s, 6); charged(s, 100); defib(s, "clear"); defib(s, "shock");
  assert.match(s.summary.failures[0].why, /unsynchronised/);
});
test("critical: cardioversion or pacing before checking the pulse and stability", () => {
  const s = ready("m7b"); defib(s, "sync"); charged(s, 100); defib(s, "clear"); defib(s, "shock");
  assert.match(s.summary.failures[0].why, /without checking/);
  const b = ready("m6c"); defib(b, "pacer", { on: true, ma: 90 });
  assert.match(b.summary.failures[0].why, /Pacing/);
});
test("critical: no compressions for more than 30 seconds", () => {
  const s = createCode(CASE.m4c, { mode: "assess" }); wait(s, 29); assert.equal(s.failures.length, 0); wait(s, 2);
  assert.match(s.summary.failures[0].why, /30 seconds/);
});
test("critical: a ten-fold dose, ordered or misheard", () => {
  const s = ready("m6c"); give(s, "atropine", 10); assert.match(s.summary.failures[0].why, /Ten-fold/);
  const b = ready("m6c", "assess", { error: "strength" });
  order(b, { drug: "atropine", vial: 0, dose: 1, volume: 10, route: "iv", flush: true }); answerReadback(b, true); wait(b, 7);
  assert.match(b.summary.failures[0].why, /Ten-fold/);
});
test("critical: a shockable rhythm not recognised within 2 minutes", () => {
  const s = ready("m4c"); wait(s, 105); assert.match(s.summary.failures[0].why, /2 minutes/);
});
test("in learn mode a critical failure is shown but the case goes on", () => {
  const s = ready("m4c", "learn"); charged(s); defib(s, "shock"); assert.equal(s.failures.length, 1); assert.equal(s.ended, null);
});
test("SYNC switches off after every shock, and blocks a shock in VF", () => {
  const s = ready("m7b"); act(s, "pulse"); wait(s, 6); act(s, "stable"); wait(s, 6); defib(s, "sync"); charged(s, 100); defib(s, "clear"); defib(s, "shock");
  assert.equal(s.defib.sync, false); assert.deepEqual(s.failures, []);
  const b = ready("m4c"); defib(b, "sync"); charged(b); defib(b, "clear"); assert.match(defib(b, "shock"), /SYNC is on/);
});
test("adrenaline before the 2nd shock is marked as the wrong time", () => {
  const s = ready("m4c", "practice"); give(s, "adrenaline", 1); assert.equal(s.adrGaps[0].ok, false);
});
test("energy limits: 100 J is too low for VF, 150 J is too high for a first VT cardioversion", () => {
  const s = ready("m4c", "practice"); charged(s, 100); defib(s, "clear"); defib(s, "shock"); assert.match(s.harms[0].why, /100 J/);
  const b = ready("m7b", "practice"); act(b, "pulse"); wait(b, 6); act(b, "stable"); wait(b, 6); defib(b, "sync"); charged(b, 150); defib(b, "clear"); defib(b, "shock"); assert.match(b.harms[0].why, /150 J/);
});
test("pacing needs electrical and mechanical capture", () => {
  const s = ready("m6c"); act(s, "pulse"); wait(s, 6); act(s, "stable"); wait(s, 6); defib(s, "pacer", { on: true, ma: 40 });
  assert.equal(person(s).rhythm, "chb"); assert.equal(person(s).pacing, 70); defib(s, "pacer", { ma: 90 }); assert.equal(person(s).rhythm, "paced");
});
test("a rhythm check does not move on until the treatment is right", () => {
  const s = ready("m4c", "practice"); rhythmCheck(s); wait(s, 4); assert.equal(s.stage, 0);
});
test("the instructor can change the patient and stop a pulse", () => {
  const s = createCode(CASE.m8g, { mode: "instructor" }); direct(s, { rhythm: "vf" }); assert.ok(person(s).arrest); direct(s, { rhythm: "sinus", v: { hr: 70 } }); assert.equal(person(s).arrest, null); assert.equal(person(s).v.hr, 70);
});
test("naming: wrong first, then right, still counts as recognised", () => {
  const s = ready("m4c"); leaderSay(s, "name", "vf"); leaderSay(s, "name", "pvt"); assert.ok(s.events.find((e) => e.id === "name" && e.params.ok));
});
test("rhythm strips: 30 strips, 90% to pass, and no arrest rhythm missed", () => {
  const list = strips(); assert.equal(list.length, 30); assert.equal(new Set(list.map((x) => x.answer)).size, RHYTHMS.length);
  const right = list.map((x) => x.answer); assert.ok(scoreStrips(list, right).pass);
  const miss = (test_, n) => { const a = [...right]; list.map((x, i) => [x, i]).filter(([x]) => test_(x)).slice(0, n).forEach(([, i]) => { a[i] = "none"; }); return scoreStrips(list, a).pass; };
  assert.equal(miss((x) => x.pulse, 3), true); assert.equal(miss((x) => x.pulse, 4), false); assert.equal(miss((x) => !x.pulse, 1), false);
  for (const r of RHYTHMS) for (let t = 0; t < 8; t += 0.01) assert.ok(Math.abs(wave(r.id, t, r.hr || 60)) < 2);
});
