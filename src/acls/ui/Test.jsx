import { useEffect, useState } from "react";
import { QUESTIONS, TOPICS } from "../content.js";
import { WRITTEN_SECS, finishAttempt, markPaper, newPaper, startAttempt, weakModules } from "../course.js";
import { go, update, useLearner } from "../store.js";

const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
export const Topics = ({ topics }) => <ul className="topics">{Object.entries(topics).map(([id, [ok, n]]) => <li key={id}><span>{TOPICS[id][0]}</span><meter min="0" max={n} value={ok} aria-label={TOPICS[id][0]} /><b>{ok} of {n}</b></li>)}</ul>;

/** The pre-course test and the written test. The paper is saved, so a reload loses nothing. */
export function Test({ kind }) {
  const c = useLearner();
  const key = kind === "pre" ? "prePaper" : "test";
  const paper = c[key];
  const [at, setAt] = useState(0);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(null);
  const [now, setNow] = useState(Date.now());
  const timed = kind === "written";
  const left = paper && timed ? Math.max(0, WRITTEN_SECS - (now - paper.startedAt) / 1000) : null;
  const submit = () => {
    const r = markPaper(paper);
    setDone({ r, paper });
    update((x) => {
      if (timed) finishAttempt(x, "written", { pass: r.pass, right: r.right, topics: r.topics, score: r.right * 4 }, weakModules(r.topics));
      else x.pretest = { ...r, at: new Date().toISOString() };
      x[key] = null;
    });
  };
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (left === 0 && !done) submit(); });
  if (done) return (
    <div className="sheet wide"><div className="result-head"><div><h1>{!timed ? "Pre-course test done" : done.r.pass ? "Written test passed" : "Needs remediation"}</h1><p>{timed ? "21 correct answers are needed to pass." : "There is no pass mark. Use the topics below to choose where to focus."}</p></div><div className={`score ${timed && done.r.pass ? "pass" : ""}`}><strong>{done.r.right}/{done.r.total}</strong>correct</div></div>
      <Topics topics={done.r.topics} />
      {timed && <ol className="explain">{done.paper.questions.map(({ i }) => { const q = QUESTIONS[i]; const a = done.paper.answers[i]; return <li key={i}><p><b>{q.text}</b></p><p className={`verdict ${a === 0 ? "good" : "danger"}`}>{a === 0 ? "Correct" : a === undefined ? "Not answered" : `You chose: ${q.options[a]}`}</p>{a !== 0 && <p>Answer: {q.options[0]}</p>}<p className="soft">{q.why}</p></li>; })}</ol>}
      <div className="row"><button className="btn main" onClick={() => go("map")}>Back to the course map</button></div></div>
  );
  if (!paper) return (
    <div className="sheet"><h1>{timed ? "Written test" : "Pre-course test"}</h1><p className="lead">{timed ? "25 questions in 45 minutes. You need 21 correct." : "20 questions with no time limit and no pass mark."}</p>
      <p>{timed ? "You can flag a question and come back to it. Answers are explained at the end. The clock keeps running if you close the page, and starting counts as an attempt." : "It shows which modules will help you most."}</p>
      <div className="row"><button className="btn main" onClick={() => update((x) => { x[key] = newPaper(timed ? 25 : 20); if (timed) startAttempt(x, "written"); })}>Start</button><button className="btn quiet" onClick={() => go("map")}>Back</button></div></div>
  );
  const open = paper.questions.filter((q) => paper.answers[q.i] === undefined).length;
  const clock = left !== null && <span className="count" role="timer">{mmss(left)} left</span>;
  if (review) return (
    <div className="sheet"><div className="split"><h1>Review</h1>{clock}</div><p>{open ? `${open} not answered yet.` : "Every question has an answer."}</p>
      <div className="numbers">{paper.questions.map((q, n) => <button key={q.i} className={`btn small ${paper.answers[q.i] === undefined ? "open" : ""}`} onClick={() => { setAt(n); setReview(false); }}>{n + 1}{paper.flags[q.i] && " ⚑"}<span className="sr">{paper.answers[q.i] === undefined ? " not answered" : " answered"}</span></button>)}</div>
      <div className="row"><button className="btn main" onClick={submit}>Hand in the test</button><button className="btn quiet" onClick={() => setReview(false)}>Keep working</button></div></div>
  );
  const q = paper.questions[at];
  const item = QUESTIONS[q.i];
  const last = at === paper.questions.length - 1;
  return (
    <div className="sheet"><div className="split"><span className="count">Question {at + 1} of {paper.questions.length}</span>{clock}</div>
      <h2 className="question">{item.text}</h2>
      <div className="answers" role="radiogroup" aria-label="Answers">{q.order.map((o) => <button key={o} role="radio" aria-checked={paper.answers[q.i] === o} className={`act ${paper.answers[q.i] === o ? "chosen" : ""}`} onClick={() => update((x) => { x[key].answers[q.i] = o; })}>{item.options[o]}</button>)}</div>
      <div className="row"><button className="btn quiet" disabled={!at} onClick={() => setAt(at - 1)}>Previous</button><button className="btn main" onClick={() => (last ? setReview(true) : setAt(at + 1))}>{last ? "Review" : "Next"}</button><button className="btn quiet" aria-pressed={Boolean(paper.flags[q.i])} onClick={() => update((x) => { x[key].flags[q.i] = !x[key].flags[q.i]; })}>{paper.flags[q.i] ? "Flagged" : "Flag"}</button>{!last && <button className="btn quiet" onClick={() => setReview(true)}>Review all</button>}</div></div>
  );
}
