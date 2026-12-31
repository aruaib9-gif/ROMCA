// Marking. On time earns full points, late earns half, missed earns none.
export const PASS = 70;
export const LATE_GRACE = 30;
const LEVELS = ["Not yet competent", "Borderline", "Competent", "Excellent"];

export function summarise(s) {
  const items = s.scenario.checklist.map((c) => {
    const at = s.met[c.id];
    const late = at !== undefined && c.limit && at > c.limit;
    return { id: c.id, text: c.text, pts: c.pts, critical: Boolean(c.critical), limit: c.limit || null, at: at ?? null,
      status: at === undefined ? "missed" : late ? "late" : "done", veryLate: Boolean(late && c.critical && at > c.limit + LATE_GRACE) };
  });
  const total = items.reduce((n, i) => n + i.pts, 0);
  const earned = items.reduce((n, i) => n + (i.status === "done" ? i.pts : i.status === "late" ? i.pts / 2 : 0), 0);
  const percent = Math.round((earned / total) * 100);
  const criticals = items.filter((i) => i.critical);
  const missedCritical = criticals.some((i) => i.status === "missed");
  const died = s.ended?.reason === "the patient died";
  let level = percent >= 85 ? 3 : percent >= PASS ? 2 : percent >= 60 ? 1 : 0;
  if (items.some((i) => i.veryLate)) level = Math.max(0, level - 1);
  if (missedCritical || s.failures.length || died) level = 0;
  return {
    scenario: s.scenario.id, code: s.scenario.code, title: s.scenario.title, mode: s.mode, time: Math.round(s.t), reason: s.ended.reason,
    items, percent, criticalMet: criticals.filter((i) => i.status !== "missed").length, criticalTotal: criticals.length,
    failures: s.failures, level: LEVELS[level], pass: level >= 2, log: s.log,
  };
}

export function circuitResult(summaries) {
  const percent = Math.round(summaries.reduce((n, r) => n + r.percent, 0) / summaries.length);
  const passed = summaries.filter((r) => r.pass).length;
  const failures = summaries.reduce((n, r) => n + r.failures.length, 0);
  return { percent, passed, stations: summaries.length, failures, pass: passed === summaries.length };
}

export function clock(secs) {
  const n = Math.max(0, Math.floor(secs));
  const h = Math.floor(n / 3600);
  const pad = (x) => String(x).padStart(2, "0");
  return `${h ? `${h}:` : ""}${pad(Math.floor((n % 3600) / 60))}:${pad(n % 60)}`;
}
