import { useEffect, useMemo, useRef, useState } from "react";
import { RHYTHM, RHYTHMS, scoreStrips, shuffle, strips, wave } from "../rhythms.js";
import { AIRWAY_STEPS, BLS_SHOCK, BLS_START, rateOf, scoreAirway, scoreBls } from "../stations.js";
import { finishAttempt, finishCheck, startAttempt } from "../course.js";
import { go, update } from "../store.js";

/** Six seconds of ECG on paper. */
export function Paper({ trace, hr, label }) {
  const ref = useRef();
  useEffect(() => {
    const x = ref.current.getContext("2d");
    const w = 900, h = 170;
    x.fillStyle = "#fff8f6"; x.fillRect(0, 0, w, h);
    for (let i = 0; i <= 30; i++) { x.strokeStyle = i % 5 ? "#f6d9d3" : "#e7aca2"; x.beginPath(); x.moveTo(i * 30, 0); x.lineTo(i * 30, h); x.stroke(); }
    for (let i = 0; i <= 6; i++) { x.strokeStyle = "#f6d9d3"; x.beginPath(); x.moveTo(0, i * 30); x.lineTo(w, i * 30); x.stroke(); }
    x.strokeStyle = "#10232b"; x.lineWidth = 2.2; x.beginPath();
    for (let i = 0; i <= w; i++) x.lineTo(i, h * (0.59 - wave(trace, 20 + (i / w) * 6, hr) * 0.42));
    x.stroke();
  }, [trace, hr]);
  return <canvas className="paper" ref={ref} width={900} height={170} role="img" aria-label={label || "ECG strip, 6 seconds"} />;
}
export function Gallery() {
  return <div className="gallery">{RHYTHMS.map((r) => <figure key={r.id}><Paper trace={r.id} hr={r.hr} label={r.name} /><figcaption>{r.name} <small>{r.look}</small></figcaption></figure>)}</div>;
}

export function RhythmDrill() {
  const [list] = useState(() => strips());
  const [answers, setAnswers] = useState([]);
  const at = answers.length;
  const result = at === list.length ? scoreStrips(list, answers) : null;
  const pick = (id) => {
    const next = [...answers, id];
    setAnswers(next);
    if (next.length === list.length && scoreStrips(list, next).pass) update((c) => finishCheck(c, "m3", "rhythm", ["rhythm"]));
  };
  if (result) return (
    <div className="sheet wide"><div className="result-head"><div><h1>{result.pass ? "Rhythm check passed" : "Not passed yet"}</h1><p>{result.arrestMissed ? `${result.arrestMissed} cardiac arrest rhythm${result.arrestMissed > 1 ? "s were" : " was"} missed. All of them must be right.` : "No cardiac arrest rhythm was missed."}</p></div><div className={`score ${result.pass ? "pass" : ""}`}><strong>{result.right}/30</strong>27 to pass</div></div>
      <div className="gallery">{list.map((x, i) => answers[i] !== x.answer && <figure key={x.key}><Paper trace={x.trace} hr={x.hr} /><figcaption>{RHYTHM[x.answer].name}<small>You said: {RHYTHM[answers[i]].name}</small></figcaption></figure>)}</div>
      <div className="row"><button className="btn main" onClick={() => go("module", { id: "m3" })}>Back to the module</button></div></div>
  );
  const s = list[at];
  return (
    <div className="sheet wide"><div className="split"><h1>Name the rhythm</h1><span className="count">{at + 1} of 30</span></div>
      <Paper trace={s.trace} hr={s.hr} /><p className="lead">{s.pulse ? "The patient has a pulse." : "The patient has no pulse."}</p>
      <div className="answers grid">{RHYTHMS.map((r) => <button key={r.id} className="act" onClick={() => pick(r.id)}>{r.name}</button>)}</div>
      <div className="row"><button className="btn quiet" onClick={() => go("module", { id: "m3" })}>Stop the check</button></div></div>
  );
}

