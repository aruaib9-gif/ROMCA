import { useEffect, useState } from "react";
import { deliver } from "../account.js";
import { workOf } from "../engine/work.js";
import { showCertificate } from "./Account.jsx";
import { goMenu, nextStation, openBriefing, saveDebrief, useGame } from "../store.js";
import { circuitResult, clock } from "../engine/score.js";
import { SCENARIOS, SCENARIO } from "../scenarios/index.js";

const WORD = { done: "Done", late: "Late", missed: "Missed" };
export function Marks({ r }) {
  return (
    <ul className="marks">{r.items.map((i) => <li key={i.id} className={i.status}><b>{WORD[i.status]}</b><time>{i.at === null ? "" : clock(i.at)}</time><span>{i.text}{i.critical && <em>Critical</em>}{i.status === "late" && <small>Limit {clock(i.limit)}</small>}</span><i>{i.status === "done" ? i.pts : i.status === "late" ? i.pts / 2 : 0}/{i.pts}</i></li>)}</ul>
  );
}

export function Results() {
  const r = useGame((g) => g.sim.summary);
  const at = SCENARIOS.findIndex((s) => s.id === r.scenario);
  const next = SCENARIOS[at + 1];
  const training = r.mode === "training";
  return (
    <main className="sheet-wrap over"><div className="sheet wide">
      <div className="result-head">
        <div><p className="kicker">{training ? "Training" : "Assessment"}, {clock(r.time)}, {r.reason}</p><h1>{r.code}: {r.title}</h1></div>
        <div className={`score ${training ? "" : r.pass ? "pass" : "fail"}`}><strong>{r.percent}%</strong><span>{training ? "Practice run" : r.level}</span></div>
      </div>
      {r.failures.map((f, i) => <p key={i} className="failure"><b>Critical safety failure at {clock(f.t)}: {f.text}</b>{f.why}</p>)}
      <div className="cols">
        <section><h2>Checklist</h2><p className="soft">Critical actions met: {r.criticalMet} of {r.criticalTotal}</p><Marks r={r} /></section>
        <section><h2>Timeline</h2><ol className="timeline">{r.log.map((l, i) => <li key={i} className={l.bad ? "bad" : ""}><time>{clock(l.t)}</time>{l.text}</li>)}</ol></section>
      </div>
      <div className="row"><button className="btn main" onClick={() => useGame.setState({ screen: "debrief" })}>Continue to debrief</button><button className="btn quiet" onClick={() => openBriefing(r.scenario, r.mode)}>Try again</button>{next && <button className="btn quiet" onClick={() => openBriefing(next.id, r.mode)}>Next scenario</button>}<button className="btn quiet" onClick={goMenu}>Menu</button></div>
    </div></main>
  );
}

const ASK = [["well", "What went well?"], ["change", "What would you do differently?"], ["learned", "What will you take into practice?"]];
export function Debrief() {
  const sc = useGame((g) => g.sim.scenario);
  const [text, setText] = useState({ well: "", change: "", learned: "" });
  const [shown, setShown] = useState(false);
  const save = () => saveDebrief(text);
  return (
    <main className="sheet-wrap over"><div className="sheet wide">
      <h1>Debrief: {sc.title}</h1>
      <div className="cols">
        <section>{ASK.map(([id, q]) => <label key={id}>{q}<textarea rows={3} maxLength={2000} value={text[id]} onChange={(e) => setText({ ...text, [id]: e.target.value })} onBlur={save} /></label>)}</section>
        <section><h2>Model answer</h2>{shown ? sc.model.map((m) => <p key={m}>{m}</p>) : <><p>Write your own answers first, then compare.</p><button className="btn" onClick={() => { save(); setShown(true); }}>Show the model answer</button></>}</section>
      </div>
      <div className="row"><button className="btn main" onClick={() => { save(); goMenu(); }}>Save and return to menu</button><button className="btn quiet" onClick={() => { save(); useGame.setState({ screen: "results" }); }}>Back to results</button></div>
    </div></main>
  );
}

export function StationDone() {
  const c = useGame((g) => g.circuit);
  const last = c.i + 1 >= c.stations.length;
  return (
    <main className="sheet-wrap over"><div className="sheet">
      <p className="kicker">Station {c.i + 1} of {c.stations.length}</p><h1>Station complete</h1>
      <p>{last ? "That was the last station. Your full result is ready." : "Take a breath. Reading time for the next station starts when you continue."}</p>
      <div className="row"><button className="btn main" autoFocus onClick={nextStation}>{last ? "See the full result" : "Next station"}</button></div>
    </div></main>
  );
}

export function CircuitResult() {
  const c = useGame((g) => g.circuit);
  const [error, setError] = useState("");
  const send = () => { setError(""); deliver("circuit/finish", { id: c.id, stations: c.results.map(workOf) }).then((sent) => useGame.setState((g) => (g.circuit?.id === c.id ? { circuit: { ...g.circuit, sent } } : {})), (e) => setError(e.message)); };
  useEffect(() => { if (!c.sent) send(); }, []);
  const total = circuitResult(c.results);
  return (
    <main className="sheet-wrap"><div className="sheet wide">
      <div className="result-head"><div><p className="kicker">Practical circuit, {new Date().toLocaleDateString("en-GB", { dateStyle: "long" })}</p><h1>{c.name}</h1><p>Staff ID {c.staffId}</p></div><div className={`score ${total.pass ? "pass" : "fail"}`}><strong>{total.percent}%</strong><span>{total.pass ? "Passed" : `${total.passed} of ${total.stations} stations passed`}</span></div></div>
      <div role="status">{c.sent ? <p>{c.sent.demo ? (c.sent.certificate ? "Saved in this browser. Your sample certificate is ready." : "Saved in this browser. Pass every station to earn a certificate.") : c.sent.certificate ? "Saved to your account. Your certificate is ready." : "Saved to your account. Pass every station to earn your certificate."}</p> : error ? <p className="failure"><b>This result is not in your account yet.</b>{error} <button className="btn small" onClick={send}>Try again</button></p> : <p>Saving to your account...</p>}</div>
      {c.results.map((r) => <details key={r.scenario} className="station"><summary><b>{SCENARIO[r.scenario].title}</b><span>{r.percent}%</span><em className={r.pass ? "pass" : "fail"}>{r.level}</em></summary>{r.failures.map((f, i) => <p key={i} className="failure"><b>Critical safety failure at {clock(f.t)}: {f.text}</b>{f.why}</p>)}<Marks r={r} /></details>)}
      <div className="row">{c.sent?.certificate && <button className="btn main" onClick={() => showCertificate(c.sent.certificate, "circuitResult")}>Open my certificate</button>}<button className={`btn ${c.sent?.certificate ? "" : "main"}`} onClick={goMenu}>Return to menu</button><button className="btn quiet" onClick={() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); window.print(); }}>Print</button></div>
    </div></main>
  );
}
