// Needs a database made for testing: TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
// The marking tests at the top always run.
import test from "node:test";
import { mailbox } from "./mailbox.js";
import assert from "node:assert/strict";
import { workOf } from "../src/engine/work.js";
import { circuitStations } from "../src/scenarios/index.js";
import { markCase, markCircuit } from "../src/server/marking.js";
import { newLearner, STAGES } from "../src/acls/course.js";
import { MODULES } from "../src/acls/content.js";
import { play } from "./play.js";
import { SOLUTIONS } from "./solutions.js";

const good = (diving) => circuitStations(diving).map((id) => JSON.parse(JSON.stringify(workOf(play(id, SOLUTIONS[id]).summary))));

test("the server gives the same mark as the game", () => {
  for (const id of circuitStations(true)) { const { summary } = play(id, SOLUTIONS[id]); const r = markCase(workOf(summary)); assert.equal(r.percent, summary.percent, id); assert.equal(r.level, summary.level, id); }
});
test("a made-up score is ignored and broken work is refused", () => {
  const [first] = good(false);
  const r = markCase({ ...first, met: {}, percent: 100, pass: true });
  assert.equal(r.percent, 0); assert.equal(r.pass, false);
  for (const bad of [null, {}, { ...first, scenario: "__proto__" }, { ...first, scenario: "free" }, { ...first, time: -1 }, { ...first, failures: "x" }]) assert.equal(markCase(bad), null);
  const list = good(false);
  assert.equal(markCircuit(list, true), null); assert.equal(markCircuit([...list].reverse(), false), null); assert.equal(markCircuit(Array(8).fill(list[0]), false), null);
});

