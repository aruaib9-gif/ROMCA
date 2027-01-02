import { useEffect, useState } from "react";
import { GLOSSARY, MODULE, MODULES, NOTICE, SKILLS } from "../content.js";
import { CASE, CASES, MEGACODES } from "../cases.js";
import { LEVELS, PARTS, PRACTICE_NEEDED, STAGES, closePending, finishCheck, level, moduleDone, moduleOpen, partStatus, practiceCount, refreshDue, resultsCode, stageOpen, stageState, suggested } from "../course.js";
import { beginCase, certify, go, instructorIn, instructorOut, leave, loadCourse, openCase, resume, startMega, update, useAcls, useLearner } from "../store.js";
import { call, useAccount } from "../../account.js";
import { showCertificate } from "../../ui/Account.jsx";
import { unlockSound } from "../../sound.js";
import { Cards } from "./Cards.jsx";
import { Code } from "./Code.jsx";
import { AirwayStation, BlsStation, Gallery, RhythmDrill } from "./Drills.jsx";
import { Test, Topics } from "./Test.jsx";

const day = (x) => (x ? new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
const Back = ({ to = "map", args, children = "Back to the course map" }) => <button className="btn quiet" onClick={() => go(to, args)}>{children}</button>;
const KIND = { guided: "Guided case", check: "Module check", practice: "Practice megacode", mega: "Megacode assessment", instructor: "Instructor session" };

function Home() {
  const c = useLearner();
  return (
    <div className="sheet"><h1>ROMCA ACLS</h1><p className="lead">Advanced cardiac life support, aligned with the AHA 2025 guidelines. Eight stages, about 10 to 14 hours.</p>
      <p>Signed in as {c.profile.name}, staff ID {c.profile.staffId}. {useAccount.getState().demo ? "This is a demo, so your progress is saved in this browser only." : "Your progress is saved to your account, so you can carry on from any device."}</p>
      <div className="row"><button className="btn main" onClick={resume}>{c.place ? "Carry on with the course" : "Start the course"}</button><button className="btn quiet" onClick={leave}>Back to ROMCA Field ER</button></div>
      <p className="soft gap">{NOTICE}</p></div>
  );
}

const PAGE = { pre: "pre", learn: "modules", practice: "practice", skills: "skills", written: "writtenIntro", mega: "megaIntro", fix: "fix", result: "result" };
function Map_() {
  const c = useLearner();
  const problem = useAcls((g) => g.problem);
  const info = {
    pre: c.pretest ? `Pre-test ${c.pretest.right} of ${c.pretest.total}` : "Self-check and 20 questions", learn: `${MODULES.filter((m) => moduleDone(c, m.id)).length} of 10 modules`, practice: `${Math.min(practiceCount(c), 99)} done, ${PRACTICE_NEEDED} needed`,
    skills: "BLS with defibrillation, and airway", written: c.parts.written.attempts.length ? `Best ${Math.max(...c.parts.written.attempts.map((a) => a.right || 0))} of 25` : "25 questions, 21 to pass", mega: c.parts.mega.attempts.length ? `Best ${Math.max(...c.parts.mega.attempts.map((a) => a.score || 0))}%` : "One megacode, no hints", fix: "Only if a part is not passed", result: "ROMCA level and certificate",
  };
  const next = STAGES.find(([id]) => stageState(c, id) === "open" && !(id === "fix" && !stageOpen(c, "fix")))?.[0];
  return (
    <div className="sheet wide"><div className="split top"><div><h1>Course map</h1><p>{c.profile.name}, staff ID {c.profile.staffId}</p></div><div className="row flat"><button className="btn small" onClick={() => go("records")}>Progress</button><button className="btn small" onClick={() => go("help")}>Help</button><button className="btn small" onClick={() => go("instructor")}>Instructor</button></div></div>
      {problem && <p className="failure" role="alert">{problem}</p>}
      {c.test && <p className="failure"><b>Your written test is still running.</b><button className="btn small" onClick={() => go("test")}>Go back to the test</button></p>}
      {refreshDue(c) && <p className="failure"><b>Your certificate expires on {day(c.certificate.until)}.</b>Repeat modules M3, M4 and M7, and one practice megacode.</p>}
      <ol className="stages">{STAGES.map(([id, name], i) => { const state = stageState(c, id); return <li key={id}><button className={`stage-row ${state.replace(" ", "-")}`} disabled={state === "locked" || state === "not needed"} onClick={() => go(PAGE[id])}><b>{i + 1}</b><span><strong>{name}</strong><small>{info[id]}</small></span><em>{state === "open" && id === next ? "Next" : state[0].toUpperCase() + state.slice(1)}{c.stageAt[id] && <small>{day(c.stageAt[id])}</small>}</em></button></li>; })}</ol>
      <div className="row"><button className="btn quiet" onClick={leave}>Back to ROMCA Field ER</button></div><p className="soft gap">{NOTICE}</p></div>
  );
}

function Pre() {
  const c = useLearner();
  const [r, setR] = useState(c.selfCheck || {});
  if (c.selfCheck && !c.pretest) return <Test kind="pre" />;
  if (c.pretest) { const s = suggested(c); return <div className="sheet"><h1>Pre-course done</h1><p className="lead">Pre-test: {c.pretest.right} of {c.pretest.total}</p><Topics topics={c.pretest.topics} />{s.length > 0 && <><h2 className="gap">Modules to focus on</h2><ul className="plain">{s.map((id) => <li key={id}>{id.toUpperCase()}: {MODULE[id].title}</li>)}</ul></>}<div className="row"><button className="btn main" onClick={() => go("modules")}>Go to the modules</button><Back /></div></div>; }
  return (
    <div className="sheet"><h1>How confident are you?</h1><p>Rate each skill from 1 (not confident) to 5 (very confident).</p>
      {SKILLS.map((s) => <fieldset key={s.id} className="rate"><legend>{s.label}</legend><div className="chips big">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-pressed={r[s.id] === n} onClick={() => setR({ ...r, [s.id]: n })}>{n}</button>)}</div></fieldset>)}
      <div className="row"><button className="btn main" disabled={Object.keys(r).length < SKILLS.length} onClick={() => update((x) => { x.selfCheck = r; })}>Carry on to the test</button><Back /></div></div>
  );
}

