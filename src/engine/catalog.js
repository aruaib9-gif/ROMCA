// Every action the player can choose. `secs` is game time; `steps` are the
// follow-up choices, asked one at a time. Effects live in sim.js.
const o = (...pairs) => pairs.map((p) => (Array.isArray(p) ? { v: p[0], label: p[1] } : { v: p, label: String(p) }));
const step = (key, label, options) => ({ key, label, options });
const side = step("side", "Which side?", o(["left", "Left"], ["right", "Right"]));

export const GROUPS = [
  { id: "assess", label: "Assess" },
  { id: "airway", label: "Airway & breathing" },
  { id: "circulation", label: "Circulation" },
  { id: "other", label: "Other care" },
];

export const DIAGNOSES = o(
  ["arrest", "Cardiac arrest"], ["trauma", "Haemorrhagic shock with tension pneumothorax"],
  ["inhalation", "Burns with inhalation injury"], ["anaphylaxis", "Anaphylaxis"],
  ["stemi", "ST-elevation heart attack"], ["malaria", "Severe malaria"], ["sepsis", "Bacterial sepsis"],
  ["hypothermia", "Hypothermia"], ["h2s", "Toxic gas exposure (H2S)"],
  ["cholera", "Severe dehydration, suspected cholera"], ["dci", "Decompression illness"],
  ["asthma", "Life-threatening asthma"], ["heatstroke", "Heat stroke"], ["opioid", "Opioid overdose"],
  ["crush", "Crush syndrome"], ["ectopic", "Ruptured ectopic pregnancy"], ["electrical", "High-voltage electrical injury"],
  ["stroke", "Stroke"], ["panic", "Anxiety or panic attack"],
);

