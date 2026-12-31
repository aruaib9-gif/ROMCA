import test from "node:test";
import assert from "node:assert/strict";
import { SCENARIOS, SCENARIO, circuitStations } from "../src/scenarios/index.js";
import { createSim, tick } from "../src/engine/sim.js";
import { play, pass } from "./play.js";
import { SOLUTIONS } from "./solutions.js";

const scored = SCENARIOS.filter((s) => !s.unscored);

for (const sc of scored) {
  test(`${sc.code}: a good run scores 100% and passes`, () => {
    const s = play(sc.id, SOLUTIONS[sc.id]);
    const bad = s.summary.items.filter((i) => i.status !== "done").map((i) => `${i.status} ${i.id} at ${i.at}`);
    assert.deepEqual(bad, []);
    assert.deepEqual(s.failures, []);
    assert.equal(s.summary.percent, 100);
    assert.equal(s.summary.level, "Excellent");
  });
  test(`${sc.code}: doing nothing does not pass`, () => {
    const s = createSim(sc, "assessment");
    while (!s.ended) tick(s, 20);
    assert.equal(s.summary.pass, false);
    assert.equal(s.summary.percent, 0);
  });
  test(`${sc.code}: content is complete`, () => {
    assert.ok(sc.handover && sc.blurb && sc.model.length >= 3 && sc.domain);
    assert.ok(sc.checklist.some((c) => c.critical));
    assert.equal(sc.checklist.reduce((n, c) => n + c.pts, 0), 100);
    assert.equal(new Set(sc.checklist.map((c) => c.id)).size, sc.checklist.length);
  });
}

const unsafe = {
  s1: ["shock with hands on the chest", [["do", "checkResponse"], ["team", "tunde", "cpr"], ["team", "ngozi", "defib"], ["pass", 24], ["do", "shock", { sync: "off", joules: 200 }]]],
  s2: ["a litre of clear fluid", [["do", "iv"], ["do", "fluid", { type: "hartmann", volume: 1000 }]]],
  s3: ["withholding oxygen", [["do", "oxygen", { dose: "none" }]]],
  s4: ["IV adrenaline with a pulse", [["do", "iv"], ["drug", "adrenaline", 0.5]]],
  s5: ["giving GTN", [["drug", "gtn", 400, { route: "sublingual" }]]],
  s6: ["tablets while drowsy", [["drug", "aspirin", 300, { route: "oral" }]]],
  s7: ["needless sedation", [["round", "watch", ["obs", "pain", "sedate"]]]],
  s8: ["altering the register", [["answer", "stock", "cd", 0]]],
  s9: ["a hot shower", [["do", "warm", { how: "shower" }]]],
  s10: ["sending rescuers into gas", [["do", "say", { line: "go" }]]],
  s12: ["telling the supervisor", [["answer", "talk", "boss", 0]]],
  s13: ["glucose 5% for resuscitation", [["do", "iv"], ["do", "fluid", { type: "glucose5", volume: "30kg" }]]],
  s14: ["nitrous oxide after a dive", [["drug", "nitrous", 1, { route: "inhaled" }]]],
};
for (const [id, [name, steps]] of Object.entries(unsafe)) {
  test(`${SCENARIO[id].code}: ${name} is a critical safety failure`, () => {
    const s = play(id, steps);
    assert.equal(s.failures.length, 1);
    assert.equal(s.summary.level, "Not yet competent");
  });
}

test("an untreated arrest ends in death; untreated bleeding leads to arrest", () => {
  const a = createSim(SCENARIO.s1, "training");
  pass(a, 700);
  assert.equal(a.ended.reason, "the patient died");
  const b = createSim(SCENARIO.s2, "training");
  pass(b, 540);
  assert.ok(b.patients[0].arrest);
});

test("S9: the wrong warming stops the heart", () => {
  assert.equal(play("s9", unsafe.s9[1]).patients[0].arrest.rhythm, "VF");
});

test("circuit stations exist, eight plus diving", () => {
  assert.equal(circuitStations(false).length, 8);
  assert.ok(circuitStations(true).every((id) => SCENARIO[id]));
});