function Modules() {
  const c = useLearner();
  const focus = suggested(c);
  return <div className="sheet wide"><h1>Learning modules</h1><p>Each module has teaching, a guided case and a check. Passing the check opens the next module.</p>
    <ol className="stages">{MODULES.map((m) => { const open = moduleOpen(c, m.id); return <li key={m.id}><button className={`stage-row ${moduleDone(c, m.id) ? "complete" : open ? "open" : "locked"}`} disabled={!open} onClick={() => go("module", { id: m.id })}><b>{m.id.toUpperCase()}</b><span><strong>{m.title}</strong>{focus.includes(m.id) && <small>Suggested for you</small>}</span><em>{moduleDone(c, m.id) ? "Complete" : open ? "Open" : "Locked"}</em></button></li>; })}</ol>
    <div className="row"><Back /></div></div>;
}
function Module({ id }) {
  const c = useLearner();
  const m = MODULE[id];
  const rec = c.modules[id] || {};
  const guided = (m.guided || []).every((x) => rec.guided?.includes(x)) || c.unlocked;
  const row = (x, kind, ok) => <button key={x} className="act" disabled={!ok} onClick={() => openCase(x, { kind, module: id })}><span><b>{KIND[kind]}</b>: {CASE[x].title}</span><span>{kind === "guided" ? (rec.guided?.includes(x) ? "Done" : "Start") : rec.passed?.includes(x) ? "Passed" : ok ? "Start" : "After the guided case"}</span></button>;
  const next = MODULES[MODULES.indexOf(m) + 1];
  return <div className="sheet wide"><h1>{id.toUpperCase()}: {m.title}</h1>
    <div className="teach">{m.teach.map((t) => <section key={t.h}><h3>{t.h}</h3><ul>{t.points.map((p) => <li key={p}>{p}</li>)}</ul></section>)}</div>
    {id === "m3" && <details><summary>See all {17} rhythms with their names</summary><Gallery /></details>}
    <h2 className="gap">Now do it</h2><div className="answers">
      {id === "m1" && <button className="act" onClick={() => go("drill", { id: "bls" })}><span><b>Compression practice</b>: rate and 30:2</span><span>Start</span></button>}
      {m.guided?.map((x) => row(x, "guided", true))}{m.check?.map((x) => row(x, "check", guided))}
      {m.drill && <button className="act" onClick={() => go("drill", { id: m.drill })}><span><b>Module check</b>: {m.drill === "airway" ? "airway steps and breathing rate" : "30 rhythm strips"}</span><span>{moduleDone(c, id) ? "Do it again" : "Start"}</span></button>}</div>
    {moduleDone(c, id) && <p className="verdict good gap">Module complete.</p>}
    <div className="row">{moduleDone(c, id) && next && <button className="btn main" onClick={() => go("module", { id: next.id })}>Next: {next.title}</button>}<Back to="modules">All modules</Back></div></div>;
}
function Drill({ id }) {
  if (id === "rhythm") return <RhythmDrill />;
  if (id === "bls") return <BlsStation practice back={() => go("module", { id: "m1" })} />;
  return <AirwayStation practice back={() => go("module", { id: "m2" })} onPass={() => update((c) => finishCheck(c, "m2", "airway", ["airway"]))} />;
}
function Practice() {
  const c = useLearner();
  return <div className="sheet wide"><h1>Practice megacodes</h1><p>You lead. Hints and pause are available. Finish at least {PRACTICE_NEEDED} to open the skills stations.</p>
    <ol className="stages">{MEGACODES.map((id) => <li key={id}><button className="stage-row open" onClick={() => openCase(id, { kind: "practice" })}><b>{CASE[id].code}</b><span><strong>{CASE[id].title}</strong><small>{CASE[id].handover}</small></span><em>{c.practice[id] ? `Done ${c.practice[id]} time${c.practice[id] > 1 ? "s" : ""}` : "Start"}</em></button></li>)}</ol>
    <div className="row"><Back /></div></div>;
}
const STATUS = { ready: "Ready to start", passed: "Passed", fix: "Repeat the modules first", retake: "One retake left", instructor: "An instructor session is needed" };
function Skills() {
  const c = useLearner();
  return <div className="sheet"><h1>Skills stations</h1><p>Pass both to open the written test. There are no hints.</p><div className="answers">{["bls", "airway"].map((id) => { const s = partStatus(c, id); return <button key={id} className="act" disabled={!["ready", "retake"].includes(s)} onClick={() => go("station", { id })}><b>{PARTS[id]}</b><span>{STATUS[s]}</span></button>; })}</div>
    <p className="soft gap">A screen cannot measure compression depth or your hands-on airway skill. An instructor confirms those on a manikin.</p><div className="row"><Back /></div></div>;
}
function Blocked({ id }) { const c = useLearner(); const s = partStatus(c, id); return <div className="sheet"><h1>{PARTS[id]}</h1><p className="lead">{STATUS[s]}.</p><div className="row">{["fix", "instructor"].includes(s) && <button className="btn main" onClick={() => go("fix")}>See what to do</button>}<Back /></div></div>; }
function MegaIntro() {
  return <div className="sheet"><h1>Megacode assessment</h1><p className="lead">You will get one megacode, chosen at random. You lead the whole case.</p><ul className="plain"><li>There are no hints and no pause.</li><li>You need 90% of the checklist, and every rhythm treated correctly.</li><li>A critical mistake, such as a shock while someone is touching the patient, ends the case.</li><li>Starting counts as an attempt, even if you close the page.</li></ul><div className="row"><button className="btn main" onClick={startMega}>Get my megacode</button><Back /></div></div>;
}
function Fix() {
  const c = useLearner();
  const list = Object.keys(PARTS).filter((id) => ["fix", "retake", "instructor"].includes(partStatus(c, id)));
  return <div className="sheet"><h1>Remediation</h1>{!list.length && <p className="lead">Nothing to repeat.</p>}
    {list.map((id) => { const s = partStatus(c, id); const p = c.parts[id]; return <section key={id} className="gap"><h2>{PARTS[id]}</h2>
      {s === "fix" && <><p>Pass these module checks again. Then you have one retake.</p><div className="answers">{p.fix.map((m) => <button key={m} className="act" onClick={() => go("module", { id: m })}><span>{m.toUpperCase()}: {MODULE[m].title}</span><span>Open</span></button>)}</div></>}
      {s === "retake" && <><p>You are ready for your retake.</p><div className="row"><button className="btn main" onClick={() => go({ bls: "skills", airway: "skills", written: "writtenIntro", mega: "megaIntro" }[id])}>Go to the retake</button></div></>}
      {s === "instructor" && <p>Both attempts have been used. Book a session with an instructor, who can then open another attempt.</p>}</section>; })}
    <div className="row"><Back /></div></div>;
}

