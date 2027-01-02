import { cookies } from "next/headers";
import { after } from "next/server";
import { handle } from "../../../server/api.js";
import { COOKIE, GRANT } from "../../../server/auth.js";

export const dynamic = "force-dynamic";
export const maxDuration = 20;
const MAX = 3_000_000;
const json = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function run(request, { params }) {
  const path = (await params).path.join("/");
  let body = {};
  if (request.method !== "GET") {
    // Only this site's own pages may change anything.
    const origin = request.headers.get("origin");
    if (!origin || URL.parse(origin)?.host !== request.headers.get("host") || !request.headers.get("content-type")?.startsWith("application/json")) return json(403, { error: "This request did not come from ROMCA Training." });
    const text = await request.text();
    if (text.length > MAX) return json(413, { error: "That is too large to save." });
    try { body = JSON.parse(text); } catch { return json(400, { error: "That request could not be read." }); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json(400, { error: "That request could not be read." });
  }
  const jar = await cookies();
  const ip = (request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0] || "local").trim();
  const out = await handle(request.method, path, body, { token: jar.get(COOKIE)?.value, grant: jar.get(GRANT)?.value, ip });
  for (const [name, value, seconds] of out.cookies || []) jar.set(name, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: seconds });
  if (out.later) after(() => out.later().catch((e) => console.error(`${path} follow-up failed:`, e.name, e.code || "", e.message)));
  return json(out.status || 200, out.body);
}
export { run as GET, run as POST, run as PUT };
