import { create } from "zustand";
import { useGame } from "./store.js";

/** user: undefined while checking, null when signed out. */
export const useAccount = create(() => ({ user: undefined, after: null, reset: null, demo: false }));
const set = useAccount.setState;
export const me = () => useAccount.getState().user;

/** One API call. Throws an Error with a message that can be shown. */
export async function call(method, path, body) {
  let r, data;
  try {
    r = await fetch(`/api/${path}`, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) });
    data = await r.json();
  } catch { throw Object.assign(new Error("ROMCA Training could not be reached. Check your connection, then try again."), { status: 0 }); }
  const demo = r.status === 503 && data.demo === true;
  if (demo !== useAccount.getState().demo) set({ demo });
  if (demo) try { return (await import("./demo.js")).demoCall(method, path, body); } catch (e) { if (e.status === 401) set({ user: null }); throw e; }
  if (r.ok) return data;
  if (r.status === 401 && !path.startsWith("auth/")) set({ user: null });
  throw Object.assign(new Error(data.error || "Something went wrong. Try again."), { status: r.status });
}

export async function checkAccount() {
  const reset = new URLSearchParams(location.hash.slice(1)).get("reset");
  if (reset) { history.replaceState(null, "", location.pathname); set({ reset }); useGame.setState({ screen: "account" }); }
  try { enter((await call("GET", "auth/me")).user); } catch { set({ user: null }); }
}
function enter(user) { set({ user }); if (user) sendWaiting(); }
export const forgot = (email) => call("POST", "auth/forgot", { email });
/** path: signin, signup or reset. */
export async function join(path, body) {
  const { user } = await call("POST", `auth/${path}`, body);
  const { after } = useAccount.getState();
  enter(user);
  set({ after: null, reset: null });
  if (after) after(); else useGame.setState({ screen: "menu" });
}
export async function signOut() { await call("POST", "auth/signout", {}); set({ user: null }); useGame.setState({ screen: "menu", sim: null, circuit: null }); }
/** Runs next now, or after the person has signed in. */
export function withAccount(next) { if (me()) next(); else { set({ after: next }); useGame.setState({ screen: "account" }); } }

// Finished work waits here until the server has it, so a lost connection loses nothing.
const KEY = "field-er.waiting.v1";
const waiting = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const keep = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage is full or blocked */ } };
export async function deliver(path, body) {
  const user = me()?.id;
  if (!waiting().some((x) => x.body.id === body.id)) keep([...waiting(), { user, path, body }]);
  const done = () => keep(waiting().filter((x) => x.body.id !== body.id));
  try { const r = await call("POST", path, body); done(); return r; } catch (e) { if ([400, 404].includes(e.status)) done(); throw e; }
}
async function sendWaiting() { for (const x of waiting()) if (x.user === me()?.id) try { await deliver(x.path, x.body); } catch { /* tried again next time */ } }
