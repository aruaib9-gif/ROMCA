import { useEffect, useRef, useState } from "react";
import { ACTION, ACTIONS, GROUPS, TASKS } from "../engine/catalog.js";
import { DRUG, DRUGS, ROUTES, calculate } from "../engine/drugs.js";
import { answer, assign, giveDrug, patient, perform, selectPatient, submitRound } from "../engine/sim.js";
import { clock } from "../engine/score.js";
import { attempt, bump, closePanel, useGame } from "../store.js";

const Head = ({ title, sub }) => <div className="panel-head"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div><button className="btn small" onClick={closePanel}>Close</button></div>;
function Busy({ s }) {
  if (!s.busy) return null;
  return <div className="busy"><span>{s.busy.label}</span><b>{clock(Math.ceil(s.busy.left))}</b><i style={{ width: `${100 - (100 * s.busy.left) / Math.max(0.01, s.busy.total)}%` }} /></div>;
}

function Outcome({ s, training }) {
  const log = useRef();
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [s.log.length]);
  const r = s.result;
  // Assessments give clinical findings only. Everything else, safe or not, reads
  // the same, so the screen never gives a mistake away.
  const hide = !training && r && !r.open;
  return (
    <aside className="outcome">
      <section aria-live="polite">
        <h3>{training && r?.verdict === "danger" ? "Critical safety failure" : "Result"}</h3>
        {!r ? <p className="soft">Choose an action to begin.</p> : <><strong>{r.title}</strong><p>{hide ? "Done and recorded." : r.text}</p>{training && r.note && r.verdict !== "danger" && <p className={`verdict ${r.verdict}`}>{r.note}</p>}</>}
      </section>
      <section className="log" ref={log}><h3>Log</h3><ol>{s.log.map((l, i) => <li key={i} className={training && l.bad ? "bad" : ""}><time>{clock(l.t)}</time>{training ? l.text : l.text.replace(/ \((DANGER|incorrect)\)/, "")}</li>)}</ol></section>
    </aside>
  );
}

export function PatientPanel({ s, training, notice, next }) {
  const [group, setGroup] = useState("assess");
  const [step, setStep] = useState(null); // { id, params }
  const p = patient(s);
  const list = ACTIONS.filter((a) => a.group === group && (!a.only || s.scenario[a.only]));
  const run = (id, params) => { attempt((x) => perform(x, id, params)); setStep(null); };
  const choose = (a) => (a.steps.length ? setStep({ id: a.id, params: {} }) : run(a.id, {}));
  const action = step && ACTION[step.id];
  const ask = action?.steps.find((x) => step.params[x.key] === undefined);
  const pick = (v) => {
    const params = { ...step.params, [ask.key]: v };
    if (action.steps.every((x) => params[x.key] !== undefined)) run(step.id, params); else setStep({ id: step.id, params });
  };
  return (
    <>
      <section className="panel" aria-label="Patient">
        <Head title={p.name} sub={p.card ? p.card.note : `${p.age}, ${p.sex}, ${p.weight} kg`} />
        {s.patients.length > 1 && <div className="tabs people">{s.patients.map((x) => <button key={x.id} aria-pressed={x.id === s.active} disabled={Boolean(s.busy)} onClick={() => { selectPatient(s, x.id); setStep(null); bump(); }}>{x.tag && <i className={`tag ${x.tag}`} />}{x.card ? x.id.slice(1) : x.name}</button>)}</div>}
        {p.card && <dl className="card">{[["Can walk", p.card.walks ? "Yes" : "No"], ["Breathing", p.card.breathing], ["Breaths a minute", p.card.rr], ["Capillary refill", p.card.refill], ["Follows instructions", p.card.obeys]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        {training && next && <p className="next"><b>Next step</b> {next.text}</p>}
        <Busy s={s} />
        {notice && <p className="notice" role="alert">{notice}</p>}
        <div className="tabs">{GROUPS.map((g) => <button key={g.id} aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setStep(null); }}>{g.label}</button>)}</div>
        <div className="actions">
          {step ? <>
            <button className="back" onClick={() => setStep(null)}>← {action.label}</button>
            <p className="ask">{ask.label}</p>
            {ask.options.map((x) => <button key={x.v} className="act" disabled={Boolean(s.busy)} onClick={() => pick(x.v)}>{x.label}</button>)}
          </> : list.map((a) => <button key={a.id} className={a.id === "handover" ? "act finish" : "act"} disabled={Boolean(s.busy)} onClick={() => choose(a)}>{a.label}{a.steps.length > 0 && <span aria-hidden="true">›</span>}</button>)}
        </div>
      </section>
      <Outcome s={s} training={training} />
    </>
  );
}

export function TeamPanel({ s, training, notice }) {
  const [who, setWho] = useState(() => useGame.getState().mate);
  const log = useRef();
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [s.comms.length]);
  const status = (m) => (m.task ? `Busy: ${TASKS.find((t) => t.id === m.task).label.toLowerCase()}` : m.doing === "cpr" ? "Doing compressions" : m.doing === "bvm" ? "Looking after the airway" : "Ready");
  return (
    <>
      <section className="panel" aria-label="Team">
        <Head title="Team" sub="Pick one person, give one task, and listen for them to repeat it." />
        {notice && <p className="notice" role="alert">{notice}</p>}
        <div className="mates">{Object.values(s.team).map((m) => <button key={m.id} aria-pressed={who === m.id} onClick={() => setWho(m.id)}><strong>{m.name}</strong><small>{m.role}</small><em>{status(m)}</em></button>)}</div>
        <div className="actions">{TASKS.map((t) => <button key={t.id} className="act" disabled={Boolean(s.team[who].task)} onClick={() => attempt((x) => assign(x, who, t.id))}>{t.label}</button>)}</div>
      </section>
      <aside className="outcome"><section className="log talk" ref={log}><h3>What was said</h3><ol>{s.comms.map((c, i) => <li key={i} className={c.who === "You" ? "me" : ""}><time>{clock(c.t)}</time><b>{c.who}</b> {c.text}</li>)}</ol></section>{training && <section><p className="soft">Swap whoever is compressing about every 2 minutes, before the depth drops.</p></section>}</aside>
    </>
  );
}

