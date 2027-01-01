import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Refusal } from "./db.js";

export const COOKIE = "fielder_session";
export const GRANT = "fielder_instructor";
const DAY = 86400;
const SPAN = { session: 7 * DAY, instructor: 7200, reset: 3600 };
const derive = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) { const salt = randomBytes(16); return { salt: salt.toString("base64"), hash: (await derive(password.normalize("NFKC"), salt, 64, COST)).toString("base64") }; }
const DUMMY = { salt: "AAAAAAAAAAAAAAAAAAAAAA==", hash: Buffer.alloc(64).toString("base64") };
/** Takes the same time whether or not the account exists. */
async function matches(password, user) { const p = user?.password || DUMMY; const got = await derive(password.normalize("NFKC"), Buffer.from(p.salt, "base64"), 64, COST); return timingSafeEqual(got, Buffer.from(p.hash, "base64")) && Boolean(user); }

const digest = (token) => createHash("sha256").update(token).digest("hex");
/** The database keeps only a fingerprint of each token. */
export async function issue(db, kind, userId, extra = {}) { const token = randomBytes(32).toString("base64url"); await db.sessions.insertOne({ _id: digest(token), kind, userId, ...extra, expires: new Date(Date.now() + SPAN[kind] * 1000) }); return { token, seconds: SPAN[kind] }; }
export const find = (db, kind, token) => (token ? db.sessions.findOne({ _id: digest(token), kind, expires: { $gt: new Date() } }) : null);
export const drop = (db, token) => token && db.sessions.deleteOne({ _id: digest(token) });
export const take = (db, kind, token) => db.sessions.findOneAndDelete({ _id: digest(token), kind, expires: { $gt: new Date() } });

/** Counts tries and refuses when there are too many. */
export async function limit(db, key, max, seconds) {
  const _id = digest(key);
  const now = new Date();
  await db.limits.deleteOne({ _id, expires: { $lte: now } });
  const r = await db.limits.findOneAndUpdate({ _id }, { $inc: { n: 1 }, $setOnInsert: { expires: new Date(now.getTime() + seconds * 1000) } }, { upsert: true, returnDocument: "after" });
  if (r.n > max) throw new Refusal(429, "Too many tries. Wait 15 minutes, then try again.");
}
export async function checkPassword(db, email, password, ip) {
  await limit(db, `try:${email}:${ip}`, 8, 900);
  await limit(db, `try:${ip}`, 100, 900);
  const user = await db.users.findOne({ email });
  if (!(await matches(password, user))) throw new Refusal(401, "That email and password do not match.");
  await db.limits.deleteOne({ _id: digest(`try:${email}:${ip}`) });
  return user;
}
