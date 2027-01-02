import { useState } from "react";
import { SCENARIOS, SCENARIO, circuitStations } from "../scenarios/index.js";
import { openBriefing, startCircuit, useGame, goMenu } from "../store.js";
import { clearRecords, download, loadRecords, toCsv } from "../records.js";
import { clock } from "../engine/score.js";
import { unlockSound } from "../sound.js";
import { useAccount, withAccount } from "../account.js";
import { Account, MyResults, Who } from "./Account.jsx";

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
  const go = () => { unlockSound(); const start = () => (circuit ? set({ screen: "circuitSetup" }) : openBriefing(current, mode)); if (mode === "training") start(); else withAccount(start); };
  const stations = circuitStations(false);
  return (
    <main className="menu">
      <header className="menu-head">
        <div><h1>ROMCA Field ER</h1><p>Practise emergency care for remote sites, camps and rigs.</p></div>
        <div className="row flat"><button className="btn quiet" onClick={() => set({ screen: "home" })}>Home</button><button className="btn quiet" onClick={() => set({ screen: "records" })}>My results</button><Who /></div>
      </header>
      <section className="acls-banner">
        <div><h2>ROMCA ACLS</h2><p>Advanced cardiac life support: training, practice, tests and megacode assessment.</p></div>
        <button className="btn main" onClick={() => { unlockSound(); set({ screen: "acls", sim: null }); }}>Open the ACLS course</button>
      </section>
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
        <button className="btn main" onClick={go}>{circuit ? "Go to the circuit" : "Start"}</button>
        <p>For training only. Follow your own site protocols and medical director when treating real patients.</p>
      </footer>
    </main>
  );
}

export function CircuitSetup() {
  const user = useAccount((g) => g.user);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [diving, setDiving] = useState(false);
  const start = async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await startCircuit(diving); } catch (x) { setError(x.message); setBusy(false); } };
  if (!user) return <Account />;
  return (
    <main className="sheet-wrap">
      <form className="sheet" onSubmit={start}>
        <h1>Practical circuit</h1>
        <p className="lead">{user.name}, staff ID {user.staffId}</p>
        <p>You get one minute to read before each station. There is no pause, no hints and no second attempt. Leaving the page ends the circuit. Pass every station to earn your certificate.</p>
        <label className="check"><input type="checkbox" checked={diving} onChange={(e) => setDiving(e.target.checked)} />Add the diving station</label>
        <div className="row"><button type="button" className="btn quiet" onClick={goMenu}>Back</button><button className="btn main" disabled={busy}>Start the circuit</button></div>{error && <p className="failure" role="alert">{error}</p>}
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
        <h1>My results</h1>
        <MyResults />
        <h2 className="gap">On this device</h2>
        <p>Practice runs, and everything else finished in this browser. Export them to keep a copy.</p>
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
