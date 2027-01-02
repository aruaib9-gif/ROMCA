import { Qr } from "./Qr.jsx";
// Shown in the game and on the public page that checks a certificate, so it has no state.
const day = (x) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const TITLE = { circuit: "Practical circuit", acls: "ROMCA ACLS" };
const ABOUT = { circuit: "has passed every station of the ROMCA Field ER practical circuit in emergency care for remote sites.", acls: "has completed the ROMCA ACLS course, aligned with the AHA 2025 guidelines, and passed every assessment." };
/** site: the address of this site, which the QR code opens to check the certificate. */
export function Certificate({ cert: c, site }) {
  return (
    <article className="cert">
      {c.demo && <p className="draft">Sample from the demo: not a real certificate</p>}
      {c.draft && <p className="draft">Draft: the course is waiting for sign-off by an ACLS instructor</p>}
      <header><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="currentColor" /></svg><span>Truv Medical Services</span></header>
      <div className="cert-main">
        <div><p>Certificate of completion</p><h1>{TITLE[c.kind]}</h1><p className="who">{c.name}</p><p>{ABOUT[c.kind]}</p></div>
        {c.kind === "circuit" ? <p className="cert-score"><strong>{c.score}%</strong>Overall score</p> : <p className="cert-score"><strong>{c.lines[1].score}%</strong>Megacode<strong>{c.lines[0].score}%</strong>Written test</p>}
      </div>
      <table><thead><tr><th>{c.kind === "circuit" ? "Station" : "Assessment"}</th><th>Result</th><th>Score</th></tr></thead><tbody>{c.lines.map((l) => <tr key={l.name}><td>{l.name}</td><td>{l.note || "Passed"}</td><td>{l.score}%</td></tr>)}</tbody></table>
      {c.handsOn && <p>Hands-on CPR and airway skills confirmed by {c.handsOn.name}, {day(c.handsOn.at)}.</p>}
      <div className="cert-foot"><dl><div><dt>Staff ID</dt><dd>{c.staffId}</dd></div><div><dt>Completed</dt><dd>{day(c.at)}</dd></div>{c.until && <div><dt>Expires</dt><dd>{day(c.until)}</dd></div>}{c.levelName && <div><dt>ROMCA level</dt><dd>{c.level}: {c.levelName}</dd></div>}<div><dt>Certificate number</dt><dd>{c.no}</dd></div></dl>
        <div className="cert-check"><Qr text={`${site}/certificate/${c.no}`} label="QR code to check this certificate" /><p><b>Scan to check this certificate</b>or visit {site.replace(/^https?:\/\//, "")}/certificate/{c.no}</p></div></div>
      <p className="soft">Simulation-based ROMCA training and assessment. {c.kind === "acls" ? "This is not an American Heart Association ACLS provider card." : "It does not replace a hands-on skills check."}</p>
    </article>
  );
}