function Brief({ id, ctx }) {
  const d = CASE[id];
  const assess = ["check", "mega"].includes(ctx.kind);
  return <div className="sheet"><p className="kicker">{KIND[ctx.kind]}</p><h1>{d.code}: {d.title}</h1><p className="lead">{d.handover}</p>
    <h3 className="gap">Your team</h3><p>Ada and Musa can compress and manage the airway. Nurse Grace gives medicines. Dr Tunde helps with the airway and keeps time.</p>
    <p className="gap">{assess ? "There are no hints and no pause. A critical mistake ends the case." : ctx.kind === "guided" ? "The next step is shown on the screen all the way through." : ctx.kind === "instructor" ? "Open the Instructor panel to control the patient." : "Press Hint if you need the next step."}</p>
    <div className="row"><button className="btn main" autoFocus onClick={() => { unlockSound(); beginCase(id, ctx); }}>Start the case</button>{ctx.kind !== "mega" && <button className="btn quiet" onClick={() => (ctx.module ? go("module", { id: ctx.module }) : go(ctx.kind === "instructor" ? "instructor" : "practice"))}>Back</button>}{ctx.kind === "mega" && <Back>Not now</Back>}</div></div>;
}

const PROMPTS = ["What went well?", "What was difficult?", "What will you do differently?"];
function Replay({ sheet, onClose }) {
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  useEffect(() => { if (!on) return undefined; if (at >= sheet.log.length - 1) { setOn(false); return undefined; } const id = setTimeout(() => setAt(at + 1), 1800); return () => clearTimeout(id); }, [on, at, sheet]);
  const e = sheet.log[at];
  return <div className="sheet wide replay"><div className="split"><h1>Group debrief: {sheet.code}</h1><button className="btn small" onClick={onClose}>Close</button></div>
    {e ? <><div className="now" aria-live="polite"><time>{mmss(e.t)}</time><p className={e.bad ? "bad" : ""}>{e.text}</p></div>
      <input type="range" aria-label="Move through the case" min="0" max={sheet.log.length - 1} value={at} onChange={(x) => { setOn(false); setAt(Number(x.target.value)); }} />
      <div className="row"><button className="btn" disabled={!at} onClick={() => { setOn(false); setAt(at - 1); }}>Previous</button><button className="btn main" onClick={() => setOn(!on)}>{on ? "Pause" : "Play"}</button><button className="btn" disabled={at >= sheet.log.length - 1} onClick={() => { setOn(false); setAt(at + 1); }}>Next</button></div></> : <p>Nothing was recorded.</p>}
    <div className="cols"><section><h2>Checklist</h2><Ticks items={sheet.items} /></section><section><h2>Talk about it</h2><ul className="prompts">{PROMPTS.map((p) => <li key={p}>{p}</li>)}</ul></section></div></div>;
}
const Ticks = ({ items }) => <ul className="ticks">{items.map((i) => <li key={i.id} className={i.ok ? "ok" : "no"}><b>{i.ok ? "Met" : "Not met"}</b><span>{i.text}{i.why && <small>{i.why}</small>}</span></li>)}</ul>;
function Sheet({ sheet: n, ctx }) {
  const c = useLearner();
  const s = c.sheets[n];
  const [replay, setReplay] = useState(false);
  if (!s) return <div className="sheet"><p>This code sheet is no longer saved.</p><Back /></div>;
  if (replay) return <Replay sheet={s} onClose={() => setReplay(false)} />;
  const on = ctx?.kind;
  return <div className="sheet wide"><div className="result-head"><div><p className="kicker">{KIND[s.kind]}</p><h1>{s.code}: {s.title}</h1><p className="lead">{s.pass ? "Passed." : s.failures.length ? "Not passed: a critical mistake was made." : "Not passed yet."}</p><p className="soft">{c.profile.name}, {day(s.at)}</p></div><div className={`score ${s.pass ? "pass" : ""}`}><strong>{s.score}%</strong>90% to pass</div></div>
    {s.failures.map((f, i) => <p key={i} className="failure"><b>Critical mistake at {mmss(f.t)}</b>{f.why}</p>)}
    <dl className="facts"><div><dt>Time</dt><dd>{mmss(s.time)}</dd></div>{s.ccf !== null && <div><dt>Compression fraction</dt><dd>{s.ccf}%</dd></div>}{s.longest !== null && <div><dt>Longest pause</dt><dd>{s.longest} s</dd></div>}</dl>
    <div className="cols"><section><h2>Checklist</h2><Ticks items={s.items} /></section><section><h2>Code sheet</h2><ol className="timeline">{s.log.map((e, i) => <li key={i} className={e.bad ? "bad" : ""}><time>{mmss(e.t)}</time>{e.text}</li>)}</ol></section></div>
    <div className="row">{on === "guided" || on === "check" ? <button className="btn main" onClick={() => go("module", { id: ctx.module })}>Back to the module</button> : on === "practice" ? <button className="btn main" onClick={() => go("practice")}>Back to practice</button> : on === "instructor" ? <button className="btn main" onClick={() => go("instructor")}>Back to instructor</button> : on === "mega" ? <button className="btn main" onClick={() => go(s.pass ? "result" : "fix")}>{s.pass ? "See your result" : "What to do next"}</button> : <Back to="records">Back to progress</Back>}
      {on && !s.pass && ["check", "practice", "guided"].includes(on) && <button className="btn" onClick={() => openCase(s.id, ctx)}>Try again</button>}<button className="btn quiet" onClick={() => setReplay(true)}>Group debrief</button><button className="btn quiet" onClick={() => window.print()}>Print</button></div>
    <p className="soft gap">{NOTICE}</p></div>;
}

