import { useEffect, useRef, useState } from "react";
import { openBriefing, useGame } from "../store.js";
import { SCENARIO, SCENARIOS } from "../scenarios/index.js";
import { CASES } from "../acls/cases.js";
import { unlockSound } from "../sound.js";
import { useAccount } from "../account.js";
import { firstVisit, useMotion } from "./motion.js";
import "./landing.css";

const pic = (name) => `/landing/${name}.webp`;
const scored = SCENARIOS.filter((s) => !s.unscored).length;
const open = (state) => { unlockSound(); useGame.setState({ sim: null, ...state }); };
const play = () => open({ screen: "menu" });
const acls = () => open({ screen: "acls" });
const jump = (id) => document.getElementById(id).scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

const Arrow = () => <svg viewBox="0 0 10 10" fill="currentColor" aria-hidden="true"><path d="M0 4.4h7.6L4.1.9 5 0l5 5-5 5-.9-.9 3.5-3.5H0z" /></svg>;
const Btn = ({ children, tone = "", ...rest }) => <button className={`lp-btn ${tone}`} {...rest}><span>{children}</span><i aria-hidden="true" /><b aria-hidden="true"><Arrow /><Arrow /></b></button>;
const Dot = () => <span className="lp-go" aria-hidden="true"><Arrow /></span>;
const Tag = ({ children }) => <p className="lp-tag" data-in>{children}</p>;
/** Words rise one after another. *Stars* mark the slanted accent words. */
function Title({ lines, as: H = "h2" }) {
  let n = 0;
  return <H className="lp-title" data-in>{lines.map((line, i) => <span className="line" key={i}>{line.split(/(\*[^*]+\*)/).filter(Boolean).flatMap((part, j) => part.replaceAll("*", "").split(" ").filter(Boolean).map((w, k) => <span key={`${j}-${k}`}><span className={`w ${part[0] === "*" ? "accent" : ""}`} style={{ "--d": `${n++ * 45}ms` }}>{w}</span>{" "}</span>))}</span>)}</H>;
}
const Curve = ({ color, up }) => <svg className={`lp-curve ${up ? "up" : ""}`} data-curve={up ? "up" : "down"} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fill={color} /></svg>;
const Mark = () => <svg className="lp-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="currentColor" /></svg>;
const Rays = ({ side }) => <svg className={`lp-draw lp-rays ${side}`} data-in viewBox="0 0 110 110" aria-hidden="true"><path d="M52 8C64 26 76 40 92 52" /><path d="M12 62C36 58 60 62 84 74" /><path d="M10 104C30 92 54 88 78 90" /></svg>;

