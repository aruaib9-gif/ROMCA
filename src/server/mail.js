import nodemailer from "nodemailer";

const env = process.env;
export const mailReady = () => Boolean(env.SMTP_HOST && env.MAIL_FROM);
/** Never taken from the request: a forged address there would put a stranger's site in our email. */
const site = () => (env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5190")).replace(/\/$/, "");
// The token sits after #, so browsers never send it to a server or write it in a log.
export const resetLink = (token, base = site()) => `${base}/#reset=${token}`;
const safe = (x) => x.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendReset(user, token) {
  const link = resetLink(token);
  const port = Number(env.SMTP_PORT) || 587;
  const mail = nodemailer.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465 && env.NODE_ENV === "production", auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000 });
  await mail.sendMail({
    from: env.MAIL_FROM, to: { name: user.name, address: user.email }, subject: "Choose a new ROMCA Training password",
    text: `Hello ${user.name},\n\nUse this link to choose a new password for ROMCA Training. It works once, for one hour.\n\n${link}\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#10232b;max-width:520px"><p>Hello ${safe(user.name)},</p><p>Use this button to choose a new password for ROMCA Training. It works once, for one hour.</p><p><a href="${link}" style="display:inline-block;background:#d14a10;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold">Choose a new password</a></p><p>If the button does not work, copy this link into your browser:<br>${link}</p><p>If you did not ask for this, ignore this email. Your password has not changed.</p></div>`,
  });
}
