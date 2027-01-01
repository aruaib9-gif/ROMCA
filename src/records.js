// Results kept in this browser. Assessments are also sent to the account (see account.js).
const KEY = "field-er.records.v1";
export function loadRecords() {
  try { const list = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(list) ? list : []; } catch { return []; }
}
function store(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 300))); } catch { /* storage is full or blocked: play goes on */ }
}
export function saveRecord(record) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  store([{ id, at: new Date().toISOString(), ...record }, ...loadRecords()]);
  return id;
}
export const updateRecord = (id, patch) => store(loadRecords().map((r) => (r.id === id ? { ...r, ...patch } : r)));
export const clearRecords = () => store([]);

const cell = (x) => { const t = String(x ?? ""); return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
export function toCsv(records) {
  const head = ["Date", "Type", "Candidate", "Staff ID", "Scenario", "Mode", "Score %", "Level", "Passed", "Critical met", "Critical total", "Safety failures", "Seconds"];
  const rows = records.flatMap((r) => (r.kind === "circuit" ? r.results.map((x) => ({ ...x, at: r.at, kind: "circuit", candidate: r.candidate, staffId: r.staffId })) : [r]))
    .map((r) => [r.at, r.kind, r.candidate, r.staffId, `${r.code} ${r.title}`, r.mode, r.percent, r.level, r.pass ? "yes" : "no", r.criticalMet, r.criticalTotal, r.failures.length, r.time]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