function CopyCode() {
  const c = useLearner();
  const [said, setSaid] = useState("");
  const code = resultsCode(c);
  return <section className="gap code-box"><h2>Results code</h2><textarea readOnly rows={3} value={code} aria-label="Results code" onFocus={(e) => e.target.select()} /><div className="row"><button className="btn" onClick={() => navigator.clipboard.writeText(code).then(() => setSaid("Copied."), () => setSaid("Select the text above and copy it."))}>Copy the code</button><span role="status">{said}</span></div></section>;
}
function Records() {
  const c = useLearner();
  const lv = level(c);
  return <div className="sheet wide"><h1>Progress</h1><p>{c.profile.name}, staff ID {c.profile.staffId}. {c.profile.profession}{c.profile.employer && `, ${c.profile.employer}`}. Registered {day(c.profile.date)}.</p>{lv && <p className="lead">ROMCA level {lv}: {LEVELS[lv]}</p>}
    <div className="scroll-x"><table><thead><tr><th>Stage</th><th>Status</th><th>Date</th></tr></thead><tbody>{STAGES.map(([id, n], i) => <tr key={id}><td>{i + 1}. {n}</td><td>{stageState(c, id)}</td><td>{day(c.stageAt[id]) || "-"}</td></tr>)}</tbody></table></div>
    <div className="scroll-x"><table><thead><tr><th>Assessment</th><th>Attempts</th><th>Result</th><th>To repeat</th></tr></thead><tbody>{Object.entries(PARTS).map(([id, n]) => <tr key={id}><td>{n}</td><td>{c.parts[id].attempts.map((a, i) => <small key={i}>{day(a.at)}: {a.pending ? "running" : a.note || `${a.score}%${a.code ? ` (${a.code.toUpperCase()})` : ""}, ${a.pass ? "passed" : "not passed"}`}</small>)}{!c.parts[id].attempts.length && "-"}</td><td>{STATUS[partStatus(c, id)]}</td><td>{c.parts[id].fix.map((m) => m.toUpperCase()).join(", ") || "-"}</td></tr>)}</tbody></table></div>
    <h2 className="gap">Code sheets</h2>{!c.sheets.length && <p className="empty">Every case you finish is saved here.</p>}
    <div className="answers">{c.sheets.map((s, i) => <button key={s.key} className="act" onClick={() => go("sheet", { sheet: i })}><span><b>{s.code}: {s.title}</b><small>{KIND[s.kind]}, {day(s.at)}</small></span><span>{s.score}%, {s.pass ? "passed" : "not passed"}</span></button>)}</div>
    <CopyCode /><div className="row"><Back /></div><p className="soft gap">{NOTICE}</p></div>;
}
function Result() {
  const c = useLearner();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lv = level(c);
  const run = async () => { setBusy(true); setError(""); try { if (!c.certificate) await certify(); const d = await call("GET", "results"); const cert = d.certificates.find((x) => x.kind === "acls"); if (!cert) throw new Error("Your certificate could not be found. Try again."); showCertificate(cert, "acls"); } catch (e) { setError(e.message); setBusy(false); } };
  return <div className="sheet"><h1>You have passed every stage</h1><p className="lead">ROMCA level {lv}: {LEVELS[lv]}</p><ul className="plain">{Object.entries(PARTS).map(([id, n]) => <li key={id}>{n}: {Math.max(...c.parts[id].attempts.filter((a) => a.pass).map((a) => a.score || 0))}%</li>)}</ul>
    {c.certificate && <p>Certificate {c.certificate.no}, valid until {day(c.certificate.until)}.</p>}{error && <p className="failure" role="alert">{error}</p>}<div className="row"><button className="btn main" disabled={busy} onClick={run}>{c.certificate ? "Open my certificate" : "Get my certificate"}</button><Back /></div><p className="soft gap">{NOTICE}</p></div>;
}
function Help() {
  const c = useLearner();
  return <div className="sheet wide"><h1>Help</h1><h2 className="gap">Controls</h2><ul className="plain"><li>Every action has a button at the bottom of the screen: Lead, Team, Patient, Defib and Medicines.</li><li>Keyboard: L, T, P, F and M open those panels. Escape closes them.</li><li>Move with W, A, S, D or the arrow keys. Press E to use what you are looking at. On a phone, tap it.</li><li>To shock: choose the energy, charge, call everyone clear, then shock.</li><li>Nurse Grace repeats each medicine. Listen before you say go ahead.</li></ul>
    <h2 className="gap">Reference cards</h2>{c?.test ? <p>These are closed while your written test is running.</p> : <Cards />}<h2 className="gap">Words</h2><dl className="words">{GLOSSARY.map(([w, m]) => <div key={w}><dt>{w}</dt><dd>{m}</dd></div>)}</dl><div className="row"><Back /></div></div>;
}

