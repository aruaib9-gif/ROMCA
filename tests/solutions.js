import { SCENARIO } from "../src/scenarios/index.js";
const D = (a, b) => ["do", a, b];
const T = (a, b) => ["team", a, b];
const R = (a, b, c) => ["drug", a, b, c];
const all = (id, task) => SCENARIO[id].tasks.find((t) => t.id === task).questions.map((q) => ["answer", task, q.id, q.answer]);
const oxy = D("oxygen", { dose: "nrb15" });
const p1 = D("medevac", { priority: "p1" });
const dx = (v) => D("diagnose", { dx: v });
const shock = [D("charge"), D("say", { line: "clear" }), D("shock", { sync: "off", joules: 200 }), D("resumeCpr")];
const tag = (id, colour) => [["pt", id], D("tag", { colour })];

export const SOLUTIONS = {
  s1: [D("checkResponse"), T("ngozi", "cpr"), T("tunde", "defib"), ["pass", 22], ...shock, D("igel", { size: 4 }), D("ventilate", { rate: "30:2" }), D("io"), T("tunde", "cpr"), D("reversible"), ["pass", 20],
    D("rhythm"), D("resumeCpr"), ...shock, D("wait", { secs: 90 }), T("ngozi", "cpr"), ["pass", 5], ...shock, R("adrenaline", 1, { route: "io" }), R("amiodarone", 300, { route: "io" }), D("wait", { secs: 90 }), ...shock.slice(0, 3),
    oxy, D("ecg"), D("glucose"), D("telemed"), p1, D("handover")],
  s2: [D("bleeding"), D("tourniquet", { limb: "leftLeg", place: "high" }), D("breathing"), D("needle", { side: "right", site: "5th" }), T("ngozi", "oxygen"), D("binder", { level: "trochanters" }), D("iv"), R("txa", 1000), D("fluid", { type: "warm", volume: 250 }), R("ketamine", 15), D("warm", { how: "passive" }), D("telemed"), p1],
  s3: [D("airway"), oxy, D("sitUp"), D("airwayKit"), D("telemed"), p1, D("iv"), ...all("s3", "burn"), D("fluid", { type: "hartmann", volume: 500 }), R("morphine", 5), dx("inhalation"), D("burns", { how: "water" }), D("burns", { how: "film" })],
  s4: [dx("anaphylaxis"), R("adrenaline", 0.5, { vial: 1, route: "im" }), D("lieFlat", { legs: "raised" }), D("say", { line: "trigger" }), oxy, D("monitor"), D("iv"), D("fluid", { type: "hartmann", volume: 500 }), R("salbutamol", 5, { route: "neb" }), D("wait", { secs: 90 }), R("adrenaline", 0.5, { vial: 1, route: "im" }), D("airwayKit"), D("telemed"), D("medevac", { priority: "p2" })],
  s5: [D("say", { line: "unsafe" }), D("monitor"), T("tunde", "defib"), D("ecg"), D("ecgRead", { dx: "inferior" }), D("history"), R("aspirin", 300, { route: "oral" }), D("oxygen", { dose: "none" }), D("iv"), D("fluid", { type: "hartmann", volume: 250 }), R("morphine", 3), D("telemed"), R("clopidogrel", 300, { route: "oral" }), p1],
  s6: [D("disability"), D("glucose"), D("iv"), R("glucose10", 20), D("glucose"), D("temperature"), D("malaria"), R("artesunate", 144), R("ceftriaxone", 2), R("paracetamol", 900), D("others"), D("telemed"), p1],
  s7: [D("telemed"), p1, ...SCENARIO.s7.tasks[0].rounds.map((r) => ["round", "watch", r.need]), D("document")],
  s8: [...all("s8", "calc"), ...all("s8", "stock")],
  s9: [D("say", { line: "gentle" }), D("breathing"), oxy, D("warm", { how: "passive" }), D("temperature"), D("monitor"), D("ecg"), D("ecgRead", { dx: "osborn" }), D("glucose"), D("iv"), D("fluid", { type: "warm", volume: 250 }), dx("hypothermia"), D("telemed"), p1],
  s10: [D("say", { line: "wait" }), ["pt", "a"], D("checkResponse"), D("headTilt"), D("ventilate", { rate: "10" }), ["pt", "b"], oxy, D("eyes"), D("exposure"), ["pt", "a"], D("exposure"), D("monitor"), D("others"), dx("h2s"), D("telemed"), p1],
  s11: [...all("s11", "methane"), ...tag("c1", "green"), ...tag("c2", "black"), ...tag("c3", "red"), ["pt", "c4"], D("tourniquet", { limb: "leftLeg", place: "high" }), ...tag("c4", "red"), ...tag("c5", "yellow"), ...tag("c6", "red"), ...tag("c7", "green"), ...tag("c8", "yellow"), p1],
  s12: [D("history"), D("ecg"), ...all("s12", "talk"), D("telemed"), D("document")],
  s13: [D("circulation"), D("isolate"), D("iv"), D("glucose"), R("glucose10", 15), dx("cholera"), D("telemed"), D("others"), D("fluid", { type: "hartmann", volume: "30kg" }), D("oralFluid"), D("fluid", { type: "hartmann", volume: "70kg" }), R("doxycycline", 300, { route: "oral" }), ...all("s13", "outbreak")],
  s14: [oxy, D("history"), D("lieFlat", { legs: "level" }), D("neuro"), D("breathing"), dx("dci"), D("telemed"), D("iv"), D("fluid", { type: "hartmann", volume: 500 }), D("medevac", { priority: "p1low" }), D("others"), D("neuro")],
  s15: [D("sitUp"), oxy, R("salbutamol", 5, { route: "neb" }), R("ipratropium", 500, { route: "neb" }), R("salbutamol", 5, { route: "neb" }), D("peakFlow"), dx("asthma"), D("iv"), R("hydrocortisone", 100), R("magnesium", 2), D("telemed"), p1],
  s16: [D("exposure"), D("temperature"), D("coolPt", { how: "immersion" }), D("airway"), D("glucose"), D("disability"), dx("heatstroke"), D("telemed"), p1, D("others"), D("wait", { secs: 300 }), D("temperature"), D("wait", { secs: 90 }), D("coolPt", { how: "stop" })],
  s17: [D("checkResponse"), D("headTilt"), D("ventilate", { rate: "10" }), D("disability"), R("naloxone", 400, { route: "im" }), D("glucose"), dx("opioid"), D("telemed"), D("wait", { secs: 30 }), R("naloxone", 400, { route: "im" }), ...all("s17", "after"), p1],
  s18: [D("limb"), D("limbCare", { level: "heart" }), D("ecg"), D("ecgRead", { dx: "hyperk" }), D("telemed"), R("calcium", 1), R("salbutamol", 5, { route: "neb" }), D("fluid", { type: "hartmann", volume: 500 }), D("catheter"), ...all("s18", "urine"), R("ketamine", 17), p1],
  s19: [D("lieFlat", { legs: "raised" }), oxy, D("iv"), D("fluid", { type: "warm", volume: 250 }), D("pregnancy"), D("history"), dx("ectopic"), D("iv"), R("txa", 1000), R("ketamine", 12), D("telemed"), p1],
  s20: [D("say", { line: "power" }), D("breathing"), D("monitor"), D("ecg"), D("ecgRead", { dx: "af" }), D("exposure"), D("logRoll"), D("limb"), D("limbCare", { level: "heart" }), D("iv"), D("fluid", { type: "hartmann", volume: 500 }), D("catheter"), ...all("s20", "urine"), D("burns", { how: "film" }), D("telemed"), p1],
};
