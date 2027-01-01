import { useEffect, useRef, useState } from "react";
import { useGame } from "../../store.js";
import { goTo, keys, touch, use } from "../../controls.js";
import { useLook } from "../../ui/useLook.js";
import { beep, play as playSound, unlockSound } from "../../sound.js";
import { RHYTHMS, trace } from "../rhythms.js";
import { DRUG, DRUGS, ROUTES, needsFlush } from "../drugs.js";
import { ACTIONS, CAUSES, DISTRACTIONS, ENERGIES, PLANS, TASKS, TEAM, act, answerReadback, assign, backToScript, captured, carryOn, cprQuality, defib, direct, distract, finish, leaderSay, lower, nextHint, order, person, resumeCpr, rhythmCheck } from "../engine.js";
import { stepCode, try_ } from "../store.js";
import { Cards } from "./Cards.jsx";

const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
const open = (panel) => useGame.setState((g) => ({ panel: g.panel === panel ? null : panel, notice: null }));
const shut = () => useGame.setState({ panel: null, notice: null });

function Ecg({ s }) {
  const ref = useRef();
  useEffect(() => {
    let id;
    let beat = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const c = ref.current;
      if (!c) return;
      const p = person(s);
      const now = performance.now() / 1000;
      const x = c.getContext("2d");
      const { width: w, height: h } = c;
      x.clearRect(0, 0, w, h);
      if (!p.flags.pads) return;
      x.strokeStyle = "#4df08a"; x.lineWidth = 2.4; x.beginPath();
      const secs = 4;
      const at = (i) => trace(now - secs + (i / w) * secs, p);
      for (let i = 0; i <= w; i += 1.5) x.lineTo(i, h * (0.61 - at(i) * 0.46));
      x.stroke();
      if (s.defib.sync && !p.arrest) { // a mark over each R wave
        x.fillStyle = "#ffd84d";
        for (let i = 4, skip = 0; i < w - 4; i += 2) { const y = at(i); if (i > skip && y > 0.55 && y >= at(i - 2) && y > at(i + 2)) { x.beginPath(); x.moveTo(i - 5, 2); x.lineTo(i + 5, 2); x.lineTo(i, 11); x.fill(); skip = i + 24; } }
      }
      const g = useGame.getState();
      const n = p.arrest ? 0 : Math.floor((now * p.v.hr) / 60);
      if (n && n !== beat) { if (!g.muted && !g.paused) beep(p.v.spo2); beat = n; }
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [s]);
  return <canvas ref={ref} width={520} height={76} aria-label="ECG trace" role="img" />;
}
function Monitor({ s }) {
  const p = person(s);
  const on = p.flags.pads;
  const n = (x) => Math.round(x);
  const flat = ["vf", "vffine", "asystole"].includes(p.rhythm);
  const list = [["HR", !on || flat ? "--" : n(p.arrest ? p.ecgRate : p.v.hr), "g"], ["BP", on && !p.arrest ? `${n(p.v.sbp)}/${n(p.v.dbp)}` : "--/--", "w"], ["SpO2", on && !p.arrest ? `${n(p.v.spo2)}%` : "--", "b"], ["EtCO2", s.airway ? n(p.v.etco2) : "--", "y"]];
  const q = cprQuality(s);
  return (
    <div className="vitals acls-monitor">
      <div className="strip" aria-label="Monitor"><Ecg s={s} />{!on && <span className="rhythm">Pads not attached</span>}{s.defib.sync && <span className="sync">SYNC</span>}{list.map(([k, v, c]) => <span key={k} className={`vital ${c}`}><small>{k}</small>{v}</span>)}</div>
      <div className="clocks">{s.clocks().map(([k, v, late]) => <span key={k} className={late ? "late" : ""}><small>{k}</small> {v}</span>)}{q && <span className={q.level < 0.8 ? "late" : ""}><small>CPR</small> {q.by} {q.rate}/min, {q.depth} cm</span>}</div>
    </div>
  );
}

const Head = ({ title, sub }) => <div className="panel-head"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div><button className="btn small" onClick={shut}>Close</button></div>;
const Notice = ({ text }) => (text ? <p className="notice" role="alert">{text}</p> : null);
const Group = ({ title, children }) => <fieldset><legend>{title}</legend><div className="chips big">{children}</div></fieldset>;

function LeadPanel({ s, notice }) {
  const [ask, setAsk] = useState(null);
  const say = (id, v) => { try_((x) => leaderSay(x, id, v)); setAsk(null); };
  const lists = { name: ["Which rhythm is this?", RHYTHMS.map((r) => [r.id, r.name])], plan: ["What is the plan?", PLANS.map((x) => [x.v, x.label])], cause: ["What do you think caused it?", CAUSES.map((x) => [x.v, x.label])] };
  return (
    <section className="panel" aria-label="Lead the team">
      <Head title="Lead" sub="What you say aloud to the whole team." /><Notice text={notice} />
      <div className="actions">{ask ? <><button className="back" onClick={() => setAsk(null)}>← Back</button><p className="ask">{lists[ask][0]}</p>{lists[ask][1].map(([v, l]) => <button key={v} className="act" onClick={() => say(ask, v)}>{l}</button>)}</> : <>
        <button className="act" onClick={() => setAsk("name")}>Name the rhythm<span aria-hidden="true">›</span></button>
        <button className="act" onClick={() => setAsk("plan")}>Say the plan<span aria-hidden="true">›</span></button>
        <button className="act" onClick={() => setAsk("cause")}>Name the cause (Hs and Ts)<span aria-hidden="true">›</span></button>
        <button className="act" onClick={() => say("ideas")}>Ask the team for ideas</button>
        <button className="act" onClick={() => say("summary")}>Ask Dr Tunde for a summary</button>
        <button className="act finish" onClick={() => say("stop")}>Stop! Step back from the patient</button></>}</div>
    </section>
  );
}
function TeamPanel({ s, notice }) {
  const [who, setWho] = useState(() => (s.team[useGame.getState().mate] ? useGame.getState().mate : "ada"));
  const p = person(s);
  const status = (m) => (m.task ? `Busy: ${m.task === "drug" ? "giving a medicine" : lower(TASKS.find((t) => t.id === m.task).label)}` : m.doing === "cpr" ? "Compressing" : m.doing === "bvm" ? "On the airway" : m.assigned === null ? "No job yet" : "Ready");
  return (
    <section className="panel" aria-label="Team">
      <Head title="Team" sub="Pick one person, then give one task." /><Notice text={notice} />
      <div className="mates">{TEAM.map(({ id }) => { const m = s.team[id]; return <button key={id} aria-pressed={who === id} onClick={() => setWho(id)}><strong>{m.name}</strong><small>{m.role}</small><em>{status(m)}</em></button>; })}</div>
      <div className="actions">{TASKS.filter((t) => !p.flags[t.id]).map((t) => <button key={t.id} className="act" disabled={Boolean(s.team[who].task)} onClick={() => try_((x) => assign(x, who, t.id))}>{t.label}</button>)}</div>
    </section>
  );
}
function PatientPanel({ s, notice }) {
  const [group, setGroup] = useState("assess");
  const [step, setStep] = useState(null);
  const p = person(s);
  const run = (id, v) => { try_((x) => act(x, id, v)); setStep(null); };
  return (
    <section className="panel" aria-label="Patient">
      <Head title="Patient" sub={`${p.age}, ${p.sex}, ${p.weight} kg`} />
      {s.busy && <div className="busy"><span>{s.busy.label}</span><i style={{ width: `${100 - (100 * s.busy.left) / s.busy.total}%` }} /></div>}<Notice text={notice} />
      <div className="tabs">{[["assess", "Assess"], ["treat", "Treat"], ["call", "Call for help"]].map(([id, l]) => <button key={id} aria-pressed={group === id} onClick={() => { setGroup(id); setStep(null); }}>{l}</button>)}</div>
      <div className="actions">{step ? <><button className="back" onClick={() => setStep(null)}>← {step.label}</button>{step.options.map((o) => <button key={o.v} className="act" disabled={Boolean(s.busy)} onClick={() => run(step.id, o.v)}>{o.label}</button>)}</> : ACTIONS.filter((a) => a.group === group).map((a) => <button key={a.id} className={a.id === "handover" ? "act finish" : "act"} disabled={Boolean(s.busy)} onClick={() => (a.options ? setStep(a) : run(a.id))}>{a.label}{a.options && <span aria-hidden="true">›</span>}</button>)}</div>
    </section>
  );
}
function DefibPanel({ s, notice }) {
  const d = s.defib;
  const go = (id, v) => try_((x) => defib(x, id, v));
  const nudge = (k, by, lo, hi) => go("pacer", { [k]: Math.max(lo, Math.min(hi, d.pacer[k] + by)) });
  return (
    <section className="panel" aria-label="Defibrillator">
      <Head title="Defibrillator" sub="Energy, charge, clear, shock." /><Notice text={notice} />
      <div className="actions">
        <Group title="Energy (J)">{ENERGIES.map((j) => <button key={j} aria-pressed={d.energy === j} onClick={() => go("energy", j)}>{j}</button>)}</Group>
        <div className="defib-row">
          <button className="btn" aria-pressed={d.sync} onClick={() => go("sync")}>SYNC {d.sync ? "on" : "off"}</button>
          <button className="btn" disabled={d.charging > 0} onClick={() => go("charge")}>{d.charging > 0 ? "Charging..." : d.charged ? `Ready: ${d.charged} J` : "1. Charge"}</button>
          <button className="btn" aria-pressed={s.clear} onClick={() => go("clear")}>2. Everyone clear</button>
          <button className="btn shock" disabled={!d.charged} onClick={() => go("shock")}>3. SHOCK</button>
          <button className="btn quiet" disabled={!d.charged} onClick={() => go("disarm")}>Cancel the charge</button>
        </div>
        <fieldset><legend>Pacer</legend>
          <div className="pacer"><button className="btn" aria-pressed={d.pacer.on} onClick={() => go("pacer", { on: !d.pacer.on })}>Pacer {d.pacer.on ? "on" : "off"}</button>
            {[["rate", "Rate", "/min", 10, 40, 120], ["ma", "Current", "mA", 5, 0, 160]].map(([k, l, u, by, lo, hi]) => <span key={k}><button className="btn small" aria-label={`Lower ${l.toLowerCase()}`} onClick={() => nudge(k, -by, lo, hi)}>−</button><b>{d.pacer[k]} {u}</b><button className="btn small" aria-label={`Raise ${l.toLowerCase()}`} onClick={() => nudge(k, by, lo, hi)}>+</button></span>)}</div>
          {d.pacer.on && s.mode === "learn" && <p className="soft">{captured(s) ? "Every spike has a wide beat. Now feel the femoral pulse." : "Spikes with no beat after them. Raise the current."}</p>}
        </fieldset>
      </div>
    </section>
  );
}
const EMPTY = { drug: null, vial: null, dose: "", volume: "", route: null, speed: null, flush: false };
function DrugPanel({ s, notice }) {
  const [d, setD] = useState(EMPTY);
  const put = (x) => setD((y) => ({ ...y, ...x }));
  const drug = d.drug && DRUG[d.drug];
  const vial = drug?.vials?.[d.vial];
  const real = vial && d.volume ? +(Number(d.volume) * vial.conc).toFixed(3) : null;
  const send = (e) => { e.preventDefault(); if (try_((x) => order(x, d))) setD(EMPTY); };
  return (
    <form className="panel" aria-label="Medicines" onSubmit={send}>
      <Head title="Medicines" sub="Order it. Nurse Grace repeats it before she gives it." /><Notice text={notice} />
      <div className="actions drugs">
        <Group title="1. Medicine">{DRUGS.map((x) => <button type="button" key={x.id} aria-pressed={d.drug === x.id} onClick={() => setD({ ...EMPTY, drug: x.id, vial: x.vials?.length === 1 ? 0 : null, route: x.routes.length === 1 ? x.routes[0] : null })}>{x.name}</button>)}</Group>
        {drug && <>
          {!drug.infusion && <fieldset><legend>2. Strength on the label</legend><div className="vials">{drug.vials.map((v, i) => <button type="button" key={v.label} aria-pressed={d.vial === i} onClick={() => put({ vial: i })}><strong>{drug.name}</strong>{v.label}</button>)}</div></fieldset>}
          <div className="pair"><label>Dose ({drug.unit})<input type="number" min="0" step="any" inputMode="decimal" value={d.dose} onChange={(e) => put({ dose: e.target.value })} /></label>{!drug.infusion && <label>{drug.per ? `Number of ${drug.per}s` : "Volume (mL)"}<input type="number" min="0" step="any" inputMode="decimal" value={d.volume} onChange={(e) => put({ volume: e.target.value })} /></label>}</div>
          {real !== null && <p className={`calc-dose ${d.dose && Math.abs(real - d.dose) > d.dose * 0.03 ? "off" : ""}`}>That volume holds <b>{real} {drug.unit}</b></p>}
          <Group title="Route">{drug.routes.map((r) => <button type="button" key={r} aria-pressed={d.route === r} onClick={() => put({ route: r })}>{ROUTES[r]}</button>)}</Group>
          {drug.speeds && <Group title="How fast">{[["push", "Fast push"], ["slow", "Over 10 minutes"]].map(([v, l]) => <button type="button" key={v} aria-pressed={d.speed === v} onClick={() => put({ speed: v })}>{l}</button>)}</Group>}
          {needsFlush(drug) && <label className="check"><input type="checkbox" checked={d.flush} onChange={(e) => put({ flush: e.target.checked })} />Follow with a 20 mL flush</label>}
          <button className="btn main">Order {drug.name.toLowerCase()}</button>
        </>}
      </div>
    </form>
  );
}
function InstructorPanel({ s, notice }) {
  const p = person(s);
  const [v, setV] = useState({ hr: "", sbp: "", spo2: "", etco2: "" });
  const change = (patch) => try_((x) => { direct(x, patch); return null; });
  return (
    <section className="panel" aria-label="Instructor">
      <Head title="Instructor" sub={s.manual ? "You are controlling the patient. The script has stopped." : "The script is running. Any change here stops it."} /><Notice text={notice} />
      <div className="actions">
        <Group title="Rhythm">{RHYTHMS.map((r) => <button key={r.id} aria-pressed={p.rhythm === r.id} onClick={() => change({ rhythm: r.id })}>{r.name}</button>)}</Group>
        <Group title="Pulse"><button aria-pressed={!p.arrest} onClick={() => change({ pulse: true })}>Pulse present</button><button aria-pressed={Boolean(p.arrest)} onClick={() => change({ pulse: false })}>No pulse</button></Group>
        <form onSubmit={(e) => { e.preventDefault(); const n = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== "").map(([k, x]) => [k, Number(x)])); if (n.sbp) n.dbp = Math.round(n.sbp * 0.62); change({ v: n }); }}><div className="pair">{[["hr", "Heart rate"], ["sbp", "Systolic BP"], ["spo2", "SpO2 (%)"], ["etco2", "EtCO2 (mmHg)"]].map(([k, l]) => <label key={k}>{l}<input type="number" min="0" max="300" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)}</div><button className="btn">Set these values</button></form>
        <Group title="Distraction">{DISTRACTIONS.map(([l], i) => <button key={l} onClick={() => try_((x) => { distract(x, i); return null; })}>{l}</button>)}</Group>
        <button className="btn" onClick={() => try_((x) => { backToScript(x); return null; })}>Restart this stage of the script</button>
      </div>
    </section>
  );
}
const PANELS = { lead: LeadPanel, team: TeamPanel, patient: PatientPanel, defib: DefibPanel, drug: DrugPanel, instructor: InstructorPanel };
const KEYS = { KeyL: "lead", KeyT: "team", KeyP: "patient", KeyF: "defib", KeyM: "drug" };

