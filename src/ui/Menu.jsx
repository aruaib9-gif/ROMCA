import { useState } from "react";
import { SCENARIOS, SCENARIO, circuitStations } from "../scenarios/index.js";
import { openBriefing, startCircuit, useGame, goMenu } from "../store.js";
import { clearRecords, download, loadRecords, toCsv } from "../records.js";
import { clock } from "../engine/score.js";
import { unlockSound } from "../sound.js";

const MODES = [
  ["training", "Training", "Hints, a checklist, pause, and feedback after each action."],
  ["assessment", "Assessment", "No hints and no pause. Marked at the end."],
  ["circuit", "Practical circuit", "Eight stations in a fixed order, with one minute to read each."],
];

export function Menu() {
  const mode = useGame((g) => g.mode);
  const picked = useGame((g) => g.scenarioId);
  const set = useGame.setState;
  const circuit = mode === "circuit";
  const list = SCENARIOS.filter((s) => mode === "training" || !s.unscored);
  const current = list.some((s) => s.id === picked) ? picked : list[0].id;
  const go = () => { unlockSound(); if (circuit) set({ screen: "circuitSetup" }); else openBriefing(current, mode); };
  const stations = circuitStations(false);
  return (
    <main className="menu">
      <header className="menu-head">
        <div><h1>Field ER</h1><p>Practise emergency care for remote sites, camps and rigs.</p></div>
        <button className="btn quiet" onClick={() => set({ screen: "records" })}>Past results</button>
      </header>
      <div className="modes" role="radiogroup" aria-label="Mode">
        {MODES.map(([id, name, text]) => (
          <button key={id} role="radio" aria-checked={mode === id} className="mode" onClick={() => set({ mode: id })}><strong>{name}</strong><span>{text}</span></button>
        ))}
      </div>
      <section className="cases">
        <h2>{circuit ? "Stations, in order" : "Choose a scenario"}</h2>
        <div className="case-grid" role={circuit ? undefined : "radiogroup"} aria-label="Scenario">
          {circuit
            ? stations.map((id, i) => <div key={id} className="case fixed"><b>{i + 1}</b><span><strong>{SCENARIO[id].title}</strong><small>{SCENARIO[id].domain}</small></span></div>)
            : list.map((s) => <button key={s.id} role="radio" aria-checked={current === s.id} className="case" onClick={() => set({ scenarioId: s.id })} onDoubleClick={go}><b>{s.unscored ? "Try" : s.code}</b><span><strong>{s.title}</strong><small>{s.blurb}</small></span></button>)}
        </div>
      </section>
      <footer className="menu-foot">
        <button className="btn main" onClick={go}>{circuit ? "Enter candidate details" : "Start"}</button>
        <p>For training only. Follow your own site protocols and medical director when treating real patients.</p>
      </footer>
    </main>
  );
}

export function CircuitSetup() {
  const [name, setName] = useState("");
  const [staffId, setStaffId] = useState("");
  const [diving, setDiving] = useState(false);
  const ready = name.trim() && staffId.trim();
  return (
    <main className="sheet-wrap">
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); if (ready) startCircuit({ name: name.trim(), staffId: staffId.trim(), diving }); }}>
        <h1>Candidate details</h1>
        <p>You get one minute to read before each station. There is no pause, no hints and no second attempt. Leaving the page ends the circuit.</p>
        <label>Full name<input value={name} maxLength={80} autoComplete="off" autoFocus onChange={(e) => setName(e.target.value)} /></label>
        <label>Staff ID<input value={staffId} maxLength={40} autoComplete="off" onChange={(e) => setStaffId(e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={diving} onChange={(e) => setDiving(e.target.checked)} />Add the diving station</label>
        <div className="row"><button type="button" className="btn quiet" onClick={goMenu}>Back</button><button className="btn main" disabled={!ready}>Start the circuit</button></div>
      </form>
    </main>
  );
}

export function Records() {
  const [list, setList] = useState(loadRecords);
  const stamp = new Date().toISOString().slice(0, 10);
  return (
    <main className="sheet-wrap">
      <div className="sheet wide">
        <h1>Past results</h1>
        <p>These are kept in this browser only. Export them to keep a copy or share them.</p>
        {list.length === 0 ? <p className="empty">No results yet. Finish a scenario and it will appear here.</p> : (
          <div className="scroll-x"><table>
            <thead><tr><th>Date</th><th>What</th><th>Candidate</th><th>Score</th><th>Result</th></tr></thead>
            <tbody>{list.map((r) => <tr key={r.id}>
              <td>{new Date(r.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
              <td>{r.kind === "circuit" ? `Circuit, ${r.stations} stations` : `${r.code} ${r.title}`}<small>{r.kind === "circuit" ? "" : `${r.mode === "training" ? "Training" : "Assessment"}, ${clock(r.time)}`}</small></td>
              <td>{r.candidate ? `${r.candidate} (${r.staffId})` : "-"}</td><td className="num">{r.percent}%</td>
              <td>{r.kind === "circuit" ? (r.pass ? "Passed" : `${r.passed} of ${r.stations} passed`) : r.mode === "training" ? "Practice" : r.level}</td>
            </tr>)}</tbody>
          </table></div>)}
        <div className="row">
          <button className="btn main" onClick={goMenu}>Back to menu</button>
          <button className="btn quiet" disabled={!list.length} onClick={() => download(`field-er-results-${stamp}.csv`, "text/csv", toCsv(list))}>Export CSV</button>
          <button className="btn quiet" disabled={!list.length} onClick={() => download(`field-er-results-${stamp}.json`, "application/json", JSON.stringify(list, null, 2))}>Export JSON</button>
          <button className="btn quiet danger" disabled={!list.length} onClick={() => { if (window.confirm(`Delete all ${list.length} results from this browser? This cannot be undone.`)) { clearRecords(); setList([]); } }}>Delete all</button>
        </div>
      </div>
    </main>
  );
}