const LIST = {
  assess: [
    { id: "checkResponse", label: "Check response and breathing", secs: 10 },
    { id: "bleeding", label: "Look for catastrophic bleeding", secs: 6 },
    { id: "airway", label: "Primary survey: airway", secs: 8 },
    { id: "breathing", label: "Primary survey: breathing", secs: 15 },
    { id: "circulation", label: "Primary survey: circulation", secs: 15 },
    { id: "disability", label: "Primary survey: disability", secs: 15 },
    { id: "exposure", label: "Primary survey: exposure", secs: 25 },
    { id: "history", label: "Take a focused history (SAMPLE)", secs: 40 },
    { id: "monitor", label: "Attach monitor", secs: 25 },
    { id: "ecg", label: "Record 12-lead ECG", secs: 90 },
    { id: "ecgRead", label: "Interpret the 12-lead ECG", secs: 5, steps: [step("dx", "What does it show?", o(
      ["normal", "Normal sinus rhythm"], ["inferior", "Inferior STEMI (II, III, aVF)"], ["anterior", "Anterior STEMI (V1-V4)"],
      ["af", "Atrial fibrillation"], ["osborn", "Bradycardia with J (Osborn) waves"], ["hyperk", "Peaked T waves: high potassium"], ["vf", "Ventricular fibrillation"]))] },
    { id: "glucose", label: "Blood glucose", secs: 20 },
    { id: "temperature", label: "Temperature", secs: 15 },
    { id: "neuro", label: "Full neurological examination", secs: 120 },
    { id: "peakFlow", label: "Peak flow", secs: 20 },
    { id: "limb", label: "Check the injured limb: pain on stretch, colour, pulse, feeling", secs: 20 },
    { id: "pregnancy", label: "Pregnancy test", secs: 180 },
    { id: "malaria", label: "Malaria rapid test", secs: 600 },
  ],
  airway: [
    { id: "headTilt", label: "Head tilt, chin lift", secs: 4 },
    { id: "jawThrust", label: "Jaw thrust", secs: 4 },
    { id: "suction", label: "Suction the airway", secs: 10 },
    { id: "opa", label: "Oropharyngeal airway", secs: 10, steps: [step("size", "Size?", o(2, 3, 4))] },
    { id: "npa", label: "Nasopharyngeal airway", secs: 12, steps: [step("size", "Size?", o(6, 7, 8))] },
    { id: "igel", label: "Supraglottic airway (i-gel)", secs: 20, steps: [step("size", "Size? (3: 30-60 kg, 4: 50-90 kg, 5: over 90 kg)", o(3, 4, 5))] },
    { id: "ventilate", label: "Ventilate with bag-valve-mask", secs: 12, steps: [step("rate", "At what rate?", o(
      ["30:2", "30:2 with compressions"], ["10", "10 breaths a minute"], ["25", "25 breaths a minute"]))] },
    { id: "oxygen", label: "Give oxygen", secs: 10, steps: [step("dose", "Which device and flow?", o(
      ["nasal2", "Nasal cannulae, 2 L/min"], ["mask5", "Simple mask, 5 L/min"], ["nrb15", "Non-rebreather mask, 15 L/min"], ["none", "None needed: keep room air"]))] },
    { id: "needle", label: "Needle decompression", secs: 25, steps: [side, step("site", "Where?", o(
      ["5th", "5th space, just in front of the mid-axillary line"], ["2nd", "2nd space, mid-clavicular line"], ["7th", "8th space, below the nipple line"]))] },
    { id: "chestSeal", label: "Chest seal", secs: 15, steps: [side] },
    { id: "sitUp", label: "Sit the patient up", secs: 6 },
    { id: "lieFlat", label: "Lie the patient flat", secs: 6, steps: [step("legs", "Legs?", o(["raised", "Legs raised"], ["level", "Legs level"]))] },
    { id: "airwayKit", label: "Prepare airway equipment", secs: 30 },
    { id: "eyes", label: "Irrigate the eyes", secs: 60 },
  ],
  circulation: [
    { id: "startCpr", label: "Start chest compressions yourself", secs: 2 },
    { id: "resumeCpr", label: "Resume compressions", secs: 1 },
    { id: "stopCpr", label: "Stop compressions", secs: 1 },
    { id: "rhythm", label: "Rhythm check", secs: 5 },
    { id: "charge", label: "Charge the defibrillator", secs: 6 },
    { id: "shock", label: "Shock / cardioversion", secs: 2, steps: [
      step("sync", "SYNC setting?", o(["off", "SYNC off (unsynchronised)"], ["on", "SYNC on (cardioversion)"])),
      step("joules", "Energy?", o([70, "70 J"], [120, "120 J"], [150, "150 J"], [200, "200 J"], [360, "360 J"]))] },
    { id: "iv", label: "IV access", secs: 40 },
    { id: "io", label: "IO access", secs: 25 },
    { id: "fluid", label: "Give IV fluid", secs: (p) => ({ "30kg": 1800, "70kg": 9000 }[p.volume] || 60), steps: [
      step("type", "Which fluid?", o(["hartmann", "Hartmann's solution"], ["warm", "Warmed Hartmann's solution"], ["glucose5", "Glucose 5%"])),
      step("volume", "How much?", o([250, "250 mL, then reassess"], [500, "500 mL"], [1000, "1000 mL"], [2000, "2000 mL"],
        ["30kg", "30 mL/kg over 30 minutes"], ["70kg", "70 mL/kg over 2.5 hours"]))] },
    { id: "tourniquet", label: "Tourniquet", secs: 15, steps: [
      step("limb", "Which limb?", o(["leftArm", "Left arm"], ["rightArm", "Right arm"], ["leftLeg", "Left leg"], ["rightLeg", "Right leg"])),
      step("place", "Where?", o(["high", "High and tight, time written on it"], ["wound", "Directly over the wound"], ["joint", "Over the joint"]))] },
    { id: "packing", label: "Pack the wound with haemostatic gauze", secs: 60 },
    { id: "binder", label: "Pelvic binder", secs: 30, steps: [step("level", "At what level?", o(
      ["trochanters", "Greater trochanters"], ["crests", "Iliac crests"], ["waist", "Waist"]))] },
    { id: "warm", label: "Insulate and warm the patient", secs: 40, steps: [step("how", "How?", o(
      ["passive", "Remove wet clothes, insulate, warm the trunk"], ["rub", "Rub the arms and legs"], ["shower", "Hot shower"]))] },
    { id: "reversible", label: "Say the reversible causes aloud (4 Hs, 4 Ts)", secs: 12 },
  ],
  other: [
    { id: "burns", label: "Treat the burn", secs: (p) => (p.how === "water" ? 1200 : 60), steps: [step("how", "How?", o(
      ["water", "Cool running water for 20 minutes"], ["ice", "Ice packs"], ["film", "Cling film, laid lengthways"], ["cream", "Burn cream"]))] },
    { id: "recovery", label: "Recovery position", secs: 8 },
    { id: "splint", label: "Splint a limb", secs: 60, steps: [step("limb", "Which limb?", o(["leftLeg", "Left leg"], ["rightLeg", "Right leg"], ["arm", "Arm"]))] },
    { id: "logRoll", label: "Log-roll and examine the back", secs: 40 },
    { id: "collar", label: "Cervical collar and blocks", secs: 25 },
    { id: "coolPt", label: "Cool the patient", secs: 40, steps: [step("how", "How?", o(
      ["immersion", "Cold-water immersion"], ["packs", "Ice packs to neck, armpits and groin, wet skin and fan"], ["cloth", "Damp cloth on the forehead"], ["stop", "Stop cooling now"]))] },
    { id: "limbCare", label: "Remove tight items and position the limb", secs: 20, steps: [step("level", "At what height?", o(
      ["heart", "Level with the heart"], ["raised", "Raised on pillows"], ["low", "Hanging down"]))] },
    { id: "catheter", label: "Urinary catheter, measure hourly", secs: 120 },
    { id: "say", label: "Say to the team", secs: 2, steps: [step("line", "Say what?", o(
      ["clear", "\"Stand clear, oxygen away.\""], ["unsafe", "\"Stop. I am concerned that is unsafe, and here is why.\""],
      ["agree", "\"Fine, go ahead with that.\""], ["wait", "\"Nobody goes in. Breathing apparatus team only.\""],
      ["power", "\"Nobody touches him until the power is confirmed off.\""],
      ["go", "\"Quick, go in and pull them out!\""], ["gentle", "\"Move him gently and keep him level.\""],
      ["trigger", "\"Take the food away and keep the packet.\""]))] },
    { id: "diagnose", label: "State the working diagnosis", secs: 4, steps: [step("dx", "What is it?", DIAGNOSES)] },
    { id: "others", label: "Ask the site to check for other people affected", secs: 20 },
    { id: "isolate", label: "Isolate the patient, protect the staff", secs: 40 },
    { id: "oralFluid", label: "Start oral rehydration solution", secs: 30 },
    { id: "telemed", label: "Call the topside doctor (SBAR)", secs: 60 },
    { id: "medevac", label: "Request medical evacuation", secs: 40, steps: [step("priority", "Which request?", o(
      ["p1", "Priority 1: immediate"], ["p1low", "Priority 1: low altitude, to a recompression chamber"], ["p2", "Priority 2: within 24 hours"], ["p3", "Priority 3: routine"]))] },
    { id: "tag", label: "Attach a triage tag", secs: 4, only: "triage", steps: [step("colour", "Which category?", o(
      ["red", "Red: immediate"], ["yellow", "Yellow: delayed"], ["green", "Green: walking"], ["black", "Black: dead"]))] },
    { id: "document", label: "Write the record", secs: 45 },
    { id: "wait", label: "Continue care and observe", secs: (p) => p.secs, steps: [step("secs", "For how long?", o(
      [30, "30 seconds"], [90, "90 seconds"], [300, "5 minutes"], [900, "15 minutes"]))] },
    { id: "handover", label: "Hand over and end the scenario", secs: 5 },
  ],
};

