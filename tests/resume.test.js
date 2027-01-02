import test from "node:test";
import assert from "node:assert/strict";
import { createSim, end, freeze, thaw } from "../src/engine/sim.js";
import { reopen, snapshot } from "../src/resume.js";
import { reopenPage } from "../src/acls/course.js";
import { SCENARIO } from "../src/scenarios/index.js";
import { play } from "./play.js";
import { SOLUTIONS } from "./solutions.js";

const json = (x) => JSON.parse(JSON.stringify(x));
test("a refresh after every step changes nothing about a case", () => {
  for (const id of Object.keys(SOLUTIONS)) {
    const whole = play(id, SOLUTIONS[id]).summary;
    const broken = play(id, SOLUTIONS[id], "assessment", (s) => (s.ended ? s : thaw(json(freeze(s)), s.scenario))).summary;
    assert.deepEqual(json(broken), json(whole), id);
  }
});
const g = (x) => ({ mode: "training", scenarioId: "s1", muted: true, sim: null, circuit: null, panel: null, ...x });
const again = (x) => reopen(json(snapshot(g(x))));
test("every page opens again", () => {
  for (const screen of ["home", "menu", "records", "account", "acls", "circuitSetup"]) assert.equal(again({ screen }).screen, screen);
  const sim = createSim(SCENARIO.s1, "training");
  const back = again({ screen: "play", sim, panel: "team" });
  assert.equal(back.paused, true); assert.equal(back.panel, "team"); assert.equal(back.sim.scenario, SCENARIO.s1); assert.equal(back.muted, true);
  assert.equal(again({ screen: "play", mode: "assessment", sim }).paused, undefined);
  end(sim, "handed over");
  assert.equal(again({ screen: "results", sim }).sim.summary.scenario, "s1");
  assert.equal(again({ screen: "stationDone", mode: "circuit", sim, circuit: { id: "x", i: 2, results: [sim.summary], stations: ["s1"] } }).circuit.i, 2);
  assert.equal(again({ screen: "certificate", cert: { no: "A" }, certBack: "records" }).cert.no, "A");
});
test("a snapshot that cannot be used starts at the home page", () => {
  for (const bad of [null, {}, { screen: "play", scenarioId: "s1" }, { screen: "nope", scenarioId: "s1" }, { screen: "menu", scenarioId: "__proto__" }]) assert.equal(reopen(bad), null);
  assert.equal(again({ screen: "results" }).screen, "menu");
});
test("the ACLS course opens a safe page", () => {
  assert.deepEqual(reopenPage("module", { id: "m2" }), { page: "module", args: { id: "m2" } });
  assert.equal(reopenPage("code", { id: "a1", ctx: { kind: "mega" } }).page, "megaIntro");
  assert.equal(reopenPage("code", { id: "a1", ctx: { kind: "practice" } }).page, "brief");
  assert.equal(reopenPage("station", { id: "bls" }).page, "skills");
});
