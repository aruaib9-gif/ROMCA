import test from "node:test";
import assert from "node:assert/strict";
import { demoCall } from "../src/demo.js";
import { handle } from "../src/server/api.js";
import { workOf } from "../src/engine/work.js";
import { circuitStations } from "../src/scenarios/index.js";
import { play } from "./play.js";
import { SOLUTIONS } from "./solutions.js";

const kept = {};
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };

test("the demo is offered only when there is no database address", async () => {
  const was = process.env.MONGODB_URI;
  const error = console.error; console.error = () => {};
  delete process.env.MONGODB_URI;
  const r = await handle("POST", "auth/signin", { email: "a@b.co", password: "x" }, { ip: "1" });
  assert.deepEqual([r.status, r.body.demo], [503, true]);
  process.env.MONGODB_URI = "broken";
  const down = await handle("POST", "auth/signin", { email: "a@b.co", password: "x" }, { ip: "1" });
  assert.deepEqual([down.status, down.body.demo], [500, undefined]);
  console.error = error;
  if (was) process.env.MONGODB_URI = was; else delete process.env.MONGODB_URI;
});
test("any email and password signs in, and the password is not kept", () => {
  assert.throws(() => demoCall("GET", "results"), { status: 401 });
  const { user } = demoCall("POST", "auth/signin", { email: "ngozi.ade@any.where", password: "zebra" });
  assert.equal(user.name, "Ngozi Ade"); assert.equal(user.demo, true);
  assert.equal(demoCall("GET", "auth/me").user.id, user.id);
  assert.ok(!JSON.stringify(kept).includes("zebra"));
  assert.throws(() => demoCall("POST", "auth/signin", { email: "nope", password: "x" }), { status: 400 });
});
test("a passed demo circuit gives one sample certificate", () => {
  const stations = circuitStations(false).map((id) => JSON.parse(JSON.stringify(workOf(play(id, SOLUTIONS[id]).summary))));
  const { id } = demoCall("POST", "circuit/start", { diving: false });
  const { certificate } = demoCall("POST", "circuit/finish", { id, stations });
  assert.match(certificate.no, /^DEMO-/); assert.equal(certificate.demo, true); assert.equal(certificate.score, 100);
  assert.equal(demoCall("POST", "circuit/finish", { id, stations }).certificate.no, certificate.no);
  const bad = demoCall("POST", "circuit/start", {}).id;
  assert.equal(demoCall("POST", "circuit/finish", { id: bad, stations: stations.map((s) => ({ ...s, met: {} })) }).certificate, null);
  demoCall("POST", "auth/signin", { email: "someone@else.com", password: "x" });
  assert.equal(demoCall("GET", "results").certificates.length, 0);
});
