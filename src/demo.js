// Stands in for the API while the site has no database (no MONGODB_URI).
// Any email and password works. Everything stays in this browser, passwords are never kept,
// and certificates are samples. The server decides when this is used: see src/server/api.js.
import { LEVELS, newLearner } from "./acls/course.js";
import { aclsScores, markCase, markCircuit, protect } from "./server/marking.js";
import { SCENARIO } from "./scenarios/index.js";

const KEY = "field-er.demo.v1";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { people: {} }; } catch { return { people: {} }; } };
const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { fail(507, "This browser has no room to save demo work."); } };
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const emailOf = (x) => { const e = String(x ?? "").trim().toLowerCase(); if (!/^\S+@\S+$/.test(e)) fail(400, "Enter an email address, such as name@company.com."); return e; };
const nameOf = (email) => email.split("@")[0].split(/[._+-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") || "Demo User";

function award(p, source, kind, extra) {
  const old = p.certificates.find((c) => c.source === source);
  if (old) return old;
  const at = new Date().toISOString();
  const cert = { no: `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, demo: true, source, kind, name: p.user.name, staffId: p.user.staffId, at, ...extra };
  p.certificates.unshift(cert);
  return cert;
}
const CALLS = {
  "GET auth/me": (d) => ({ user: d.people[d.me]?.user || null }),
  "POST auth/signup": (d, b) => enter(d, b, true),
  "POST auth/signin": (d, b) => enter(d, b, false),
  "POST auth/signout": (d) => { d.me = null; d.instructor = null; return {}; },
};
function enter(d, b, isNew) {
  const email = emailOf(b.email);
  if (!b.password) fail(400, "Enter any password.");
  const p = d.people[email] ||= { user: { id: `demo:${email}`, name: nameOf(email), staffId: "DEMO", email, profession: "Other", employer: "", createdAt: new Date().toISOString(), demo: true }, results: [], certificates: [], acls: null };
  if (isNew) Object.assign(p.user, { name: String(b.name).trim().slice(0, 80), staffId: String(b.staffId).trim().slice(0, 40), profession: b.profession, employer: String(b.employer || "").trim().slice(0, 80) });
  d.me = email; d.instructor = null;
  return { user: p.user };
}
const MINE = {
  "POST auth/instructor": (d, b, p) => { const email = emailOf(b.email); if (email === p.user.email) fail(403, "You cannot be the instructor for your own course."); d.instructor = nameOf(email); return { name: d.instructor }; },
  "POST auth/instructor-out": (d) => { d.instructor = null; return {}; },
  "GET results": (d, _, p) => ({ results: p.results, certificates: p.certificates }),
  "POST results": (d, b, p) => {
    const r = markCase(b.work);
    if (!r || !b.id) fail(400, "That result could not be read.");
    if (!p.results.some((x) => x.id === b.id)) p.results.unshift({ id: b.id, kind: "scenario", at: new Date().toISOString(), ...r });
    return { percent: r.percent, pass: r.pass };
  },
  "POST circuit/start": (d, b, p) => { const id = crypto.randomUUID(); p.results.unshift({ id, kind: "circuit", at: new Date().toISOString(), diving: b.diving === true, open: true }); return { id }; },
  "POST circuit/finish": (d, b, p) => {
    const run = p.results.find((x) => x.id === b.id && x.kind === "circuit");
    if (!run) fail(404, "This circuit was not started from your account.");
    if (run.open) {
      const total = markCircuit(b.stations, run.diving);
      if (!total) fail(400, "That result could not be read.");
      const { results, ...rest } = total;
      Object.assign(run, rest, { open: false });
      if (run.pass) award(p, `circuit:${run.id}`, "circuit", { score: run.percent, lines: results.map((r) => ({ name: SCENARIO[r.scenario].title, score: r.percent, note: r.level })) });
    }
    return { percent: run.percent, pass: run.pass, certificate: p.certificates.find((c) => c.source === `circuit:${run.id}`) || null, demo: true };
  },
  "GET acls": (d, _, p) => ({ record: p.acls?.record || null, rev: p.acls?.rev || 0, instructor: d.instructor || null }),
  "PUT acls": (d, b, p) => {
    const rev = p.acls?.rev || 0;
    if (b.rev !== rev) fail(409, "Your course was changed in another tab.");
    const record = protect({ ...newLearner({}), ...b.record }, p.acls?.record, d.instructor);
    record.certificate = p.acls?.record.certificate ?? null;
    p.acls = { record, rev: rev + 1 };
    const cert = p.certificates.find((c) => c.source === "acls");
    if (cert) cert.handsOn = record.handsOn;
    return { rev: rev + 1, handsOn: record.handsOn };
  },
  "POST acls/certificate": (d, _, p) => {
    const s = p.acls && aclsScores(p.acls.record);
    if (!s) fail(400, "Every stage must be passed first.");
    const until = new Date(); until.setFullYear(until.getFullYear() + 2);
    const certificate = award(p, "acls", "acls", { until: until.toISOString(), handsOn: p.acls.record.handsOn, levelName: LEVELS[s.level], ...s });
    p.acls.record.certificate = { no: certificate.no, at: certificate.at, until: certificate.until, level: certificate.level };
    p.acls.rev += 1;
    return { certificate, rev: p.acls.rev };
  },
};
/** Same paths and answers as the real API. */
export function demoCall(method, path, body = {}) {
  const name = `${method} ${path}`;
  const d = read();
  let out;
  if (CALLS[name]) out = CALLS[name](d, body);
  else if (!MINE[name]) fail(400, "This is not part of the demo. Any email and password works.");
  else { const p = d.people[d.me]; if (!p) fail(401, "Sign in to carry on."); out = MINE[name](d, body, p); }
  if (method !== "GET") write(d);
  return JSON.parse(JSON.stringify(out));
}
