import test from "node:test";
import assert from "node:assert/strict";
import { calculate, drugDanger, expectedVolume, DRUGS } from "../src/engine/drugs.js";
import { createSim, cprQuality, perform, assign, nextItem } from "../src/engine/sim.js";
import { circuitResult, clock } from "../src/engine/score.js";
import { ecgAt, readings } from "../src/monitor.js";
import { SCENARIO } from "../src/scenarios/index.js";
import { pass, play, settle } from "./play.js";

test("calculator handles order, brackets and rubbish", () => {
  assert.equal(calculate("2.4*60/10"), 14.4);
  assert.equal(calculate("(1+2)×3"), 9);
  assert.equal(calculate("-2+5"), 3);
  for (const bad of ["", "2+", "1/0", "alert(1)", "2 3", "(1"]) assert.equal(calculate(bad), null, bad);
});

test("a volume that does not match the dose is an error, a tiny rounding is not", () => {
  const p = { v: { gcs: 15, sbp: 120 }, flags: {} };
  const d = { drug: "adrenaline", vial: 1, dose: 0.5, volume: 0.5, route: "im" };
  assert.equal(drugDanger(p, d), null);
  assert.match(drugDanger(p, { ...d, volume: 5 }), /calculation/);
  assert.equal(drugDanger(p, { ...d, volume: 0.51 }), null);
  assert.match(drugDanger({ ...p, allergies: ["adrenaline"] }, d), /allergic/);
});

test("every vial gives a positive volume and every drug a usable route", () => {
  for (const d of DRUGS) { assert.ok(d.routes.length); d.vials.forEach((_, i) => assert.ok(expectedVolume(d.id, i, d.max) > 0)); }
});

test("the person compressing tires", () => {
  const s = createSim(SCENARIO.s1);
  assign(s, "ngozi", "cpr");
  pass(s, 20);
  const fresh = cprQuality(s).depth;
  pass(s, 260);
  assert.equal(fresh, 5.6);
  assert.ok(cprQuality(s).depth < 4.5);
});

test("a 12-lead ECG during VF is not praised", () => {
  const s = createSim(SCENARIO.s1);
  perform(s, "ecg");
  settle(s);
  assert.equal(s.result.verdict, "poor");
});

test("too little energy, SYNC on and early shocks do not count", () => {
  const pre = [["do", "checkResponse"], ["team", "ngozi", "cpr"], ["team", "tunde", "defib"], ["pass", 24], ["do", "say", { line: "clear" }]];
  assert.equal(play("s1", [...pre, ["do", "shock", { sync: "off", joules: 70 }]]).summary.items.find((i) => i.id === "shock").status, "missed");
  assert.equal(play("s1", [...pre, ["do", "shock", { sync: "on", joules: 200 }]]).summary.items.find((i) => i.id === "shock").status, "missed");
});

test("late critical actions lose half the points and lower the level", () => {
  const s = play("s4", [["pass", 200], ["drug", "adrenaline", 0.5, { vial: 1, route: "im" }]]);
  const item = s.summary.items.find((i) => i.id === "im1");
  assert.equal(item.status, "late");
  assert.equal(item.veryLate, true);
  assert.equal(s.summary.percent, 10);
});

test("choices without a needed detail, access or pads are refused", () => {
  const s = createSim(SCENARIO.s1);
  assert.ok(perform(s, "igel", {}));
  assert.ok(perform(s, "fluid", { type: "hartmann", volume: 250 }));
  assert.ok(perform(s, "charge"));
  assert.equal(s.busy, null);
});

test("the first hint is the first unmet item", () => assert.equal(nextItem(createSim(SCENARIO.s1)).id, "response"));

test("circuit needs every station passed", () => {
  const r = (pass, percent) => ({ pass, percent, failures: [] });
  assert.equal(circuitResult([r(true, 80), r(false, 60)]).pass, false);
  assert.equal(circuitResult([r(true, 80), r(true, 90)]).percent, 85);
});

test("clock", () => { assert.equal(clock(65), "01:05"); assert.equal(clock(3725), "1:02:05"); });

test("an assessment screen cannot tell a safe treatment from a dangerous one", () => {
  const good = play("s2", [["do", "iv"], ["do", "fluid", { type: "warm", volume: 250 }]]);
  const bad = play("s2", [["do", "iv"], ["do", "fluid", { type: "hartmann", volume: 1000 }]]);
  assert.equal(bad.failures.length, 1);
  assert.equal(Boolean(good.result.open), false);
  assert.equal(Boolean(bad.result.open), false);
  assert.equal(play("s2", [["do", "breathing"]]).result.open, true);
  assert.equal(play("s5", [["do", "ecg"], ["do", "ecgRead", { dx: "normal" }]]).result.open, false);
});

test("the monitor shows an irregular beat in atrial fibrillation and tall T waves in high potassium", () => {
  const gaps = (id) => {
    const p = createSim(SCENARIO[id]).patients[0];
    const beats = [];
    for (let t = 0; t < 20; t += 0.005) if (ecgAt(t, p) > 0.85 && ecgAt(t, p) >= ecgAt(t - 0.005, p) && ecgAt(t, p) > ecgAt(t + 0.005, p)) beats.push(t);
    const d = beats.slice(1).map((b, i) => b - beats[i]);
    return Math.max(...d) / Math.min(...d);
  };
  assert.ok(gaps("s20") > 1.3);
  assert.ok(gaps("s15") < 1.1);
  assert.equal(readings(createSim(SCENARIO.s20).patients[0], true).rhythm, "Irregular");
});