const uri = process.env.TEST_MONGODB_URI;
test("accounts, results and certificates", { skip: !uri && "TEST_MONGODB_URI is not set" }, async (t) => {
  process.env.MONGODB_URI = uri; process.env.MONGODB_DB = `fielder_test_${process.pid}`;
  const { store } = await import("../src/server/db.js");
  const { handle, certificateByNumber } = await import("../src/server/api.js");
  const { issue } = await import("../src/server/auth.js");
  const db = await store();
  t.after(async () => { await db.client.db(process.env.MONGODB_DB).dropDatabase(); await db.client.close(); });
  const person = (ip) => { const jar = {}; return { jar, call: async (method, path, body = {}) => { const r = await handle(method, path, JSON.parse(JSON.stringify(body)), { token: jar.fielder_session, grant: jar.fielder_instructor, ip }); for (const [k, v] of r.cookies || []) jar[k] = v; return { status: r.status || 200, ...JSON.parse(JSON.stringify(r.body)) }; } }; };
  const details = (n) => ({ name: `  Test   Person ${n} `, staffId: `T-${n}`, email: `Person${n}@Example.com`, password: "a long password", profession: "Nurse", instructor: true });
  const a = person("1"), b = person("2"), teacher = person("3");

  await t.test("sign up and sign in", async () => {
    assert.equal((await a.call("GET", "results")).status, 401);
    assert.equal((await a.call("POST", "auth/signup", { ...details(1), password: "short" })).status, 400);
    const r = await a.call("POST", "auth/signup", details(1));
    assert.deepEqual([r.user.name, r.user.email, r.user.instructor], ["Test Person 1", "person1@example.com", false]);
    const saved = await db.users.findOne({}); assert.ok(!JSON.stringify(saved).includes("a long password"));
    assert.equal(await db.sessions.countDocuments({ _id: a.jar.fielder_session }), 0);
    assert.equal((await b.call("POST", "auth/signup", details(1))).status, 409);
    await b.call("POST", "auth/signup", details(2)); await teacher.call("POST", "auth/signup", details(3));
    const again = person("4");
    assert.equal((await again.call("POST", "auth/signin", { email: "person1@example.com", password: "wrong password" })).status, 401);
    assert.equal((await again.call("POST", "auth/signin", { email: { $ne: "" }, password: { $ne: "" } })).status, 400);
    assert.equal((await again.call("POST", "auth/signin", { email: "PERSON1@example.com", password: "a long password" })).user.staffId, "T-1");
    const old = again.jar.fielder_session; await again.call("POST", "auth/signout"); again.jar.fielder_session = old;
    assert.equal((await again.call("GET", "auth/me")).user, null);
    const guesser = person("5"); const codes = [];
    for (let i = 0; i < 10; i++) codes.push((await guesser.call("POST", "auth/signin", { email: "person2@example.com", password: `guess ${i} guess` })).status);
    assert.deepEqual(codes.slice(7), [401, 429, 429]);
  });
  await t.test("a passed circuit gives one certificate with every score", async () => {
    const { id } = await a.call("POST", "circuit/start", {});
    assert.equal((await b.call("POST", "circuit/finish", { id, stations: good(false) })).status, 404);
    const r = await a.call("POST", "circuit/finish", { id, stations: good(false) });
    assert.equal(r.certificate.score, 100); assert.equal(r.certificate.lines.length, 8); assert.equal(r.certificate.name, "Test Person 1"); assert.match(r.certificate.no, /^RCIR-\d{4}-[A-Z2-9]{8}$/);
    assert.equal((await a.call("POST", "circuit/finish", { id, stations: good(false) })).certificate.no, r.certificate.no);
    assert.equal((await certificateByNumber(r.certificate.no)).score, 100); assert.equal(await certificateByNumber("RCIR-2027-AAAAAAAA"), null);
    assert.equal(JSON.stringify(await certificateByNumber(r.certificate.no)).includes("example.com"), false);
  });
  await t.test("a failed circuit gives none, and cannot be sent again", async () => {
    const { id } = await b.call("POST", "circuit/start", {});
    const stations = good(false); stations[2].met = {};
    const r = await b.call("POST", "circuit/finish", { id, stations, percent: 100, pass: true });
    assert.equal(r.pass, false); assert.equal(r.certificate, null);
    assert.equal((await b.call("POST", "circuit/finish", { id, stations: good(false) })).certificate, null);
    assert.equal((await b.call("GET", "results")).certificates.length, 0);
    await b.call("POST", "results", { id: "x1", work: good(false)[0] }); await b.call("POST", "results", { id: "x1", work: good(false)[0] });
    assert.equal((await b.call("GET", "results")).results.length, 2);
  });
  await t.test("ACLS progress, instructor rules and certificate", async () => {
    const c = newLearner({ name: "Someone Else", staffId: "X" });
    assert.equal((await a.call("PUT", "acls", { rev: 0, record: { ...c, unlocked: true, handsOn: { name: "Me" } } })).rev, 1);
    let d = await a.call("GET", "acls"); assert.equal(d.record.unlocked, false); assert.equal(d.record.handsOn, null); assert.equal(d.record.profile.name, "Test Person 1");
    assert.equal((await a.call("PUT", "acls", { rev: 0, record: c })).status, 409);
    assert.equal((await a.call("POST", "acls/certificate")).status, 400);
    const login = (n) => ({ email: `person${n}@example.com`, password: "a long password" });
    assert.equal((await a.call("POST", "auth/instructor", login(3))).status, 403);
    await db.users.updateMany({}, { $set: { instructor: true } });
    assert.equal((await a.call("POST", "auth/instructor", login(1))).status, 403);
    await a.call("POST", "auth/instructor", login(3));
    const done = d.record; const win = (x) => ({ attempts: [{ pass: true, pending: false, ...x }], extra: 0, fix: [] });
    Object.assign(done, { selfCheck: { cpr: 3 }, pretest: { right: 15, total: 20, topics: {} }, modules: Object.fromEntries(MODULES.map((m) => [m.id, { checkAt: "2027-01-01" }])), practice: { a1: 3 }, handsOn: { name: "Forged" }, parts: { bls: win({ score: 100 }), airway: win({ score: 90 }), written: win({ right: 23, score: 92 }), mega: win({ code: "a3", score: 95, ccf: 88 }) } });
    await a.call("PUT", "acls", { rev: 1, record: done });
    const { certificate: x } = await a.call("POST", "acls/certificate");
    assert.deepEqual(x.lines.map((l) => l.score), [92, 95, 100, 90]); assert.equal(x.handsOn.name, "Test Person 3"); assert.equal(x.levelName, "Independent with support"); assert.ok(x.until && x.draft !== undefined);
    assert.equal((await a.call("POST", "acls/certificate")).certificate.no, x.no);
    d = await a.call("GET", "acls"); assert.equal(d.record.certificate.no, x.no); assert.ok(STAGES.length === 8);
  });
  await t.test("forgot password emails a link and gives nothing away", async () => {
    const x = person("20");
    assert.equal((await x.call("POST", "auth/forgot", { email: "person3@example.com" })).status, 503);
    const box = await mailbox(); t.after(() => box.close());
    Object.assign(process.env, { SMTP_HOST: "127.0.0.1", SMTP_PORT: String(box.port), MAIL_FROM: "Field ER <training@example.com>", SITE_URL: "https://er.example" });
    const ask = async (email, ip) => { const r = await handle("POST", "auth/forgot", { email }, { ip }); await r.later?.(); return r; };
    const real = await ask("Person3@example.com", "21"); const fake = await ask("nobody@example.com", "21");
    assert.deepEqual([real.status, real.body], [fake.status, fake.body]); assert.equal(box.mail.length, 1);
    await ask("person3@example.com", "22"); assert.equal(box.mail.length, 2);
    const [first, second] = box.mail.map((m) => m.match(/https:\/\/er\.example\/#reset=([\w-]{43})/)[1]);
    assert.match(box.mail[1], /person3@example\.com/);
    assert.equal((await x.call("POST", "auth/reset", { token: first, password: "brand new password" })).status, 400);
    assert.equal((await x.call("POST", "auth/reset", { token: second, password: "short" })).status, 400);
    assert.equal((await x.call("POST", "auth/reset", { token: second, password: "brand new password" })).user.staffId, "T-3");
    assert.equal((await x.call("POST", "auth/signin", { email: "person3@example.com", password: "a long password" })).status, 401);
    await ask("person3@example.com", "23"); assert.equal((await ask("person3@example.com", "24")).status, 429);
  });
  await t.test("a reset link works once and signs out other devices", async () => {
    const user = await db.users.findOne({ email: "person2@example.com" }); const { token } = await issue(db, "reset", user._id);
    const fresh = person("9");
    assert.equal((await fresh.call("POST", "auth/reset", { token, password: "another password" })).user.staffId, "T-2");
    assert.equal((await person("9").call("POST", "auth/reset", { token, password: "another password" })).status, 400);
    assert.equal((await b.call("GET", "results")).status, 401);
  });
});
