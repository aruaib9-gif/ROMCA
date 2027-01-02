import { useEffect, useState } from "react";
import { goMenu, useGame } from "../store.js";
import { call, forgot, join, signOut, useAccount } from "../account.js";
import { Certificate } from "./Certificate.jsx";

const Field = ({ label, hint, ...rest }) => <label>{label}<input maxLength={200} required {...rest} />{hint && <small>{hint}</small>}</label>;
export function Account() {
  const reset = useAccount((g) => g.reset);
  const waiting = useAccount((g) => Boolean(g.after));
  const [mode, setMode] = useState(reset ? "reset" : "signin");
  const [f, setF] = useState({ name: "", staffId: "", email: "", password: "", profession: "", employer: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const demo = useAccount((g) => g.demo);
  const [sent, setSent] = useState("");
  const isNew = mode === "signup";
  const lost = mode === "forgot";
  const send = async (e) => {
    e.preventDefault();
    if (isNew && !f.profession) { setError("Choose your profession."); return; }
    setBusy(true); setError("");
    if (lost) { try { await forgot(f.email); setSent(f.email.trim()); } catch (x) { setError(x.message); } setBusy(false); return; }
    try { await join(mode, mode === "signin" ? { email: f.email, password: f.password } : mode === "reset" ? { token: reset, password: f.password } : f); } catch (x) { setError(x.message); setBusy(false); }
  };
  const swap = (to) => { setMode(to); setError(""); setSent(""); };
  if (sent) return <main className="sheet-wrap"><div className="sheet account" role="status"><h1>Check your email</h1><p>If {sent} has a ROMCA Training account, a reset link is on its way. It works once, for one hour.</p><p>Nothing after a few minutes? Look in your spam folder, and check the address is right.</p><div className="row"><button className="btn main" onClick={() => swap("signin")}>Back to sign in</button><button className="btn quiet" onClick={() => swap("forgot")}>Try another email</button></div></div></main>;
  return (
    <main className="sheet-wrap"><form className="sheet account" onSubmit={send}>
      <h1>{{ signin: "Sign in", signup: "Create your account", reset: "Choose a new password", forgot: "Forgot your password?" }[mode]}</h1>
      {demo && <p className="demo-note"><b>Demo: any email and password works.</b> Your work stays in this browser, and certificates are samples.</p>}
      {lost && <p>Enter the email you signed up with. We will send you a link to choose a new password.</p>}
      {mode !== "reset" && !lost && !demo && <p>{waiting ? "You need an account for assessments and the ACLS course, so your results and certificates are yours." : "Your results and certificates are kept in your account."}</p>}
      {isNew && <><Field label="Full name" maxLength={80} autoComplete="name" autoFocus {...bind("name")} /><Field label="Staff ID" maxLength={40} autoComplete="off" {...bind("staffId")} />
        <fieldset><legend>Profession</legend><div className="chips big">{["Doctor", "Nurse", "Paramedic", "Other"].map((x) => <button type="button" key={x} aria-pressed={f.profession === x} onClick={() => setF({ ...f, profession: x })}>{x}</button>)}</div></fieldset>
        <Field label="Employer (optional)" required={false} maxLength={80} autoComplete="organization" {...bind("employer")} /></>}
      {mode !== "reset" && <Field label="Email" type="email" autoComplete="email" {...bind("email")} />}
      {!lost && <><Field label={mode === "reset" ? "New password" : "Password"} hint={mode === "signin" ? "" : "At least 10 characters"} type={show ? "text" : "password"} minLength={mode === "signin" ? 1 : 10} autoComplete={mode === "signin" ? "current-password" : "new-password"} {...bind("password")} />
      <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label></>}
      {error && <p className="failure" role="alert">{error}</p>}
      <div className="row"><button className="btn main" disabled={busy}>{busy ? "One moment..." : { signin: "Sign in", signup: "Create account", reset: "Save and sign in", forgot: "Send the link" }[mode]}</button><button type="button" className="btn quiet" onClick={() => { if (lost) { swap("signin"); return; } useAccount.setState({ after: null, reset: null }); goMenu(); }}>Back</button></div>
      {mode === "signin" && <p className="swap">New here? <button type="button" onClick={() => swap("signup")}>Create an account</button></p>}
      {mode === "signin" && !demo && <p className="swap tight"><button type="button" onClick={() => swap("forgot")}>Forgot your password?</button></p>}
      {mode === "reset" && error && <p className="swap"><button type="button" onClick={() => swap("forgot")}>Send me a new link</button></p>}
      {isNew && <p className="swap">Already have an account? <button type="button" onClick={() => swap("signin")}>Sign in</button>{!demo && <small>We keep your details, results and certificates. Anyone you give a certificate number to can check that certificate.</small>}</p>}
    </form></main>
  );
}

/** Sign in, or the person's name with a way out. */
export function Who() {
  const user = useAccount((g) => g.user);
  const [error, setError] = useState("");
  if (user === undefined) return null;
  if (!user) return <button className="btn quiet" onClick={() => useGame.setState({ screen: "account" })}>Sign in</button>;
  return <><span className="signed">{user.name}{user.demo && " (demo)"}</span><button className="btn quiet" onClick={() => signOut().catch((e) => setError(e.message))}>{error ? "Try again" : "Sign out"}</button></>;
}

export const showCertificate = (cert, back) => useGame.setState({ screen: "certificate", cert, certBack: back });
export function CertificateScreen() {
  const cert = useGame((g) => g.cert);
  const back = useGame((g) => g.certBack);
  const [copied, setCopied] = useState("");
  const link = `${location.origin}/certificate/${cert.no}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied("Link copied"); } catch { setCopied(link); } };
  return <main className="sheet-wrap"><div className="cert-page"><Certificate cert={cert} site={location.origin} /><div className="row"><button className="btn main" onClick={() => window.print()}>Print or save as PDF</button>{!cert.demo && <button className="btn" onClick={copy}>Copy the link</button>}<button className="btn quiet" onClick={() => useGame.setState({ screen: back })}>Back</button></div><p role="status">{cert.demo ? "This is a sample from the demo. Its QR code opens a page that says so." : copied || "Anyone with the link can check that this certificate is real."}</p></div></main>;
}

const when = (x) => new Date(x).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
export function MyResults() {
  const user = useAccount((g) => g.user);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = () => { setError(""); call("GET", "results").then(setData, (e) => setError(e.message)); };
  useEffect(() => { if (user) load(); }, [user]);
  if (!user) return <p>Sign in to see your certificates and assessment results. <button className="btn small" onClick={() => { useAccount.setState({ after: () => useGame.setState({ screen: "records" }) }); useGame.setState({ screen: "account" }); }}>Sign in</button></p>;
  if (error) return <p className="failure" role="alert">{error} <button className="btn small" onClick={load}>Try again</button></p>;
  if (!data) return <p>Loading your results...</p>;
  return <>
    <h2 className="gap">Certificates</h2>
    {!data.certificates.length && <p className="empty">Pass the practical circuit or the ACLS course to earn a certificate.</p>}
    <div className="answers">{data.certificates.map((c) => <button key={c.no} className="act" onClick={() => showCertificate(c, "records")}><span><b>{c.kind === "acls" ? "ROMCA ACLS" : "Practical circuit"}</b><small>{when(c.at)}, {c.no}</small></span><span>{c.kind === "circuit" ? `${c.score}%` : `Level ${c.level}`}</span></button>)}</div>
    <h2 className="gap">Assessments</h2>
    {!data.results.length ? <p className="empty">No assessments yet.</p> : <div className="scroll-x"><table><thead><tr><th>Date</th><th>What</th><th>Score</th><th>Result</th></tr></thead><tbody>{data.results.map((r) => <tr key={r.id}><td>{when(r.at)}</td><td>{r.kind === "circuit" ? "Practical circuit" : `${r.code} ${r.title}`}</td><td className="num">{r.open ? "-" : `${r.percent}%`}</td><td>{r.open ? "Not finished" : r.kind === "circuit" ? (r.pass ? "Passed" : `${r.passed} of ${r.stations} passed`) : r.level}</td></tr>)}</tbody></table></div>}
  </>;
}