function Calculator() {
  const [text, setText] = useState("");
  const value = calculate(text);
  return <div className="calc"><label>Calculator<input value={text} maxLength={60} placeholder="for example 2.4 * 60 / 10" inputMode="text" autoComplete="off" onChange={(e) => setText(e.target.value)} /></label><output>{text ? (value ?? "...") : "="}</output></div>;
}
const EMPTY = { drug: null, vial: null, dose: "", volume: "", route: null };
export function DrugPanel({ s, training, notice }) {
  const [d, setD] = useState(EMPTY);
  const drug = d.drug && DRUG[d.drug];
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const give = (e) => { e.preventDefault(); if (attempt((x) => giveDrug(x, { ...d, dose: Number(d.dose), volume: Number(d.volume) }))) setD(EMPTY); };
  const vial = drug?.vials[d.vial];
  return (
    <>
      <form className="panel" aria-label="Medicines" onSubmit={give}>
        <Head title="Medicines" sub="Right patient, medicine, strength, dose, route and time." />
        <Busy s={s} />
        {notice && <p className="notice" role="alert">{notice}</p>}
        <div className="actions drugs">
          <fieldset><legend>1. Medicine</legend><div className="chips">{DRUGS.map((x) => <button type="button" key={x.id} aria-pressed={d.drug === x.id} onClick={() => setD({ ...EMPTY, drug: x.id })}>{x.name}</button>)}</div></fieldset>
          {drug && <>
            <fieldset><legend>2. Read the label and choose</legend><div className="vials">{drug.vials.map((v, i) => <button type="button" key={v.label} aria-pressed={d.vial === i} onClick={() => set({ vial: i })}><strong>{drug.name}</strong>{v.label}</button>)}</div></fieldset>
            <div className="pair">
              <label>3. Dose ({drug.unit})<input type="number" min="0" step="any" inputMode="decimal" value={d.dose} onChange={(e) => set({ dose: e.target.value })} /></label>
              <label>4. {drug.per ? `Number of ${drug.per}s` : "Volume to draw up (mL)"}<input type="number" min="0" step="any" inputMode="decimal" value={d.volume} onChange={(e) => set({ volume: e.target.value })} /></label>
            </div>
            <Calculator />
            <fieldset><legend>5. Route</legend><div className="chips">{ROUTES.map((r) => <button type="button" key={r.id} aria-pressed={d.route === r.id} onClick={() => set({ route: r.id })}>{r.label}</button>)}</div></fieldset>
            <p className="soft">{vial ? `Check: ${drug.name} ${d.dose || "?"} ${drug.unit}, ${d.volume || "?"} ${drug.per ? `${drug.per}(s)` : "mL"} of "${vial.label}", ${ROUTES.find((r) => r.id === d.route)?.label || "route ?"}.` : "Number needed = dose divided by strength."}</p>
            <button className="btn main" disabled={Boolean(s.busy)}>Give {drug.name.toLowerCase()}</button>
          </>}
        </div>
      </form>
      <Outcome s={s} training={training} />
    </>
  );
}

