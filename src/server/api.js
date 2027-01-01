import { randomInt, randomUUID } from "node:crypto";
import { Refusal, store } from "./db.js";
import { COOKIE, GRANT, checkPassword, drop, find, hashPassword, issue, limit, take } from "./auth.js";
import { mailReady, sendReset } from "./mail.js";
import { aclsScores, markCase, markCircuit, protect } from "./marking.js";
import { SCENARIO } from "../scenarios/index.js";
import { LEVELS, newLearner } from "../acls/course.js";
import { SIGNED_OFF } from "../acls/content.js";

const str = (x, max) => (typeof x === "string" ? x.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, max) : "");
const emailOf = (x) => { const e = str(x, 200).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Refusal(400, "Enter a full email address, such as name@company.com."); return e; };
const passwordOf = (x) => { if (typeof x !== "string" || x.length < 10) throw new Refusal(400, "Use a password with at least 10 characters."); if (x.length > 200) throw new Refusal(400, "That password is too long."); return x; };
const publicUser = (u) => ({ id: u._id, name: u.name, staffId: u.staffId, email: u.email, profession: u.profession, employer: u.employer, instructor: Boolean(u.instructor) });
const signIn = async (db, user) => { const s = await issue(db, "session", user._id); return { body: { user: publicUser(user) }, cookies: [[COOKIE, s.token, s.seconds]] }; };
const code = () => Array.from({ length: 8 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
/** What anyone holding the certificate number may see. */
const publicCert = ({ no, kind, name, staffId, score, lines, level, at, until, handsOn }) => ({ no, kind, name, staffId, score, lines, level, levelName: LEVELS[level], at, until, handsOn, draft: kind === "acls" && !SIGNED_OFF });

/** One certificate for each passed assessment, however often it is asked for. */
async function award(db, user, source, make) {
  const old = await db.certificates.findOne({ userId: user._id, source });
  if (old) return publicCert(old);
  const at = new Date();
  const { prefix, ...rest } = make(at);
  const cert = { no: `${prefix}-${at.getFullYear()}-${code()}`, userId: user._id, source, name: user.name, staffId: user.staffId, at, ...rest };
  try { await db.certificates.insertOne(cert); } catch (e) { const again = e.code === 11000 && await db.certificates.findOne({ userId: user._id, source }); if (!again) throw e; return publicCert(again); }
  return publicCert(cert);
}

const OPEN = {
  "POST auth/signup": async (db, b, { ip }) => {
    const user = { _id: randomUUID(), name: str(b.name, 80), staffId: str(b.staffId, 40), email: emailOf(b.email), profession: ["Doctor", "Nurse", "Paramedic", "Other"].includes(b.profession) ? b.profession : "Other", employer: str(b.employer, 80), createdAt: new Date() };
    if (!user.name || !user.staffId) throw new Refusal(400, "Enter your full name and staff ID. They are printed on your certificate.");
    const password = passwordOf(b.password);
    await limit(db, `signup:${ip}`, 60, 900);
    user.password = await hashPassword(password);
    try { await db.users.insertOne(user); } catch (e) { if (e.code === 11000) throw new Refusal(409, "There is already an account with that email. Sign in instead."); throw e; }
    return signIn(db, user);
  },
  "POST auth/signin": async (db, b, { ip }) => signIn(db, await checkPassword(db, emailOf(b.email), typeof b.password === "string" ? b.password.slice(0, 200) : "", ip)),
  "POST auth/signout": async (db, _, { token, grant }) => { await Promise.all([drop(db, token), drop(db, grant)]); return { body: {}, cookies: [[COOKIE, "", 0], [GRANT, "", 0]] }; },
  // The answer is the same, and as fast, whether or not the account exists. The email goes out after it.
  "POST auth/forgot": async (db, b, { ip }) => {
    if (!mailReady()) throw new Refusal(503, "Reset emails are not set up yet. Ask the person who runs your training for a reset link.");
    const email = emailOf(b.email);
    await limit(db, `forgot:${email}`, 3, 900);
    await limit(db, `forgot:${ip}`, 30, 900);
    return { body: {}, later: async () => {
      const user = await db.users.findOne({ email });
      if (!user) return;
      await db.sessions.deleteMany({ userId: user._id, kind: "reset" });
      const { token } = await issue(db, "reset", user._id);
      await sendReset(user, token);
    } };
  },
  "POST auth/reset": async (db, b, { ip }) => {
    const password = passwordOf(b.password);
    await limit(db, `reset:${ip}`, 20, 900);
    const t = await take(db, "reset", str(b.token, 100));
    const user = t && await db.users.findOneAndUpdate({ _id: t.userId }, { $set: { password: await hashPassword(password) } }, { returnDocument: "after" });
    if (!user) throw new Refusal(400, "This reset link has been used or has expired. Ask for a new one.");
    await db.sessions.deleteMany({ userId: user._id });
    return signIn(db, user);
  },
  "GET auth/me": async (db, _, ctx) => ({ body: { user: ctx.user ? publicUser(ctx.user) : null } }),
};
const SIGNED_IN = {
  // An instructor signs in on the learner's device for two hours.
  "POST auth/instructor": async (db, b, { ip, user }) => {
    const who = await checkPassword(db, emailOf(b.email), typeof b.password === "string" ? b.password.slice(0, 200) : "", ip);
    if (!who.instructor) throw new Refusal(403, "That account is not an instructor account.");
    if (who._id === user._id) throw new Refusal(403, "You cannot be the instructor for your own course.");
    const g = await issue(db, "instructor", who._id, { name: who.name, learner: user._id });
    return { body: { name: who.name }, cookies: [[GRANT, g.token, g.seconds]] };
  },
  "POST auth/instructor-out": async (db, _, { grant }) => { await drop(db, grant); return { body: {}, cookies: [[GRANT, "", 0]] }; },

  "GET results": async (db, _, { user }) => {
    const [results, certificates] = await Promise.all([db.results.find({ userId: user._id }, { projection: { userId: 0, results: 0 } }).sort({ at: -1 }).limit(200).toArray(), db.certificates.find({ userId: user._id }).sort({ at: -1 }).toArray()]);
    return { body: { results: results.map(({ _id, ...r }) => ({ id: _id, ...r })), certificates: certificates.map(publicCert) } };
  },
  "POST results": async (db, b, { user }) => {
    const r = markCase(b.work);
    const id = str(b.id, 40);
    if (!r || !id) throw new Refusal(400, "That result could not be read.");
    await db.results.updateOne({ _id: `${user._id}:${id}` }, { $setOnInsert: { userId: user._id, kind: "scenario", at: new Date(), ...r } }, { upsert: true });
    return { body: { percent: r.percent, pass: r.pass } };
  },
  "POST circuit/start": async (db, b, { user }) => {
    const id = randomUUID();
    await db.results.insertOne({ _id: id, userId: user._id, kind: "circuit", at: new Date(), diving: b.diving === true, open: true });
    return { body: { id } };
  },
  "POST circuit/finish": async (db, b, { user }) => {
    const mine = { _id: str(b.id, 40), userId: user._id, kind: "circuit" };
    let run = await db.results.findOne(mine);
    if (!run) throw new Refusal(404, "This circuit was not started from your account.");
    if (run.open) {
      const total = markCircuit(b.stations, run.diving);
      if (!total) throw new Refusal(400, "That result could not be read.");
      run = await db.results.findOneAndUpdate({ ...mine, open: true }, { $set: { ...total, open: false, finishedAt: new Date() } }, { returnDocument: "after" }) || await db.results.findOne(mine);
    }
    const certificate = run.pass ? await award(db, user, `circuit:${run._id}`, () => ({ prefix: "RCIR", kind: "circuit", score: run.percent, lines: run.results.map((r) => ({ name: SCENARIO[r.scenario].title, score: r.percent, note: r.level })) })) : null;
    return { body: { percent: run.percent, pass: run.pass, certificate } };
  },

  "GET acls": async (db, _, { user, instructor }) => { const d = await db.acls.findOne({ _id: user._id }); return { body: { record: d?.record || null, rev: d?.rev || 0, instructor: instructor?.name || null } }; },
  "PUT acls": async (db, b, { user, instructor }) => {
    const old = await db.acls.findOne({ _id: user._id });
    const rev = old?.rev || 0;
    if (b.rev !== rev) throw new Refusal(409, "Your course was changed on another device.");
    const r = b.record;
    const blank = newLearner({});
    if (!r || typeof r !== "object" || !["bls", "airway", "written", "mega"].every((k) => Array.isArray(r.parts?.[k]?.attempts) && Array.isArray(r.parts[k].fix)) || !r.modules || !r.practice) throw new Refusal(400, "That course record could not be read.");
    const record = protect(Object.fromEntries(Object.keys(blank).map((k) => [k, r[k] ?? blank[k]])), old?.record, instructor?.name);
    record.profile = { name: user.name, staffId: user.staffId, profession: user.profession, employer: user.employer, date: user.createdAt.toISOString() };
    record.certificate = old?.record.certificate ?? null;
    const at = new Date();
    if (old) { const w = await db.acls.updateOne({ _id: user._id, rev }, { $set: { record, at }, $inc: { rev: 1 } }); if (!w.modifiedCount) throw new Refusal(409, "Your course was changed on another device."); }
    else try { await db.acls.insertOne({ _id: user._id, record, at, rev: 1 }); } catch (e) { if (e.code === 11000) throw new Refusal(409, "Your course was changed on another device."); throw e; }
    // A later hands-on sign-off is added to a certificate that was already issued.
    if (record.certificate) await db.certificates.updateOne({ userId: user._id, source: "acls" }, { $set: { handsOn: record.handsOn } });
    return { body: { rev: rev + 1, handsOn: record.handsOn } };
  },
  "POST acls/certificate": async (db, _, { user }) => {
    const d = await db.acls.findOne({ _id: user._id });
    const s = d && aclsScores(d.record);
    if (!s) throw new Refusal(400, "Every stage must be passed first.");
    const certificate = await award(db, user, "acls", (at) => { const until = new Date(at); until.setFullYear(until.getFullYear() + 2); return { prefix: "RACLS", kind: "acls", until, handsOn: d.record.handsOn, ...s }; });
    const { no, at, until, level } = certificate;
    await db.acls.updateOne({ _id: user._id }, { $set: { "record.certificate": { no, at, until, level } }, $inc: { rev: 1 } });
    return { body: { certificate, rev: d.rev + 1 } };
  },
};

/** Every API call. Returns { status, body, cookies, later }. */
export async function handle(method, path, body, ctx) {
  try {
    const name = `${method} ${path}`;
    const open = Object.hasOwn(OPEN, name) ? OPEN[name] : null;
    const closed = Object.hasOwn(SIGNED_IN, name) ? SIGNED_IN[name] : null;
    if (!open && !closed) throw new Refusal(404, "There is nothing here.");
    // No database yet: the browser runs the demo instead. A database that is down never does this.
    if (!process.env.MONGODB_URI) return { status: 503, body: { error: "Sign-in is not set up on this site yet.", demo: true } };
    const db = await store();
    const session = await find(db, "session", ctx.token);
    ctx.user = session && await db.users.findOne({ _id: session.userId });
    if (closed && !ctx.user) throw new Refusal(401, "Sign in to carry on.");
    if (closed) { const g = await find(db, "instructor", ctx.grant); ctx.instructor = g?.learner === ctx.user._id ? g : null; }
    return await (open || closed)(db, body, ctx);
  } catch (e) {
    if (e instanceof Refusal) return { status: e.status, body: { error: e.message } };
    console.error(`${method} ${path} failed:`, e.name, e.message);
    return { status: 500, body: { error: "Something went wrong on our side. Try again in a moment." } };
  }
}
export async function certificateByNumber(no) {
  if (!/^(RCIR|RACLS)-\d{4}-[A-Z2-9]{8}$/.test(no)) return null;
  const c = await (await store()).certificates.findOne({ no });
  return c && publicCert(c);
}
