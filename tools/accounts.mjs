// Account jobs for the person who runs the site. Needs MONGODB_URI.
//   npm run reset-link -- person@company.com https://field-er.vercel.app
//   npm run make-instructor -- person@company.com
import { store } from "../src/server/db.js";
import { issue } from "../src/server/auth.js";
import { resetLink } from "../src/server/mail.js";

const [job, email = "", site = "http://localhost:5190"] = process.argv.slice(2);
const db = await store();
const user = await db.users.findOne({ email: email.toLowerCase() });
if (!user) { console.error(`No account uses ${email || "that email"}.`); process.exitCode = 1; }
else if (job === "reset-link") console.log(`Send this to ${user.name}. It works once, for one hour:\n${resetLink((await issue(db, "reset", user._id)).token, site.replace(/\/$/, ""))}`);
else if (job === "make-instructor") { await db.users.updateOne({ _id: user._id }, { $set: { instructor: true } }); console.log(`${user.name} is now an instructor.`); }
else { console.error("Use reset-link or make-instructor."); process.exitCode = 1; }
await db.client.close();