export function Code() {
  useGame((g) => g.v);
  useGame((g) => `${g.panel}${g.paused}${g.muted}${g.near?.label}${g.notice}`);
  const { sim: s, panel, paused, muted, near, notice } = useGame.getState();
  const [hint, setHint] = useState(false);
  const [ending, setEnding] = useState(false);
  const { stage, handlers } = useLook();
  const joy = touch();
  useEffect(() => { const id = setInterval(stepCode, 33); return () => clearInterval(id); }, []);
  useEffect(() => {
    const down = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.code === "Escape") shut(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const g = useGame.getState();
      if (e.code === "Escape") { shut(); return; }
      if (g.paused) return;
      if (KEYS[e.code]) { open(KEYS[e.code]); return; }
      if (e.code === "KeyE" && !g.panel) { use(g.near); return; }
      if (!g.panel) { keys.add(e.code); if (e.code.startsWith("Arrow")) e.preventDefault(); }
    };
    const up = (e) => keys.delete(e.code);
    const clear = () => keys.clear();
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", clear);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", clear); clear(); };
  }, []);
  useEffect(() => { if (panel) keys.clear(); }, [panel]);
  if (!s) return null;
  const p = person(s);
  const assess = s.mode === "assess";
  const Panel = PANELS[panel];
  const tip = s.mode === "learn" || (hint && !assess) ? nextHint(s) : null;
  const toast = s.toast && s.t - s.toast.t < (s.fast ? 40 : 8) ? s.toast : null;
  const r = s.result;
  const quick = (label, fn, cls = "") => <button className={`btn small ${cls}`} onClick={() => { unlockSound(); try_(fn); }}>{label}</button>;
  return (
    <div className={`play code${panel ? " has-panel" : ""}`}>
      <div className="stage" ref={stage} {...handlers} />
      <header className="hud">
        <div className="hud-title"><span className={`chip ${assess ? "assessment" : ""}`}>{{ learn: "Learn", practice: "Practice", assess: "Assess", instructor: "Instructor" }[s.mode]}</span><strong>{s.def.code}: {s.def.title}</strong></div>
        <Monitor s={s} />
        <div className="hud-right"><span className={s.fast ? "clock fast" : "clock"} role="timer" aria-label="Case time">{mmss(s.t)}</span>
          <button className="btn small" aria-pressed={muted} onClick={() => { useGame.setState({ muted: !muted }); if (muted) unlockSound().then(() => playSound("good")); }}>{muted ? "Sound off" : "Sound on"}</button>
          {s.mode === "practice" && <button className="btn small" aria-pressed={hint} onClick={() => setHint(!hint)}>Hint</button>}
          {assess ? <button className="btn small" onClick={() => setEnding(true)}>Finish</button> : <button className="btn small" onClick={() => useGame.setState({ paused: true })}>Pause</button>}
        </div>
      </header>
      {!paused && Panel && <Panel s={s} notice={notice} />}
      {!paused && <aside className="outcome code-side">
        {toast && !s.readback && <p className="say"><b>{toast.who}</b> {toast.text}</p>}
        {tip && <section className="tip"><small>Next step</small><p>{tip}</p></section>}
        {r && <section aria-live="polite"><h3>{r.title}</h3><p className={assess ? "" : `verdict-text ${r.verdict}`}>{assess && ["Rhythm", "Plan", "Cause", "Not the right treatment"].includes(r.title) ? "Said and recorded." : r.text}</p></section>}
        {s.comms.length > 0 && <section className="log talk said"><h3>Team talk</h3><ol>{s.comms.slice(-4).map((c, i) => <li key={`${c.t}${i}`} className={c.who === "You" ? "me" : ""}><time>{mmss(c.t)}</time><b>{c.who}</b> {c.text}</li>)}</ol></section>}
      </aside>}
      {!panel && !paused && <><div className="dot" />{near && <button className="prompt" onClick={() => use(near)}>{!joy && <kbd>E</kbd>} {near.label}</button>}</>}
      {toast && !s.readback && !paused && <div className="toast code-toast" role="status"><small>{toast.who}</small>{toast.text}</div>}
      {s.readback && !paused && <div className="readback" role="alertdialog" aria-label="Read-back"><p><small>Nurse Grace repeats</small>{s.comms.at(-1).text}</p><div><button className="btn main" onClick={() => try_((x) => answerReadback(x, true))}>Correct, go ahead</button><button className="btn" onClick={() => try_((x) => answerReadback(x, false))}>No, stop</button></div></div>}
      {!paused && <nav className="dock code-dock" aria-label="Actions">
        <div className="quick">
          {p.arrest ? <>{quick("Rhythm check", (x) => rhythmCheck(x))}{s.cpr ? quick("Change compressor", (x) => resumeCpr(x, true)) : quick("Start compressions", (x) => resumeCpr(x), "go")}</> : null}
          {quick("Check pulse", (x) => act(x, "pulse"))}
          {s.defib.charged > 0 && panel !== "defib" && <>{quick("Everyone clear", (x) => defib(x, "clear"), s.clear ? "" : "go")}{quick(`SHOCK ${s.defib.charged} J`, (x) => defib(x, "shock"), "shock")}</>}
          {s.touching && quick("Stop! Step back", (x) => leaderSay(x, "stop"), "shock")}
          {(s.cpr || !p.arrest) && quick(s.fast ? "Time is moving..." : p.arrest ? "Continue CPR (fast)" : "Wait 30 s (fast)", (x) => carryOn(x))}
          {notice && !panel && <span className="quick-note" role="alert">{notice}</span>}
        </div>
        {!panel && !joy && <button className="btn" onClick={() => { goTo.patient = true; }}>Walk to patient</button>}
        {[["lead", "Lead", "L"], ["team", "Team", "T"], ["patient", "Patient", "P"], ["defib", "Defib", "F"], ["drug", "Medicines", "M"]].map(([id, l, k]) => <button key={id} className="btn" aria-pressed={panel === id} onClick={() => open(id)}>{l} <kbd>{k}</kbd></button>)}
        {s.mode === "instructor" && <button className="btn accent" aria-pressed={panel === "instructor"} onClick={() => open("instructor")}>Instructor</button>}
      </nav>}
      {(paused || ending) && <div className="sheet-wrap over"><div className="sheet" role="dialog" aria-modal="true"><h1>{paused ? "Paused" : "Finish this case?"}</h1><p>{paused ? "The clock has stopped." : "Your care will be marked as it stands now."}</p>
        {paused && <details><summary>Reference cards</summary><Cards /></details>}
        <div className="row"><button className="btn main" autoFocus onClick={() => { setEnding(false); useGame.setState({ paused: false }); }}>{paused ? "Carry on" : "Keep going"}</button><button className="btn quiet" onClick={() => { setEnding(false); useGame.setState({ paused: false }); try_((x) => { finish(x, "ended early"); return null; }); }}>Finish and see the code sheet</button></div></div></div>}
    </div>
  );
}