function Instructor() {
  const c = useLearner();
  const instructor = useAcls((g) => g.instructor);
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(false);
  const run = async (fn) => { setBusy(true); setError(""); try { await fn(); } catch (e) { setError(e.message); } setBusy(false); };
  if (!instructor) return <form className="sheet account" onSubmit={(e) => { e.preventDefault(); run(() => instructorIn(f.email, f.password)); }}>
    <h1>Instructor</h1><p>Sign in with your own instructor account to open stages, allow another attempt, run a live case or sign off {c.profile.name}. It lasts two hours on this device.</p>
    <label>Instructor email<input type="email" required maxLength={200} autoComplete="off" autoFocus value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label><label>Password<input type="password" required maxLength={200} autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
    {error && <p className="failure" role="alert">{error}</p>}<div className="row"><button className="btn main" disabled={busy}>Carry on</button><Back>Back</Back></div></form>;
  return <div className="sheet wide"><div className="split"><h1>Instructor</h1><button className="btn small" disabled={busy} onClick={() => run(async () => { await instructorOut(); go("map"); })}>Leave instructor mode</button></div>{error && <p className="failure" role="alert">{error}</p>}
    <p>{instructor} is the instructor for {c.profile.name}, staff ID {c.profile.staffId}.</p>
    {c && <><h2 className="gap">Course</h2><div className="answers"><button className="act" aria-pressed={c.unlocked} onClick={() => update((x) => { x.unlocked = !x.unlocked; })}><span><b>{c.unlocked ? "All stages are open" : "Open all stages"}</b><small>The certificate still needs every part to be passed.</small></span><span>{c.unlocked ? "Lock them again" : "Open"}</span></button>
      {Object.keys(PARTS).filter((id) => ["instructor", "fix"].includes(partStatus(c, id))).map((id) => <button key={id} className="act" onClick={() => update((x) => { const p = x.parts[id]; if (partStatus(x, id) === "instructor") p.extra += 1; p.fix = []; })}><span><b>Allow another attempt</b><small>{PARTS[id]}</small></span><span>Allow</span></button>)}
      <button className="act" onClick={() => go("map")}><b>Open the course map for {c.profile.name}</b></button></div>
      <h2 className="gap">Run a case with the live control panel</h2><div className="chips big">{CASES.map((x) => <button key={x.id} onClick={() => openCase(x.id, { kind: "instructor" })}>{x.code}: {x.title}</button>)}</div>
      {["ready", "retake"].includes(partStatus(c, "mega")) && <><h2 className="gap">Start an assessed megacode</h2><p>This counts as an attempt for {c.profile.name}.</p><div className="chips big">{MEGACODES.map((id) => <button key={id} onClick={() => openCase(id, { kind: "mega" })}>{CASE[id].code}</button>)}</div></>}
      <h2 className="gap">Hands-on sign-off</h2>{c.handsOn ? <p>Hands-on CPR and airway skills confirmed by {c.handsOn.name}, {day(c.handsOn.at)}. <button className="btn small" onClick={() => update((x) => { x.handsOn = null; })}>Remove</button></p> : <form onSubmit={(e) => { e.preventDefault(); if (tick) update((x) => { x.handsOn = { name: instructor, at: new Date().toISOString() }; }); }}><p>Use this after checking the learner on a manikin.</p><label className="check"><input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} />Hands-on CPR and airway skills confirmed</label><div className="row"><button className="btn" disabled={!tick}>Sign off as {instructor}</button></div></form>}</>}
  </div>;
}
function Station({ id }) {
  const back = () => go("skills");
  useEffect(() => { const warn = (e) => e.preventDefault(); window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, []);
  return id === "bls" ? <BlsStation back={back} /> : <AirwayStation back={back} />;
}

const NEEDS = { modules: "learn", module: "learn", drill: "learn", practice: "practice", skills: "skills", station: "skills", writtenIntro: "written", test: "written", megaIntro: "mega", result: "result" };
const OPEN = new Set(["ready", "retake"]);
export default function Acls() {
  const id = useAccount((g) => g.user?.id);
  const ready = useAcls((g) => g.owner === id && Boolean(g.record));
  const [error, setError] = useState("");
  const load = () => { setError(""); loadCourse().catch((e) => setError(e.message)); };
  useEffect(() => { if (!ready) load(); }, []);
  if (ready) return <Course />;
  return <main className="sheet-wrap acls">{error ? <div className="sheet"><h1>Your course did not load</h1><p className="failure" role="alert">{error}</p><div className="row"><button className="btn main" onClick={load}>Try again</button><button className="btn quiet" onClick={leave}>Back to ROMCA Field ER</button></div></div> : <p className="nogl">Loading your course...</p>}</main>;
}
function Course() {
  const page = useAcls((g) => g.page);
  const args = useAcls((g) => g.args);
  const c = useLearner();
  // Unfinished station attempts are closed when the learner goes anywhere else.
  useEffect(() => { if (c && !["station", "code", "test", "writtenIntro"].includes(page) && Object.values(c.parts).some((p) => p.attempts.at(-1)?.pending)) update((x) => closePending(x)); });
  if (page === "code") return <Code />;
  let view;
  if (page === "instructor") view = <Instructor />;
  else if (page === "home") view = <Home />;
  else if (NEEDS[page] && !stageOpen(c, NEEDS[page]) || (page === "module" && !moduleOpen(c, args.id))) view = <Map_ />;
  else if (page === "writtenIntro" || page === "test") view = <Written c={c} />;
  else if (page === "megaIntro") view = OPEN.has(partStatus(c, "mega")) ? <MegaIntro /> : <Blocked id="mega" />;
  else view = { map: <Map_ />, pre: <Pre />, modules: <Modules />, module: <Module key={args.id} {...args} />, drill: <Drill {...args} />, practice: <Practice />, skills: <Skills />, station: <Station {...args} />, fix: <Fix />, brief: <Brief {...args} />, sheet: <Sheet key={args.sheet} {...args} />, records: <Records />, result: <Result />, help: <Help /> }[page] || <Map_ />;
  return <main className="sheet-wrap acls">{view}</main>;
}
/** Keeps the finished paper on screen after the attempt has been marked. */
function Written({ c }) {
  const [show] = useState(() => Boolean(c.test) || OPEN.has(partStatus(c, "written")));
  return show ? <Test kind="written" /> : <Blocked id="written" />;
}
