import test from "node:test";
import assert from "node:assert/strict";
import { MODULES, QUESTIONS, TOPICS } from "../src/acls/content.js";
import { CASE } from "../src/acls/cases.js";
import * as C from "../src/acls/course.js";
import { aclsScores } from "../src/server/marking.js";
import { scoreAirway, scoreBls, BLS_START, BLS_SHOCK, AIRWAY_STEPS, rateOf } from "../src/acls/stations.js";

const learner = () => C.newLearner({ name: "Test Learner", staffId: "T-1" });
const open = (c) => C.STAGES.filter(([id]) => C.stageOpen(c, id)).map(([id]) => id);
const pre = (c) => { c.selfCheck = { cpr: 2 }; c.pretest = { right: 10, total: 20, topics: { brady: [0, 2], cpr: [5, 5] } }; };
const learn = (c) => MODULES.forEach((m) => C.finishCheck(c, m.id, "x", ["x"]));
const pass = (c, id, r = {}) => { C.startAttempt(c, id, r); C.finishAttempt(c, id, { pass: true, ...r }, []); };
const fail = (c, id, r = {}, fix = ["m4"]) => { C.startAttempt(c, id, r); C.finishAttempt(c, id, { pass: false, ...r }, fix); };

test("stages open one at a time and never early", () => {
  const c = learner();
  assert.deepEqual(open(c), ["pre"]);
  pre(c); assert.deepEqual(open(c), ["pre", "learn"]);
  assert.ok(C.moduleOpen(c, "m1") && !C.moduleOpen(c, "m2"));
  learn(c); assert.deepEqual(open(c), ["pre", "learn", "practice"]);
  c.practice = { a1: 2 }; assert.ok(!C.stageOpen(c, "skills")); c.practice.a2 = 1;
  assert.ok(C.stageOpen(c, "skills") && !C.stageOpen(c, "written"));
  pass(c, "bls"); assert.ok(!C.stageOpen(c, "written")); pass(c, "airway");
  assert.ok(C.stageOpen(c, "written") && !C.stageOpen(c, "mega")); assert.equal(aclsScores(c), null);
  pass(c, "written", { right: 21 }); assert.ok(!C.stageOpen(c, "result"));
  pass(c, "mega", { code: "a3", score: 100, ccf: 90 }); assert.ok(C.stageOpen(c, "result"));
  const s = aclsScores(c); assert.equal(s.level, 4); assert.deepEqual(s.lines.slice(0, 2).map((l) => l.score), [84, 100]);
  c.certificate = { until: new Date(Date.now() + 2 * 31557600000).toISOString() };
  assert.equal(C.refreshDue(c), false); const soon = new Date(c.certificate.until); soon.setMonth(soon.getMonth() - 2); assert.equal(C.refreshDue(c, soon), true);
});
test("an instructor can open any stage, but not the certificate", () => { const c = learner(); c.unlocked = true; assert.ok(C.stageOpen(c, "mega") && C.moduleOpen(c, "m9") && !C.stageOpen(c, "result")); });
test("a failed part needs its modules, then one retake, then an instructor", () => {
  const c = learner(); pre(c); learn(c);
  fail(c, "mega", {}, ["m4", "m7"]); assert.equal(C.partStatus(c, "mega"), "fix");
  C.finishCheck(c, "m4", "x", ["x"]); assert.equal(C.partStatus(c, "mega"), "fix");
  C.finishCheck(c, "m7", "a", ["a", "b"]); assert.equal(C.partStatus(c, "mega"), "fix");
  C.finishCheck(c, "m7", "b", ["a", "b"]); assert.equal(C.partStatus(c, "mega"), "retake");
  fail(c, "mega"); assert.equal(C.partStatus(c, "mega"), "instructor");
  c.parts.mega.extra = 1; c.parts.mega.fix = []; assert.equal(C.partStatus(c, "mega"), "retake");
});
test("an assessment left half done counts as an attempt", () => { const c = learner(); C.startAttempt(c, "mega", { code: "a1" }); C.closePending(c); assert.equal(C.partStatus(c, "mega"), "fix"); });
test("ROMCA levels", () => {
  const c = learner(); assert.equal(C.level(c), null);
  fail(c, "written", { right: 20 }); assert.equal(C.level(c), 2);
  fail(c, "mega", { critical: true }); assert.equal(C.level(c), 1);
  const d = learner(); for (const id of ["bls", "airway", "written"]) pass(d, id); pass(d, "mega", { code: "a1", score: 100, ccf: 85 }); assert.equal(C.level(d), 3);
});
test("written test: 21 of 25 passes and 20 does not", () => {
  const p = C.newPaper(); assert.equal(new Set(p.questions.map((x) => x.i)).size, 25);
  const mark = (n) => { p.answers = {}; p.questions.forEach(({ i }, k) => { p.answers[i] = k < n ? 0 : 2; }); return C.markPaper(p); };
  assert.equal(mark(21).pass, true); assert.equal(mark(20).pass, false); assert.equal(mark(20).right, 20);
  assert.equal(C.newPaper(20).questions.length, 20);
});
test("questions and modules are complete", () => {
  assert.equal(QUESTIONS.length, 25);
  for (const q of QUESTIONS) { assert.equal(new Set(q.options).size, 4); assert.ok(q.why && TOPICS[q.topic]); }
  assert.equal(MODULES.length, 10);
  for (const m of MODULES) { assert.ok(m.drill || (m.guided.length && m.check.length)); for (const id of [...(m.guided || []), ...(m.check || [])]) assert.ok(CASE[id], id); }
});
test("the results code holds the name, scores and level, and shows if it was changed", () => {
  const c = learner(); pass(c, "written", { right: 23 }); pass(c, "mega", { code: "a5", score: 94 });
  const code = C.resultsCode(c); assert.match(code, /Test Learner\|T-1\|.*written 23\/25\|megacode A5 94%\|level 2/); assert.ok(C.codeIsIntact(code)); assert.ok(!C.codeIsIntact(code.replace("94%", "99%")));
});
test("the pre-course result suggests modules", () => { const c = learner(); pre(c); assert.deepEqual(C.suggested(c), ["m1", "m6"]); });

const set = (gap) => Array.from({ length: 30 }, (_, i) => i * gap);
const bls = (over = {}) => scoreBls({ order: BLS_START.map((x) => x[0]), sets: [set(0.54), set(0.55), set(0.53)], breaths: [5, 6], shockOrder: BLS_SHOCK.map((x) => x[0]), off: 3, ...over });
test("station 1 rules", () => {
  assert.ok(bls().pass); assert.equal(rateOf(set(0.5)), 120); assert.ok(!bls({ sets: [set(0.7), set(0.55), set(0.55)] }).pass); assert.ok(!bls({ sets: [set(0.45), set(0.55), set(0.55)] }).pass);
  assert.ok(!bls({ breaths: [11, 5] }).pass); assert.ok(!bls({ off: 12 }).pass);
  const wrong = bls({ shockOrder: ["pads", "analyse", "shock", "clear", "resume"] }); assert.ok(!wrong.pass && wrong.critical);
});
test("station 2 rules", () => {
  const answers = Object.fromEntries(AIRWAY_STEPS.map((s) => [s.id, s.right])); const at = (g) => Array.from({ length: 8 }, (_, i) => i * g);
  assert.ok(scoreAirway({ answers, squeezes: at(6) }).pass); assert.ok(!scoreAirway({ answers, squeezes: at(3) }).pass); assert.ok(!scoreAirway({ answers: { ...answers, size: 0 }, squeezes: at(6) }).pass);
});
