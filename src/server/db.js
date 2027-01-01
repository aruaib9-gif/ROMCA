import { MongoClient } from "mongodb";

/** An error whose message is safe to show to the user. */
export class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }

async function open() {
  const client = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 6000 });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "fielder");
  const c = (name) => db.collection(name);
  await Promise.all([
    c("users").createIndex({ email: 1 }, { unique: true }),
    c("sessions").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    c("sessions").createIndex({ userId: 1 }),
    c("limits").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    c("results").createIndex({ userId: 1, at: -1 }),
    c("certificates").createIndex({ no: 1 }, { unique: true }),
    c("certificates").createIndex({ userId: 1, source: 1 }, { unique: true }),
  ]);
  return { client, users: c("users"), sessions: c("sessions"), limits: c("limits"), results: c("results"), acls: c("acls"), certificates: c("certificates") };
}
/** One connection, kept between requests. */
export function store() {
  if (!process.env.MONGODB_URI) throw new Refusal(503, "Sign-in is not set up on this site yet.");
  globalThis.fielderDb ||= open().catch((e) => { globalThis.fielderDb = null; throw e; });
  return globalThis.fielderDb;
}
