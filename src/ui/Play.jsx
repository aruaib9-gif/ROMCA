import { useEffect, useRef, useState } from "react";
import { attempt, begin, closePanel, goMenu, openPanel, togglePause, useGame } from "../store.js";
import { clockSpeed, cprQuality, end, nextItem, patient } from "../engine/sim.js";
import { clock } from "../engine/score.js";
import { READING_SECS } from "../scenarios/index.js";
import { drawTrace, ecgAt, readings } from "../monitor.js";
import { beep, unlockSound } from "../sound.js";
import { DrugPanel, PatientPanel, TaskPanel, TeamPanel } from "./Panels.jsx";
import { goTo, keys, look, touch, use } from "../controls.js";

export function Briefing() {
  const sim = useGame((g) => g.sim);
  const circuit = useGame((g) => g.circuit);
  const [left, setLeft] = useState(READING_SECS);
  useEffect(() => {
    if (!circuit) return undefined;
    const until = Date.now() + READING_SECS * 1000;
    const id = setInterval(() => { const n = Math.ceil((until - Date.now()) / 1000); setLeft(n); if (n <= 0) { clearInterval(id); begin(); } }, 250);
    return () => clearInterval(id);
  }, [circuit]);
  const s = sim.scenario;
  return (
    <main className="sheet-wrap over">
      <div className="sheet">
        <p className="kicker">{circuit ? `Station ${circuit.i + 1} of ${circuit.stations.length}` : s.domain}</p>
        <h1>{s.unscored ? s.title : `${s.code}: ${s.title}`}</h1>
        <p className="lead">{s.handover}</p>
        {!s.tasksOnly && <p className="keys">{touch() ? "Drag the room to look around and use the arrows to walk. Tap the patient, a teammate or the drug trolley to use them, or use the buttons at the bottom." : "Move with W A S D or the arrow keys. Click the room to look around. Press E to use what you are facing, P for the patient, T for the team, M for medicines."}</p>}
        <div className="row">
          {!circuit && <button className="btn quiet" onClick={goMenu}>Back</button>}
          <button className="btn main" autoFocus onClick={() => { unlockSound(); begin(); }}>{circuit ? "Start now" : "Begin"}</button>
          {circuit && <span className="count" role="timer">Starts in {Math.max(0, left)} s</span>}
        </div>
      </div>
    </main>
  );
}