function Question({ s, task, q, training, n }) {
  const [text, setText] = useState("");
  const done = s.answers[`${task.id}.${q.id}`];
  const send = (value) => attempt((x) => { answer(x, task.id, q.id, value); return null; });
  return (
    <li className={done ? "q answered" : "q"}>
      <p>{n}. {q.q}</p>
      {q.options ? <div className="options">{q.options.map((o, i) => <button type="button" key={o} className={`act${done && training && i === q.answer ? " right" : ""}${done && done.value === i ? (training && !done.ok ? " wrong" : " chosen") : ""}`} disabled={Boolean(done)} onClick={() => send(i)}>{o}</button>)}</div>
        : <form className="number" onSubmit={(e) => { e.preventDefault(); if (text !== "" && Number.isFinite(Number(text))) send(Number(text)); }}><input type="number" step="any" min="0" inputMode="decimal" aria-label={`Answer in ${q.unit}`} value={done ? done.value : text} disabled={Boolean(done)} onChange={(e) => setText(e.target.value)} /><span>{q.unit}</span>{!done && <button className="btn small" disabled={text === ""}>Submit</button>}</form>}
      {done && <p className={training ? `verdict ${done.ok ? "good" : "danger"}` : "soft"}>{training ? `${done.ok ? "Correct." : "Not right."} ${q.explain}` : "Answer recorded."}</p>}
    </li>
  );
}

function Rounds({ s, task, training }) {
  const past = s.rounds[task.id] || [];
  const [picks, setPicks] = useState([]);
  const i = past.length;
  const round = task.rounds[i];
  const care = s.scenario.careOptions;
  const name = (id) => care.find((c) => c.id === id).label.toLowerCase();
  const lastRound = past.at(-1);
  const send = () => { attempt((x) => { submitRound(x, task.id, picks); return null; }); setPicks([]); };
  return (
    <>
      <ol className="hours" aria-label="Hours">{task.rounds.map((r, n) => <li key={r.title} className={n === i ? "now" : n < i ? (training ? (past[n].ok ? "ok" : "miss") : "past") : ""}>{n + 1}</li>)}</ol>
      {training && lastRound && <p className={`verdict ${lastRound.ok ? "good" : "poor"}`}>{lastRound.ok ? `Hour ${i}: everything needed was done.` : `Hour ${i}: ${lastRound.missed.length ? `missed ${lastRound.missed.map(name).join("; ")}.` : ""} ${lastRound.harm.length ? `Unsafe: ${lastRound.harm.map(name).join("; ")}.` : ""}`}</p>}
      {round ? <>
        <h3>{round.title}</h3><p className="lead">{round.text}</p>
        <div className="care">{care.map((c) => <label key={c.id} className="check"><input type="checkbox" checked={picks.includes(c.id)} onChange={(e) => setPicks((x) => (e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id)))} />{c.label}</label>)}</div>
        <button className="btn main" disabled={!picks.length} onClick={send}>Do these and let the hour pass</button>
      </> : <p className="lead">The helicopter is on its way. Open the patient, write the record, then hand over.</p>}
    </>
  );
}

export function TaskPanel({ s, training }) {
  const taskId = useGame((g) => g.taskId);
  const task = s.scenario.tasks.find((t) => t.id === taskId) || s.scenario.tasks[0];
  return (
    <section className="panel broad" aria-label={task.label}>
      <Head title={task.label} sub={task.intro} />
      <div className="actions">
        {task.type === "rounds" ? <Rounds s={s} task={task} training={training} /> : <>
          {task.questions.some((q) => !q.options) && <Calculator />}
          <ol className="qs">{task.questions.map((q, i) => <Question key={q.id} s={s} task={task} q={q} n={i + 1} training={training} />)}</ol>
          {s.scenario.tasksOnly && s.scenario.tasks.every((t) => t.questions.every((q) => s.answers[`${t.id}.${q.id}`])) && <button className="btn main" onClick={() => attempt((x) => perform(x, "handover", {}))}>Sign the handover and finish</button>}
        </>}
      </div>
    </section>
  );
}