const LOOKS = [
  ["Practise", "doctor", `Work through ${scored} emergencies in a 3D emergency room, with hints when you want them.`],
  ["Lead", "t-grace", "Give each person a job, name the rhythm and say the plan out loud."],
  ["Assess", "paddles", "No hints and no pause. See what you did well and what to fix."],
];
function Hero() {
  const [at, setAt] = useState(0);
  const [pill, setPill] = useState({});
  const box = useRef();
  useEffect(() => {
    const place = () => { const b = box.current?.children[at + 1]; if (b) setPill({ width: b.offsetWidth, transform: `translateX(${b.offsetLeft}px)` }); };
    place();
    document.fonts?.ready.then(place);
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [at]);
  return (
    <section className="lp-hero" aria-label="Welcome"><div className="lp-card">
      <p className="lp-kicker">Remote Offshore Medical Competence Assessment Training</p>
      <h1 className="lp-word" aria-label="ROMCA Training">ROMCA</h1>
      <div className="lp-figure">
        <div className="lp-arch">{LOOKS.map(([name, img], i) => <img key={name} className={i === at ? "on" : ""} src={pic(img)} alt="" />)}</div>
        <Rays side="l" /><Rays side="r" />
        <svg className="lp-ring" viewBox="0 0 140 140" aria-hidden="true"><defs><path id="lp-round" d="M70 70m-52 0a52 52 0 1 1 104 0a52 52 0 1 1-104 0" /></defs><circle cx="70" cy="70" r="69" /><text><textPath href="#lp-round" textLength="318">Stay calm • Lead the team • Save a life •</textPath></text><path className="plus" d="M64 52h12v12h12v12H76v12H64V76H52V64h12z" /></svg>
      </div>
      <p className="lp-caption" key={at} aria-live="polite"><strong>{LOOKS[at][0]}</strong>{LOOKS[at][2]}</p>
      <div className="lp-cta"><Btn onClick={play}>Start playing</Btn></div>
      <div className="lp-switch" ref={box} role="group" aria-label="What you can do"><span style={pill} />{LOOKS.map(([name], i) => <button key={name} aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}</div>
    </div></section>
  );
}
function Header() {
  const [menu, setMenu] = useState(false);
  const links = [["about", "About"], ["cases", "Field ER"], ["acls", "ACLS"], ["modes", "Modes"], ["questions", "Questions"]];
  const user = useAccount((g) => g.user);
  const go = (id) => { setMenu(false); jump(id); };
  return (
    <header className={`lp-head ${menu ? "open" : ""}`}>
      <nav aria-label="Page">{links.map(([id, l]) => <button key={id} onClick={() => go(id)}>{l}</button>)}<button onClick={() => open({ screen: user ? "records" : "account" })}>{user ? "My results" : "Sign in"}</button></nav>
      <button className="lp-brand" aria-label="ROMCA Training, back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span><Mark /></span><strong>ROMCA Training</strong></button>
      <div><button className="lp-pill" onClick={acls}>ACLS<span> course</span></button><button className="lp-menu" aria-expanded={menu} aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}><i /><i /></button></div>
    </header>
  );
}

const SHOWN = ["s1", "s2", "s10", "s4", "s11", "s7", "s20", "s8"];
function Cases() {
  const track = useRef();
  const [at, setAt] = useState(0);
  const [pages, setPages] = useState(2);
  // One page is as many whole cards as fit in the row.
  const page = () => track.current.clientWidth + 20;
  const sync = () => { const t = track.current; const n = Math.max(1, Math.round((t.scrollWidth + 20) / page())); setPages(n); setAt(Math.min(n - 1, Math.round(t.scrollLeft / page()))); };
  useEffect(() => { sync(); window.addEventListener("resize", sync); return () => window.removeEventListener("resize", sync); }, []);
  const move = (n) => track.current.scrollTo({ left: n * page(), behavior: "smooth" });
  return (
    <section className="lp-sec mist" id="cases"><div className="lp-wrap">
      <div className="lp-row"><div><Tag>ROMCA Field ER</Tag><Title lines={["Each one starts", "*without warning*"]} /></div><p data-in className="lp-up">From a collapse in the waiting room to two workers down in a tank. Pick one and the clock starts.</p></div></div>
      <div className="lp-track lp-wrap" ref={track} onScroll={sync}>{SHOWN.map((id, i) => { const s = SCENARIO[id]; return <button key={id} className="lp-case lp-up" data-in style={{ "--d": `${Math.min(i, 3) * 100}ms` }} onClick={() => { unlockSound(); openBriefing(id, "training"); }}><span className="shot"><img src={pic(`s-${id}`)} alt="" loading="lazy" /></span><span className="text"><strong>{s.title}</strong><small>{s.domain}</small><Dot /></span></button>; })}</div>
      <div className="lp-wrap lp-controls"><div aria-hidden="true">{Array.from({ length: pages }, (_, i) => <i key={i} className={i === at ? "on" : ""} />)}</div><div><button aria-label="Previous cases" disabled={at === 0} onClick={() => move(at - 1)}><Arrow /></button><button aria-label="More cases" disabled={at === pages - 1} onClick={() => move(at + 1)}><Arrow /></button></div></div>
    </section>
  );
}

const SAY = [["Name the rhythm", "A live ECG shows 17 rhythms. You say which one it is."], ["Give the order", "Nurse Grace repeats each medicine. Catch a mistake before it is given."], ["Shock safely", "Charge, call everyone clear, then shock."], ["Watch the clock", "CPR cycles and adrenaline times run on the wall."]];
const STAGES = [["Pre-course", "Rate your confidence and take a short test."], ["Ten modules", "Short teaching, a guided case, then a check."], ["Practice megacodes", "Lead full cases with hints and a pause button."], ["Skills stations", "CPR with a defibrillator, then the airway."], ["Written test", "25 questions in 45 minutes. 21 to pass."], ["Megacode", "One random case. No hints and no pause."], ["Remediation", "Repeat only what you missed, then retake."], ["Result", "Your level, and a certificate with your scores."]];
const MODES = [
  ["Training", "Hints, a checklist and a pause button.", "cpr", () => open({ screen: "menu", mode: "training" })],
  ["Assessment", "No hints. Marked at the end.", "t-musa", () => open({ screen: "menu", mode: "assessment" })],
  ["Practical circuit", "Eight stations, one after another.", "t-team", () => open({ screen: "menu", mode: "circuit" })],
  ["ROMCA ACLS", "The full cardiac life support course.", "t-cpr", acls],
];
const PARTS = [
  ["ROMCA Field ER", `${scored} emergencies at remote sites, with training, assessments and a practical circuit.`, "s-s2", play],
  ["ROMCA ACLS", "Advanced cardiac life support: eight stages, from a first check to a megacode.", "t-cpr", acls],
];
const FAQ = [
  ["What are the two sections?", "ROMCA Field ER covers emergencies at remote sites, from injuries and burns to gas and heat. ROMCA ACLS is a full course in advanced cardiac life support. One account works for both, and each gives its own certificate."],
  ["Does it work on a phone?", "Yes. Every action has a button on the screen. A laptop or tablet gives you more room for the monitor and the team."],
  ["Is this an American Heart Association course?", "No. ROMCA ACLS follows the AHA 2025 guidelines, but it is simulation-based ROMCA training and assessment. It is not an American Heart Association ACLS provider card."],
  ["Does it replace hands-on practice?", "No. A screen cannot measure how deep you press or how you hold a mask. An instructor still needs to check those skills on a manikin."],
  ["Can an instructor run a session?", "Yes. In the ACLS course, an instructor can change the patient live, add distractions and replay the case for a group debrief."],
  ["Do I need an account?", "Not to practise. You need one for assessments, the practical circuit and the ACLS course, so your results are saved and your certificate has your name on it."],
  ["Do I get a certificate?", "Yes, when you pass every station of the practical circuit or every stage of the ACLS course. It shows your scores, and anyone with its number can check that it is real."],
];
const BAND = "Charge ✦ Everyone clear ✦ Shock ✦ Back to compressions ✦ ";

export function Landing() {
  const root = useRef();
  const [intro, setIntro] = useState(firstVisit);
  const [faq, setFaq] = useState(0);
  useMotion(root);
  useEffect(() => { if (!intro) return undefined; const id = setTimeout(() => setIntro(false), 2600); return () => clearTimeout(id); }, [intro]);
  return (
    <div className={`lp ${intro ? "intro" : ""}`} ref={root}>
      {intro && <div className="lp-open" aria-hidden="true"><Mark /></div>}
      <Header />
      <main>
        <Hero />
        <section className="lp-sec mist lp-after" id="about"><div className="lp-wrap lp-two">
          <div><Tag>About ROMCA Training</Tag><Title lines={["Practise the emergency", "*before it happens*"]} />
            <p className="lp-big lp-up" data-in>Remote Offshore Medical Competence Assessment Training, for nurses, doctors and paramedics on remote sites, camps and rigs.</p>
            <p className="lp-up" data-in>You work in a 3D emergency room. Examine the patient, give medicines in real doses and direct your team. The patient gets better or worse depending on what you do.</p>
            <div className="lp-up" data-in><Btn tone="deep" onClick={play}>Choose a case</Btn></div></div>
          <div className="lp-photo"><svg className="lp-draw lp-hook" data-in viewBox="0 0 130 90" aria-hidden="true"><path d="M6 22C40 2 96 2 108 34c8 24-22 40-50 34" /><path d="M76 50L56 68l24 14" /></svg><div className="lp-arch"><img data-slow src={pic("rigclose")} alt="An offshore platform in open sea" loading="lazy" /></div><div className="lp-round"><img src={pic("t-dr")} alt="Dr Tunde, a team member in the game" loading="lazy" /></div></div>
        </div></section>
        <section className="lp-sec mist lp-parts" id="sections"><div className="lp-wrap"><div className="lp-mid"><Tag>Two sections</Tag><Title lines={["Choose where", "to *start*"]} /></div>
          <div className="lp-tall two">{PARTS.map(([h, p, img, go], i) => <button key={h} className="lp-up" data-in style={{ "--d": `${i * 100}ms` }} onClick={go}><img src={pic(img)} alt="" loading="lazy" /><span><strong>{h}</strong><small>{p}</small><Dot /></span></button>)}</div></div></section>
        <Cases />
        <section className="lp-sec white" id="acls"><Curve color="var(--bg)" /><div className="lp-wrap lp-mid"><Tag>ROMCA ACLS</Tag><Title lines={["Your team does", "what you *say*"]} /><p className="lp-big lp-up" data-in>Lead a four-person team through a cardiac arrest. Nobody moves until you give them a job.</p></div>
          <div className="lp-stage"><svg className="lp-rope" viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true"><path d="M-40 360C220 120 420 420 640 240S1000 40 1260 220" /></svg>
            <div className="lp-circle" data-in><img data-slow src={pic("t-over")} alt="Four team members around a patient during CPR, seen from above" loading="lazy" /></div>
            {SAY.map(([h, p], i) => <div key={h} className={`lp-note n${i}`} data-in style={{ "--d": `${i * 140}ms` }}><div><h3>{h}</h3><p>{p}</p></div></div>)}</div>
          <div className="lp-wrap"><figure className="lp-quote lp-up" data-in><span aria-hidden="true">“</span><blockquote>Adrenaline 1 mg IV, then a 20 mL flush. Is that correct?</blockquote><figcaption>Nurse Grace is waiting for your answer.</figcaption><Btn tone="deep" onClick={acls}>Open the ACLS course</Btn></figure></div>
        </section>
        <section className="lp-sec mist"><Curve color="#fff" /><div className="lp-wrap"><div className="lp-row"><div><Tag>Eight stages</Tag><Title lines={["From your first check", "to your *certificate*"]} /></div><p className="lp-up" data-in>Each stage opens when you pass the one before it. You can stop at any time and come back to the same place.</p></div>
          <ol className="lp-steps">{STAGES.map(([h, p], i) => <li key={h} className="lp-up" data-in style={{ "--d": `${(i % 4) * 100}ms` }}><em>{i + 1}</em><h3>{h}</h3><p>{p}</p></li>)}</ol></div></section>
        <div className="lp-band" aria-hidden="true"><svg viewBox="0 0 1440 300"><path id="lp-wave" d="M-160 150C160 20 420 30 720 150S1280 280 1700 120" /><text><textPath href="#lp-wave">{BAND.repeat(4)}</textPath></text></svg></div>
        <section className="lp-sec white" id="modes"><div className="lp-wrap"><div className="lp-mid"><Tag>Ways to play</Tag><Title lines={["Learn it slowly.", "Then *prove it*"]} /></div>
          <div className="lp-tall">{MODES.map(([h, p, img, go], i) => <button key={h} className="lp-up" data-in style={{ "--d": `${i * 100}ms` }} onClick={go}><img src={pic(img)} alt="" loading="lazy" /><span><strong>{h}</strong><small>{p}</small><Dot /></span></button>)}</div></div></section>
        <section className="lp-sec mist"><Curve color="#fff" /><div className="lp-wrap lp-two flip">
          <div className="lp-photo"><Rays side="r" /><div className="lp-arch"><img data-slow src={pic("heli")} alt="An orange rescue helicopter on the ground at sunset" loading="lazy" /></div></div>
          <div><Tag>Remote care</Tag><Title lines={["When help is", "*hours away*"]} /><p className="lp-big lp-up" data-in>In one case the helicopter is grounded and you have an injured patient for twelve hours.</p><p className="lp-up" data-in>You plan the care, call the telemedicine doctor, ask for a medevac and hand over safely. Those choices count as much as the first five minutes.</p><div className="lp-up" data-in><Btn tone="deep" onClick={() => { unlockSound(); openBriefing("s7", "training"); }}>Try that case</Btn></div></div>
        </div></section>
        <section className="lp-bleed"><img data-slow src={pic("rig")} alt="" loading="lazy" /><Curve color="var(--bg)" /><div className="lp-wrap"><Title lines={["The alarm goes off.", "*What do you do first?*"]} /><div className="lp-up" data-in><Btn onClick={() => { unlockSound(); openBriefing("s1", "training"); }}>Take the first case</Btn></div></div></section>
        <section className="lp-sec mist" id="questions"><div className="lp-wrap lp-two top">
          <div><Tag>Good to know</Tag><Title lines={["Before you", "*start*"]} /><dl className="lp-stats">{[[scored, "emergencies to work through"], [CASES.length, "ACLS cases to lead"], [10, "ACLS learning modules"]].map(([n, l], i) => <div key={l} className="lp-up" data-in style={{ "--d": `${i * 100}ms` }}><dt>{l}</dt><dd>{n}</dd></div>)}</dl></div>
          <div className="lp-faq">{FAQ.map(([q, a], i) => <div key={q} className={faq === i ? "open" : ""}><h3><button aria-expanded={faq === i} onClick={() => setFaq(faq === i ? -1 : i)}>{q}<i aria-hidden="true" /></button></h3><div inert={faq !== i}><p>{a}</p></div></div>)}</div>
        </div></section>
      </main>
      <footer className="lp-foot"><div className="lp-wrap"><div className="lp-row"><Title lines={["Ready when", "*you are*"]} /><div className="lp-two-btn"><Btn onClick={play}>Field ER</Btn><Btn tone="line" onClick={acls}>ACLS course</Btn></div></div>
        <div className="lp-small"><p>For training only. Follow your own site protocols and medical director when treating real patients.</p><p>Simulation-based ROMCA training and assessment. This is not an American Heart Association ACLS provider card.</p></div></div>
        <p className="lp-ghost" aria-hidden="true">ROMCA</p></footer>
    </div>
  );
}