function Trace({ p, on }) {
  const ref = useRef();
  useEffect(() => {
    let id;
    let lastBeat = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const c = ref.current;
      if (!c) return;
      const now = performance.now() / 1000;
      const x = c.getContext("2d");
      x.clearRect(0, 0, c.width, c.height);
      if (!on) return;
      drawTrace(x, ecgAt, p, now, 0, 2, c.width, c.height - 4, "#4df08a", 3);
      const beat = p.arrest ? 0 : Math.floor(now * p.v.hr / 60 - 0.3);
      if (beat && beat !== lastBeat) { const g = useGame.getState(); if (!g.muted && !g.paused) beep(p.v.spo2); lastBeat = beat; }
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [p, on]);
  return <canvas ref={ref} width={260} height={52} aria-hidden="true" />;
}

function Vitals({ s }) {
  const p = patient(s);
  const on = Boolean(p.flags.monitor);
  const r = readings(p, on);
  const q = cprQuality(s);
  return (
    <div className="vitals">
      <div className="strip" aria-label="Monitor">
        <Trace p={p} on={on} />
        <span className={p.arrest && on ? "rhythm alarm" : "rhythm"}>{r.rhythm}</span>
        {[["HR", r.hr, "g"], ["BP", r.bp, "w"], ["SpO2", r.spo2, "b"], ["RR", r.rr, "y"], ["EtCO2", r.co2, "w"]].map(([k, v, c]) => <span key={k} className={`vital ${c}`}><small>{k}</small>{v}</span>)}
      </div>
      {q && <div className={q.level < 0.6 ? "cpr weak" : "cpr"}><i style={{ width: `${q.level * 100}%` }} /><span>Compressions: {q.by}, {q.rate}/min, {q.depth} cm{q.level < 0.6 ? ". Tiring" : ""}</span></div>}
    </div>
  );
}

const PANELS = { patient: PatientPanel, team: TeamPanel, drug: DrugPanel, task: TaskPanel };

export function Play() {
  useGame((g) => g.v);
  const { sim: s, panel, paused, mode, muted, near, circuit, notice } = useGame.getState();
  useGame((g) => `${g.panel}${g.paused}${g.muted}${g.near?.label}${g.notice}`);
  const [ending, setEnding] = useState(false);
  const training = mode === "training";
  const stage = useRef();
  const joy = touch();

  useEffect(() => {
    const down = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.code === "Escape") closePanel(); return; }
      const g = useGame.getState();
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Escape") { if (g.panel) closePanel(); else togglePause(); return; }
      if (g.paused) return;
      const only = g.sim.scenario.tasksOnly;
      if (e.code === "KeyP" && !only) return openPanel(g.panel === "patient" ? null : "patient");
      if (e.code === "KeyT" && !only) return openPanel(g.panel === "team" ? null : "team");
      if (e.code === "KeyM" && !only) return openPanel(g.panel === "drug" ? null : "drug");
      if (e.code === "KeyE" && !g.panel) return use(g.near);
      if (!g.panel) { keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); }
      return undefined;
    };
    const up = (e) => keys.delete(e.code);
    const clear = () => keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", clear); clear(); };
  }, []);
  useEffect(() => { if (panel) keys.clear(); }, [panel]);

  // Look: pointer lock where it exists, dragging everywhere else.
  const drag = useRef(null);
  const press = useRef(null); // a touch that has not moved is a tap on something
  const onUp = (e) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 14) goTo.tap = [e.clientX, e.clientY];
    drag.current = press.current = null;
  };
  const onDown = (e) => {
    unlockSound();
    if (document.pointerLockElement) { use(useGame.getState().near); return; }
    drag.current = [e.clientX, e.clientY];
    press.current = e.pointerType === "mouse" ? null : [e.clientX, e.clientY];
    if (e.pointerType === "mouse") { try { stage.current.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still works */ } }
  };
  const onMove = (e) => {
    if (document.pointerLockElement) { look.dx += e.movementX; look.dy += e.movementY; return; }
    if (!drag.current) return;
    look.dx -= (e.clientX - drag.current[0]) * 1.8;
    look.dy -= (e.clientY - drag.current[1]) * 1.8;
    drag.current = [e.clientX, e.clientY];
  };

  if (!s) return null;
  const sc = s.scenario;
  const Panel = panel && PANELS[panel];
  const next = training ? nextItem(s) : null;
  const toast = s.toast && s.t - s.toast.t < 9 * Math.max(1, clockSpeed(s) / 2) && (training || s.toast.kind === "speech") ? s.toast : null;
  const hold = (code) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); keys.add(code); }, onPointerUp: () => keys.delete(code), onPointerCancel: () => keys.delete(code) });
  return (
    <div className={`play${panel ? " has-panel" : ""}`}>
      <div className="stage" ref={stage} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { drag.current = press.current = null; }} onPointerLeave={() => { drag.current = null; }} />
      <header className="hud">
        <div className="hud-title"><span className={`chip ${mode}`}>{training ? "Training" : circuit ? `Station ${circuit.i + 1} of ${circuit.stations.length}` : "Assessment"}</span><strong>{sc.unscored ? sc.title : `${sc.code}: ${sc.title}`}</strong></div>
        {!sc.tasksOnly && <Vitals s={s} />}
        <div className="hud-right">
          <span className={s.busy ? "clock fast" : "clock"} role="timer" aria-label="Scenario time">{clock(s.t)}</span>
          <button className="btn small" aria-pressed={muted} onClick={() => useGame.setState({ muted: !muted })}>{muted ? "Sound off" : "Sound on"}</button>
          {training ? <button className="btn small" onClick={togglePause}>Pause</button> : <button className="btn small" onClick={() => setEnding(true)}>Finish</button>}
        </div>
      </header>

      {!panel && !paused && <>
        <div className="dot" />
        {near && <button className="prompt" onClick={() => use(near)}>{!joy && <kbd>E</kbd>} {near.label}</button>}
        {training && !sc.unscored && next && <aside className="hint"><small>Next step</small>{next.text}</aside>}
        {training && sc.unscored && <aside className="hint"><small>Try these</small><ul>{sc.checklist.map((c) => <li key={c.id} className={s.met[c.id] !== undefined ? "done" : ""}>{c.text}</li>)}</ul></aside>}
        {joy && <div className="pad" aria-label="Move" onContextMenu={(e) => e.preventDefault()}><button {...hold("KeyW")} aria-label="Forward">▲</button><button {...hold("KeyA")} aria-label="Left">◀</button><button {...hold("KeyS")} aria-label="Back">▼</button><button {...hold("KeyD")} aria-label="Right">▶</button></div>}
      </>}
      {Panel && !paused && <Panel s={s} training={training} notice={notice} next={next} />}
      {toast && <div className={`toast ${toast.kind}`} role="status"><small>{toast.who}</small>{toast.text}</div>}

      {!paused && <nav className="dock" aria-label="Actions">
        {!sc.tasksOnly && <>
          {!panel && <button className="btn" onClick={() => { goTo.patient = true; }}>Walk to patient</button>}
          <button className="btn" aria-pressed={panel === "patient"} onClick={() => (panel === "patient" ? closePanel() : openPanel("patient"))}>Patient <kbd>P</kbd></button>
          <button className="btn" aria-pressed={panel === "team"} onClick={() => (panel === "team" ? closePanel() : openPanel("team"))}>Team <kbd>T</kbd></button>
          <button className="btn" aria-pressed={panel === "drug"} onClick={() => (panel === "drug" ? closePanel() : openPanel("drug"))}>Medicines <kbd>M</kbd></button>
        </>}
        {(sc.tasks || []).map((t) => <button key={t.id} className="btn accent" aria-pressed={panel === "task" && useGame.getState().taskId === t.id} onClick={() => openPanel("task", { taskId: t.id })}>{t.label}</button>)}
      </nav>}

      {(paused || ending) && <div className="sheet-wrap over"><div className="sheet" role="dialog" aria-modal="true">
        <h1>{paused ? "Paused" : "Finish this scenario?"}</h1>
        <p>{paused ? "The clock has stopped." : "Your care will be marked as it stands now."}</p>
        <div className="row">
          <button className="btn main" autoFocus onClick={() => { setEnding(false); if (paused) togglePause(); }}>{paused ? "Carry on" : "Keep going"}</button>
          <button className="btn quiet" onClick={() => { setEnding(false); useGame.setState({ paused: false }); if (sc.unscored) goMenu(); else attempt((x) => { end(x, "handed over"); return null; }); }}>{sc.unscored ? "Leave" : "Finish and see results"}</button>
          {paused && !sc.unscored && <button className="btn quiet" onClick={goMenu}>Leave without a result</button>}
        </div>
      </div></div>}
    </div>
  );
}