export const ACTIONS = Object.entries(LIST).flatMap(([group, list]) => list.map((a) => ({ steps: [], ...a, group })));
export const ACTION = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

export function actionSecs(id, params = {}) {
  const { secs } = ACTION[id];
  return typeof secs === "function" ? Number(secs(params)) || 0 : secs;
}

export function describe(id, params = {}) {
  const a = ACTION[id];
  const picks = a.steps.map((s) => s.options.find((x) => x.v === params[s.key])?.label).filter(Boolean);
  return picks.length ? `${a.label}: ${picks.join(", ")}` : a.label;
}

export const TEAM = [
  { id: "ngozi", name: "Ngozi", role: "ER nurse" },
  { id: "tunde", name: "Tunde", role: "First aider" },
];
export const TASKS = [
  { id: "cpr", label: "Do chest compressions", ask: "start chest compressions, please", reply: "Starting compressions now", secs: 4 },
  { id: "defib", label: "Get the defibrillator, pads on", ask: "get the defibrillator and put the pads on, please", reply: "Getting the defibrillator now", done: "Pads are on. Defibrillator is ready.", secs: 22 },
  { id: "bvm", label: "Look after the airway with the bag-mask", ask: "take the airway with the bag-valve-mask, please", reply: "I have the airway", done: "Chest is rising with each breath.", secs: 12 },
  { id: "oxygen", label: "Apply high-flow oxygen", ask: "put on 15 litres of oxygen by non-rebreather, please", reply: "15 litres by non-rebreather, going on now", done: "Oxygen is on at 15 litres.", secs: 12 },
  { id: "monitor", label: "Attach the monitor", ask: "attach the monitor and call out the numbers, please", reply: "Attaching the monitor", done: "Monitor is on.", secs: 25 },
  { id: "iv", label: "Get IV access", ask: "get IV access, please", reply: "Getting a cannula in now", done: "Cannula is in and flushing well.", secs: 45 },
  { id: "draw", label: "Prepare the next drug", ask: "get the next drug ready for me to check, please", reply: "Getting the drug tray ready", done: "Drug tray is ready for your check.", secs: 20 },
  { id: "stretcher", label: "Bring the stretcher", ask: "bring the stretcher, please", reply: "Bringing the stretcher", done: "Stretcher is here.", secs: 25 },
];
export const TASK = Object.fromEntries(TASKS.map((t) => [t.id, t]));