const secs = () => performance.now() / 1000;
/** A big button that also answers to the space bar. */
function Pad({ label, sub, onPush }) {
  const fn = useRef(onPush);
  fn.current = onPush;
  useEffect(() => {
    const down = (e) => { if (e.code === "Space") { e.preventDefault(); if (!e.repeat) fn.current(); } };
    const up = (e) => { if (e.code === "Space") e.preventDefault(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);
  return <button className="push" onPointerDown={(e) => { e.preventDefault(); onPush(); }}><strong>{label}</strong><span>{sub}</span></button>;
}
function Order({ steps, onDone }) {
  const [mixed] = useState(() => shuffle(steps));
  const [order, setOrder] = useState([]);
  const press = (id) => { const next = [...order, id]; setOrder(next); onDone(next, id); };
  return <div className="answers">{mixed.map(([id, l]) => <button key={id} className="act" disabled={order.includes(id)} onClick={() => press(id)}>{l}{order.includes(id) && <b>{order.indexOf(id) + 1}</b>}</button>)}</div>;
}
function Marked({ title, result, onDone, doneText }) {
  return <div className="sheet"><h1>{title}: {result.pass ? "passed" : "not passed yet"}</h1>
    <ul className="ticks">{result.items.map((i) => <li key={i.text} className={i.ok ? "ok" : "no"}><b>{i.ok ? "Met" : "Not met"}</b><span>{i.text}{i.detail && <small>{i.detail}</small>}</span></li>)}</ul>
    <div className="row"><button className="btn main" onClick={onDone}>{doneText}</button></div></div>;
}

/** practice: live feedback, no record. Otherwise it is an assessed attempt. */
function useStation(id, practice) {
  const [started, setStarted] = useState(practice);
  const [result, setResult] = useState(null);
  return { started, result, begin: () => { update((c) => startAttempt(c, id)); setStarted(true); }, mark: (r, fix) => { setResult(r); if (!practice) update((c) => finishAttempt(c, id, { pass: r.pass, critical: r.critical, score: Math.round((100 * r.items.filter((i) => i.ok).length) / r.items.length) }, fix)); return r; } };
}
const Before = ({ title, children, onStart, onBack }) => <div className="sheet"><h1>{title}</h1>{children}<p>This is assessed. Leaving before the end counts as an attempt.</p><div className="row"><button className="btn main" onClick={onStart}>Start the assessment</button><button className="btn quiet" onClick={onBack}>Back</button></div></div>;

export function BlsStation({ practice, back }) {
  const st = useStation("bls", practice);
  const [step, setStep] = useState("start");
  const [sets, setSets] = useState([[]]);
  const d = useRef({ order: [], breaths: [], shockOrder: [], shockAt: null, last: null, given: 0 });
  const [, draw] = useState(0);
  if (st.result) return <Marked title="BLS and defibrillation" result={st.result} onDone={back} doneText="Carry on" />;
  if (!st.started) return <Before title="Station 1: BLS and defibrillation" onStart={st.begin} onBack={back}><p className="lead">An adult has collapsed. Do the first checks in order, give three sets of 30 compressions with 2 breaths, then give one shock.</p><p>Tap the button, or press the space bar, once for each compression.</p></Before>;
  const push = () => {
    const now = secs();
    if (step === "resume") { const r = d.current; st.mark(scoreBls({ order: r.order, sets, breaths: r.breaths, shockOrder: r.shockOrder, off: r.shockAt === null ? null : now - r.shockAt }), ["m1"]); return; }
    const all = sets.map((x) => [...x]);
    const cur = all.at(-1);
    if (!cur.length && d.current.last !== null) d.current.breaths.push(now - d.current.last);
    cur.push(now);
    d.current.last = now;
    if (cur.length === 30) { if (all.length === 3) setStep("shock"); else { all.push([]); d.current.given = 0; setStep("breaths"); } }
    setSets(all);
  };
  const cur = sets.at(-1);
  const rate = rateOf(cur.slice(-8));
  return (
    <div className="sheet"><h1>{{ start: "What do you do first?", push: `Compressions, set ${sets.length} of 3`, breaths: "Give 2 breaths", shock: "The defibrillator is here", resume: "Back to compressions" }[step]}</h1>
      {step === "start" && <><p>An adult lies still on the floor. Press the steps in the right order.</p><Order steps={BLS_START} onDone={(o) => { d.current.order = o; if (o.length === BLS_START.length) setStep("push"); }} /></>}
      {step === "push" && <><Pad label={`${cur.length} of 30`} sub="Push" onPush={push} />{practice && cur.length > 3 && <p className="lead" role="status">{rate} a minute. {rate < 100 ? "Faster." : rate > 120 ? "Slower." : "Good rate."}</p>}</>}
      {step === "breaths" && <><p>Tilt the head and watch the chest rise.</p><div className="row"><button className="btn main" onClick={() => { d.current.given += 1; draw((x) => x + 1); if (d.current.given === 2) setStep("push"); }}>Breath {d.current.given + 1}</button></div></>}
      {step === "shock" && <><p>A helper has taken over compressions. Press the steps in the right order.</p><Order key="shock" steps={BLS_SHOCK} onDone={(o, id) => { d.current.shockOrder = o; if (id === "shock") d.current.shockAt = secs(); if (o.length === BLS_SHOCK.length) setStep("resume"); }} /></>}
      {step === "resume" && <Pad label="Push" sub="Start compressions again" onPush={push} />}
      {practice && <div className="row"><button className="btn quiet" onClick={back}>Stop practising</button></div>}
    </div>
  );
}

export function AirwayStation({ practice, back, onPass }) {
  const st = useStation("airway", practice);
  const [answers, setAnswers] = useState({});
  const [squeezes, setSqueezes] = useState([]);
  const at = Object.keys(answers).length;
  if (st.result) return <Marked title="Airway and ventilation" result={st.result} onDone={back} doneText="Carry on" />;
  if (!st.started) return <Before title="Station 2: airway" onStart={st.begin} onBack={back}><p className="lead">An adult has a pulse but is not breathing. Choose each airway step, then give 8 breaths at the right rate.</p><p>Tap the button, or press the space bar, once for each breath.</p></Before>;
  const s = AIRWAY_STEPS[at];
  const push = () => { const next = [...squeezes, secs()]; setSqueezes(next); if (next.length === 8) { const r = st.mark(scoreAirway({ answers, squeezes: next }), ["m2"]); if (r.pass) onPass?.(); } };
  const gap = squeezes.length > 1 ? squeezes.at(-1) - squeezes.at(-2) : null;
  return <div className="sheet"><div className="split"><h1>{s ? "Airway" : "Breathe for the patient"}</h1><span className="count">{s ? `${at + 1} of ${AIRWAY_STEPS.length}` : `${squeezes.length} of 8`}</span></div>
    {s ? <><p className="lead">{s.q}</p><div className="answers">{s.options.map((o, i) => <button key={o} className="act" onClick={() => setAnswers({ ...answers, [s.id]: i })}>{o}</button>)}</div></>
      : <><p>An i-gel is in place. Squeeze once for each breath, at the right rate.</p><Pad label="Squeeze" sub="One breath" onPush={push} />{practice && gap !== null && <p className="lead" role="status">{gap.toFixed(1)} seconds. {gap < 5 ? "Too soon." : gap > 7 ? "Too late." : "Good."}</p>}</>}
    {practice && <div className="row"><button className="btn quiet" onClick={back}>Stop practising</button></div>}</div>;
}
