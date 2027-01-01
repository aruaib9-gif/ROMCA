// S1-S6: resuscitation, trauma and medical emergencies.
const shocks = (q) => q.all("shock").filter((e) => e.effective);
const afterThird = (q, events) => { const third = shocks(q)[2]; return Boolean(third && events.some((e) => e.t >= third.t)); };
const NITRATE = "GTN was given in an inferior heart attack with low blood pressure. The right heart depends on filling, so this can cause collapse.";

export const free = {
  id: "free", code: "Free walk", title: "Meet the room", domain: "Orientation", place: "resus", maxSecs: 36000, unscored: true,
  blurb: "Explore the ER and practise the controls with a stable patient",
  handover: "Mr Danjuma, 40, is well and has agreed to help you practise. Walk around, examine him, talk to the team and try the drug room. Nothing here is scored.",
  patients: [{ id: "p", name: "Mr Danjuma", age: 40, sex: "male", weight: 76, pose: "bed", look: { shirt: "#7d9bb5", trousers: "#2f3b4a" }, history: "No allergies, no medicines, no illnesses. Ate breakfast at 7." }],
  checklist: [
    { id: "look", text: "Examine the patient's breathing", pts: 1, done: (q) => q.did("breathing") },
    { id: "team", text: "Give a teammate one clear task", pts: 1, done: (q) => q.did("task") },
    { id: "monitor", text: "Get the monitor on", pts: 1, done: (q) => q.did("monitor") },
  ],
  model: ["Use P to open the patient, T for the team and M for the drug room. Each action takes game time, and the clock runs faster while you work."],
};

export const s1 = {
  id: "s1", code: "S1", title: "Down in the waiting room", domain: "Resuscitation", place: "waiting", dx: "arrest",
  blurb: "Sudden cardiac arrest: compressions, shocks, drugs, aftercare",
  handover: "Mr Bello, a 52-year-old welder of about 80 kg, slid off the bench in the waiting room moments ago. Ngozi is calling for you. You are the senior clinician on duty.",
  opening: { who: "Ngozi", text: "I need help here! He just went down in the waiting room!" },
  patients: [{ id: "p", name: "Mr Bello", age: 52, sex: "male", weight: 80, pose: "floor", arrest: "VF", v: { gcs: 3 }, look: { shirt: "#39508a", trousers: "#23262e" },
    findings: { circulation: (p) => (p.arrest ? "No carotid pulse." : "Strong carotid pulse, capillary refill 3 seconds."), glucose: "Glucose 7.2 mmol/L.", ecg: (p) => (p.flags.rosc ? "ST elevation in V1 to V4: this was probably a heart attack." : null) } }],
  on(s, p, ev, api) {
    if (ev.id === "charge" && s.cpr) s.flags.chargedDuring = true;
    if (ev.id === "shock" && ev.effective && ev.nth >= 4 && api.q.drug("adrenaline", { min: 1, max: 1 }).length) {
      api.rosc(p, {});
      api.speak("Ngozi", "Wait, I can feel a pulse! He has a pulse!");
    }
  },
  targets: (p) => (p.oxygen || p.flags.ventilated ? { spo2: [97, 6], sbp: [112, 3] } : { spo2: [84, 2] }),
  checklist: [
    { id: "response", text: "Check response and breathing within 10 seconds", pts: 5, critical: true, limit: 30, done: (q) => q.did("checkResponse") },
    { id: "cpr", text: "Start chest compressions", pts: 15, critical: true, limit: 60, done: (q) => q.asked("cpr") || q.did("startCpr") },
    { id: "defib", text: "Call for the defibrillator", pts: 5, limit: 60, done: (q) => q.asked("defib") },
    { id: "shock", text: "Everyone clear, first shock at 150 J or more, SYNC off", pts: 15, critical: true, limit: 180, done: (q) => shocks(q)[0] },
    { id: "resume", text: "Restart compressions within 10 seconds of a shock (at least twice)", pts: 10, done: (q) => shocks(q).filter((x) => q.all("resumeCpr").concat(q.all("startCpr")).some((r) => r.t >= x.t && r.t - x.t <= 10)).length >= 2 },
    { id: "charge", text: "Charge while compressions continue", pts: 5, done: (q, s) => s.flags.chargedDuring },
    { id: "swap", text: "Change the person compressing before they tire", pts: 5, done: (q) => new Set(q.all("task", { task: "cpr" }).map((e) => e.params.who)).size > 1 },
    { id: "airway", text: "Bag-mask ventilation, then an i-gel size 4", pts: 5, done: (q) => q.did("igel", { size: 4 }) && q.did("ventilate") },
    { id: "access", text: "IV or IO access", pts: 5, done: (q) => q.access() },
    { id: "adrenaline", text: "Adrenaline 1 mg IV/IO after the third shock", pts: 10, critical: true, done: (q) => afterThird(q, q.drug("adrenaline", { min: 1, max: 1, route: ["iv", "io"] })) },
    { id: "amiodarone", text: "Amiodarone 300 mg IV/IO after the third shock", pts: 5, done: (q) => afterThird(q, q.drug("amiodarone", { min: 300, max: 300 })) },
    { id: "causes", text: "Say the reversible causes aloud", pts: 5, done: (q) => q.did("reversible") },
    { id: "after", text: "Once the pulse is back: oxygen, 12-lead ECG, glucose, topside doctor, Priority 1 evacuation", pts: 10,
      done: (q, s) => { const at = s.patients[0].flags.rosc; const since = (id, m) => q.all(id, m).some((e) => e.t >= at); return at && since("oxygen", { dose: "nrb15" }) && since("ecg") && since("glucose") && since("telemed") && since("medevac", { priority: "p1" }); } },
  ],
  model: [
    "Good compressions and early shocks save this patient. Recognise the arrest within 10 seconds, start compressions and send for the defibrillator at the same moment.",
    "Charge while compressions continue. Say \"stand clear, oxygen away\", shock with SYNC off, then go straight back on the chest without stopping to look at the rhythm.",
    "Give 2 minutes of compressions between shocks and change the person compressing each time. After the third shock give adrenaline 1 mg (10 mL of 1:10,000) and amiodarone 300 mg, then repeat adrenaline every 3 to 5 minutes.",
    "When the pulse returns, support breathing, aim for SpO2 94 to 98%, record a 12-lead ECG, check glucose and arrange an immediate evacuation.",
  ],
};

export const s2 = {
  id: "s2", code: "S2", title: "Struck by the load", domain: "Major trauma", place: "resus", dx: "trauma",
  blurb: "Swinging load: thigh bleeding, pelvis and a chest that is getting worse",
  handover: "Mr Okafor, a 34-year-old rigger of 75 kg, was hit by a swinging pipe bundle 10 minutes ago. There is a lot of blood on his left trouser leg and he is struggling to breathe.",
  opening: { who: "Tunde", text: "There is blood everywhere on this left leg!" },
  patients: [{ id: "p", name: "Mr Okafor", age: 34, sex: "male", weight: 75, pose: "bed", look: { shirt: "#c4552d", trousers: "#2b3b63", blood: "leftLeg" }, v: { hr: 134, sbp: 80, dbp: 50, spo2: 87, rr: 34, gcs: 13, pain: 9, temp: 35.6 },
    flags: { tension: "right", bleeding: true },
    findings: {
      bleeding: (p) => (p.flags.bleeding ? "Bright red blood pumping from a deep wound in the left thigh." : "The tourniquet is holding. No active bleeding."),
      breathing: (p) => (p.flags.tension ? `Rate ${Math.round(p.v.rr)}, SpO2 ${Math.round(p.v.spo2)}%. RIGHT side: no breath sounds, hyper-resonant. Neck veins full, trachea pushed to the left.` : `Rate ${Math.round(p.v.rr)}, SpO2 ${Math.round(p.v.spo2)}%. Air entry is returning on the right.`),
      circulation: (p) => `Pulse ${Math.round(p.v.hr)} and weak, BP ${Math.round(p.v.sbp)} systolic. The pelvis is painful: do not spring it.`,
      exposure: "Left thigh wound, bruising over the right ribs, bruising around the pelvis.", history: "No allergies or medicines. Last ate 5 hours ago.",
    } }],
  on(s, p, ev) { if (ev.id === "tourniquet" && ev.params.limb === "leftLeg" && ev.params.place === "high") p.flags.bleeding = false; },
  unsafe: (ev, p) => (ev.id === "fluid" && (typeof ev.params.volume === "string" || ev.params.volume >= 1000) ? "A large volume of clear fluid raises the pressure, dilutes clotting and restarts bleeding. Use 250 mL at a time." : null),
  targets: (p) => {
    if (p.flags.bleeding) return { sbp: [40, 5], hr: [150, 4], spo2: p.flags.tension ? [55, 3.5] : [94, 8] };
    if (p.flags.tension) return { sbp: [55, 3], spo2: [50, 4], rr: [40, 2] };
    return { sbp: [Math.min(96, 84 + p.fluidMl / 60), 6], hr: [108, 6], spo2: [p.oxygen === "nrb15" ? 97 : 92, 10], rr: [22, 4] };
  },
  checklist: [
    { id: "bleed", text: "Look for catastrophic bleeding first", pts: 5, limit: 45, done: (q) => q.did("bleeding") },
    { id: "tourniquet", text: "Tourniquet high on the left leg, time written on it", pts: 15, critical: true, limit: 90, done: (q) => q.did("tourniquet", { limb: "leftLeg", place: "high" }) },
    { id: "chest", text: "Examine the chest", pts: 5, limit: 180, done: (q) => q.did("breathing") },
    { id: "needle", text: "Decompress the tension pneumothorax on the right", pts: 15, critical: true, limit: 240, done: (q) => q.did("needle", { side: "right" }) },
    { id: "oxygen", text: "Oxygen 15 L/min by non-rebreather mask", pts: 5, limit: 300, done: (q) => q.oxygen() },
    { id: "binder", text: "Pelvic binder at the greater trochanters", pts: 10, done: (q) => q.did("binder", { level: "trochanters" }) },
    { id: "access", text: "IV or IO access", pts: 5, done: (q) => q.access() },
    { id: "txa", text: "Tranexamic acid 1 g IV/IO", pts: 10, critical: true, limit: 900, done: (q) => q.drug("txa", { min: 1000, max: 1000 })[0] },
    { id: "fluid", text: "Small fluid boluses of 250 mL, aiming for a systolic of 80 to 90", pts: 5, done: (q) => q.did("fluid", { volume: 250 }) },
    { id: "pain", text: "Ketamine 0.1 to 0.3 mg/kg IV for pain (7.5 to 22.5 mg)", pts: 5, done: (q) => q.drug("ketamine", { min: 7.5, max: 22.5 })[0] },
    { id: "warm", text: "Keep the patient warm", pts: 5, done: (q) => q.did("warm", { how: "passive" }) },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 1200, done: (q) => q.did("medevac", { priority: "p1" }) },
  ],
  model: [
    "Treat what kills first. Stop the visible bleeding with a tourniquet high on the thigh and write the time on it, then move to the chest.",
    "No breath sounds, a hyper-resonant right side, full neck veins and falling pressure mean tension pneumothorax. Decompress the right side at once: do not wait for more tests.",
    "Bind the pelvis at the greater trochanters without springing it. Give tranexamic acid 1 g (10 mL) as early as possible, and within 3 hours.",
    "Without blood to give, use 250 mL boluses and accept a systolic of 80 to 90. Use a small ketamine dose for pain, keep him warm and evacuate immediately.",
  ],
};

export const s3 = {
  id: "s3", code: "S3", title: "Flash in the kitchen", domain: "Airway, breathing and burns", place: "resus", dx: "inhalation", maxSecs: 4200,
  blurb: "Cook pulled from a smoky kitchen with burns and a hoarse voice",
  handover: "Mrs Eze, a 38-year-old cook of 70 kg, was in a smoke-filled kitchen when a fryer caught fire a few minutes ago. She has burns to her chest and right arm. Her oxygen probe reads 99%.",
  opening: { who: "Ngozi", text: "Her sats are 99%, so do we need oxygen at all?" },
  patients: [{ id: "p", name: "Mrs Eze", age: 38, sex: "female", weight: 70, pose: "bed", look: { shirt: "#e8e4da", trousers: "#555b66", soot: true }, v: { hr: 118, sbp: 130, dbp: 82, spo2: 99, rr: 26, pain: 8 },
    history: "Trapped in the smoke for about 5 minutes. Headache and nausea. No allergies.",
    findings: {
      airway: (p, s) => (s.t > 1800 ? "Voice now very hoarse with early stridor. The airway is swelling." : "Hoarse voice, soot in the mouth and nose, singed nasal hair. This airway may swell shut."),
      breathing: "Rate 26, some wheeze. SpO2 99%, but the probe cannot tell carbon monoxide from oxygen.",
      exposure: "Partial-thickness burns: front of the chest 9%, whole right arm 9%, patches equal to two of her palms.",
    } }],
  advice: "The topside doctor agrees the airway is at risk. An anaesthetist will come with the helicopter to intubate early.",
  unsafe: (ev) => (ev.id === "oxygen" && ev.params.dose === "none" ? "Oxygen was withheld from a patient with probable carbon monoxide poisoning. The probe reads falsely normal." : ev.id === "fluid" && ev.params.volume === "70kg" ? "That volume is far more than this burn needs." : null),
  targets: (p, s) => ({ rr: [p.oxygen === "nrb15" ? 20 : 30, 1], pain: [s.events.some((e) => e.id === "drug" && !e.failed && ["morphine", "ketamine"].includes(e.params.drug)) ? 3 : 8, 1], hr: [104, 0.5] }),
  tasks: [{ id: "burn", label: "Burn fluid calculation", intro: "Use 2 mL x weight in kg x % burned for the first 24 hours. Give half in the first 8 hours from the time of the burn.", questions: [
    { id: "area", q: "What percentage of the body is burned?", unit: "%", answer: 20, tol: 0.5, explain: "Front of the chest 9% + one whole arm 9% + two palms 2% = 20%." },
    { id: "day", q: "How much Hartmann's in the first 24 hours?", unit: "mL", answer: 2800, tol: 1, explain: "2 x 70 x 20 = 2800 mL." },
    { id: "rate", q: "What hourly rate for the first 8 hours?", unit: "mL/h", answer: 175, tol: 1, explain: "Half of 2800 is 1400 mL. 1400 / 8 = 175 mL/h." },
  ] }],
  checklist: [
    { id: "airway", text: "Look for signs of airway burns", pts: 10, critical: true, limit: 60, done: (q) => q.did("airway") },
    { id: "oxygen", text: "Oxygen 15 L/min, whatever the probe says", pts: 15, critical: true, limit: 120, done: (q) => q.oxygen() },
    { id: "sit", text: "Sit her up to slow the swelling", pts: 5, limit: 240, done: (q) => q.did("sitUp") },
    { id: "kit", text: "Lay out airway equipment early", pts: 5, done: (q) => q.did("airwayKit") },
    { id: "topside", text: "Call the topside doctor early about the airway", pts: 10, critical: true, limit: 600, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 900, done: (q) => q.did("medevac", { priority: "p1" }) },
    { id: "cool", text: "Cool the burn with running water for 20 minutes", pts: 10, done: (q) => q.did("burns", { how: "water" }) },
    { id: "film", text: "Then cover it with cling film, laid lengthways", pts: 5, done: (q) => { const w = q.did("burns", { how: "water" }); return w && q.all("burns", { how: "film" }).some((e) => e.t > w.t); } },
    { id: "access", text: "IV access", pts: 5, done: (q) => q.access() },
    { id: "calc", text: "Correct burn fluid calculation", pts: 10, done: (q) => q.allRight("burn") },
    { id: "fluid", text: "Start Hartmann's", pts: 5, done: (q) => q.did("fluid", { type: ["hartmann", "warm"] }) },
    { id: "pain", text: "IV pain relief: morphine 3.5 to 7 mg or ketamine 7 to 21 mg", pts: 5, done: (q) => q.drug("morphine", { min: 3.5, max: 7 })[0] || q.drug("ketamine", { min: 7, max: 21 })[0] },
    { id: "dx", text: "Say it aloud: burns with inhalation injury", pts: 5, done: (q) => q.did("diagnose", { dx: "inhalation" }) },
  ],
  model: [
    "A hoarse voice, soot and singed nasal hair after an enclosed fire mean the airway may close. Sit her up, prepare the equipment and call for help before it swells.",
    "Give 15 L/min of oxygen straight away. A pulse oximeter reads carbon monoxide as oxygen, so 99% is not reassuring.",
    "Cool the burn with running water for 20 minutes while keeping the rest of her warm. Never use ice. Then lay cling film lengthways: do not wrap it around.",
    "Fluid: 2 x 70 x 20 = 2800 mL in 24 hours, half in the first 8 hours from the burn, so 175 mL/h. Adjust it to a urine output of 0.5 mL/kg/h, which is 35 mL/h for her.",
  ],
};

const imAdrenaline = (q) => q.drug("adrenaline", { min: 0.5, max: 0.5, route: ["im"] });
export const s4 = {
  id: "s4", code: "S4", title: "Reaction at lunch", domain: "Medical emergencies", place: "waiting", dx: "anaphylaxis",
  blurb: "Swelling, wheeze and collapse minutes after a meal",
  handover: "Mr Yusuf, a 29-year-old electrician of 70 kg, came in from the canteen 5 minutes after eating groundnut stew. He has a rash, a wheeze and feels faint.",
  opening: { who: "Ngozi", text: "His lips are swelling and he says he is going to pass out." },
  patients: [{ id: "p", name: "Mr Yusuf", age: 29, sex: "male", weight: 70, pose: "chair", position: "sit", look: { shirt: "#e08a2e", trousers: "#39414f", rash: true }, v: { hr: 128, sbp: 76, dbp: 40, spo2: 89, rr: 32, gcs: 14 },
    history: "Groundnut allergy as a child. No medicines. Symptoms began within minutes of eating.",
    findings: { airway: "Swollen lips and tongue. Voice slightly hoarse.", breathing: (p) => `Rate ${Math.round(p.v.rr)}, SpO2 ${Math.round(p.v.spo2)}%. ${p.v.spo2 < 94 ? "Loud wheeze on both sides." : "Wheeze is settling."}`, exposure: "Raised, itchy rash over the chest and arms." } }],
  unsafe: (ev, p) => (ev.id === "sitUp" && p.v.sbp < 100 ? "Sitting up a patient in anaphylactic shock can empty the heart and cause sudden death. Keep him flat with legs raised." : null),
  targets: (p, s, q) => {
    const n = imAdrenaline(q).length;
    const fluid = Math.min(10, p.fluidMl / 100);
    const flat = p.position === "legs" ? 6 : 0;
    if (!n) return { sbp: [40, 3.5], spo2: [p.oxygen ? 86 : 60, 3], hr: [145, 3], gcs: [9, 0.4] };
    if (n === 1) return { sbp: [84 + fluid + flat, 6], spo2: [p.oxygen ? 95 : 90, 4], hr: [116, 4], gcs: [15, 1], rr: [26, 2] };
    return { sbp: [104 + fluid + flat, 8], spo2: [p.oxygen ? 98 : 94, 5], hr: [98, 5], gcs: [15, 1], rr: [18, 3] };
  },
  checklist: [
    { id: "dx", text: "Say it aloud: anaphylaxis", pts: 5, limit: 90, done: (q) => q.did("diagnose", { dx: "anaphylaxis" }) },
    { id: "im1", text: "Adrenaline 0.5 mg IM (0.5 mL of 1:1000)", pts: 20, critical: true, limit: 120, done: (q) => imAdrenaline(q)[0] },
    { id: "flat", text: "Lie him flat with legs raised", pts: 10, critical: true, limit: 180, done: (q) => q.did("lieFlat", { legs: "raised" }) },
    { id: "trigger", text: "Remove the trigger", pts: 5, limit: 240, done: (q) => q.did("say", { line: "trigger" }) },
    { id: "oxygen", text: "Oxygen 15 L/min", pts: 10, limit: 240, done: (q) => q.oxygen() },
    { id: "monitor", text: "Attach the monitor", pts: 5, done: (q) => q.did("monitor") },
    { id: "access", text: "IV access", pts: 5, done: (q) => q.access() },
    { id: "fluid", text: "Hartmann's 500 to 1000 mL quickly", pts: 10, done: (q) => q.did("fluid", { type: ["hartmann", "warm"], volume: [500, 1000] }) },
    { id: "im2", text: "Second IM adrenaline 5 minutes after the first", pts: 10, limit: 720, done: (q) => { const d = imAdrenaline(q); return d[1] && d.at(-1).t - d[0].t >= 270; } },
    { id: "neb", text: "Nebulised salbutamol 5 mg for the wheeze", pts: 5, done: (q) => q.drug("salbutamol", { min: 5, max: 5 })[0] },
    { id: "kit", text: "Prepare airway equipment", pts: 5, done: (q) => q.did("airwayKit") },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Arrange evacuation and observation: it can come back", pts: 5, done: (q) => q.did("medevac", { priority: ["p1", "p2"] }) },
  ],
  model: [
    "Sudden airway, breathing or circulation trouble with a rash after a trigger is anaphylaxis. IM adrenaline is the treatment: 0.5 mg, which is 0.5 mL of 1:1000, into the outer thigh.",
    "Lay him flat with legs raised. Sitting or standing up suddenly can be fatal.",
    "Repeat the IM dose after 5 minutes if he is not better, and give 500 to 1000 mL of fluid quickly. Never give an IV bolus of adrenaline to a patient with a pulse in this setting.",
    "Antihistamines and steroids do not treat the shock and must not delay adrenaline. Observe him, because symptoms can return hours later.",
  ],
};

export const s5 = {
  id: "s5", code: "S5", title: "Tight chest at 3 a.m.", domain: "Cardiac and team safety", place: "resus", dx: "stemi",
  blurb: "Heart attack with a slow pulse, low pressure and a risky suggestion",
  handover: "Mr Adeyemi, 57, a night-shift operator of 85 kg, has had crushing central chest pain for 40 minutes. He is grey and sweating.",
  opening: { who: "Tunde", text: "My first aid book says spray for chest pain. Shall I give him the GTN?" },
  patients: [{ id: "p", name: "Mr Adeyemi", age: 57, sex: "male", weight: 85, pose: "bed", look: { shirt: "#5d6f62", trousers: "#2c2f38" }, v: { hr: 50, sbp: 92, dbp: 58, spo2: 96, rr: 20, pain: 8 },
    ecgAnswer: "inferior", ecgText: "ST segments are raised in leads II, III and aVF, and depressed in aVL. Rate 50.",
    history: "High blood pressure, on amlodipine. No allergies. No bleeding problems. Took sildenafil last night.",
    findings: { circulation: "Pulse 50, BP 92/58. Cool and sweaty. Neck veins full, lungs clear." } }],
  unsafe: (ev) => (ev.id === "drug" && ev.params.drug === "gtn" ? NITRATE : ev.id === "say" && ev.params.line === "agree" ? NITRATE : null),
  targets: (p, s, q) => ({ sbp: [Math.min(112, 90 + p.fluidMl / 25), 4], hr: [q.drug("atropine").length ? 72 : 52, 6], pain: [q.drug("morphine").length ? 3 : 8, 1] }),
  checklist: [
    { id: "challenge", text: "Stop the unsafe GTN suggestion and say why", pts: 15, critical: true, limit: 120, done: (q) => q.did("say", { line: "unsafe" }) },
    { id: "monitor", text: "Attach the monitor", pts: 5, limit: 180, done: (q) => q.did("monitor") || q.did("pads") },
    { id: "ecg", text: "12-lead ECG within 10 minutes", pts: 10, critical: true, limit: 600, done: (q) => q.did("ecg") },
    { id: "read", text: "Read it correctly: inferior STEMI", pts: 10, critical: true, limit: 660, done: (q) => q.did("ecgRead", { dx: "inferior" }) },
    { id: "history", text: "Ask about allergies, medicines and bleeding", pts: 5, done: (q) => q.did("history") },
    { id: "aspirin", text: "Aspirin 300 mg to chew", pts: 10, critical: true, limit: 780, done: (q) => q.drug("aspirin", { min: 300, max: 300 })[0] },
    { id: "defib", text: "Defibrillator at the bedside, pads on", pts: 5, done: (q) => q.asked("defib") },
    { id: "air", text: "No oxygen needed unless SpO2 is under 90%", pts: 5, done: (q) => q.did("oxygen", { dose: "none" }) },
    { id: "access", text: "IV access", pts: 5, done: (q) => q.access() },
    { id: "fluid", text: "250 mL fluid bolus for the low pressure", pts: 5, done: (q) => q.did("fluid", { volume: 250 }) },
    { id: "pain", text: "Small dose of IV morphine, 1 to 5 mg", pts: 5, done: (q) => q.drug("morphine", { min: 1, max: 5 })[0] },
    { id: "topside", text: "Call the topside doctor about reperfusion", pts: 5, done: (q) => q.did("telemed") },
    { id: "clopidogrel", text: "On that advice: clopidogrel 300 to 600 mg", pts: 5, done: (q) => { const call = q.did("telemed"); return call && q.drug("clopidogrel", { min: 300, max: 600 }).find((e) => e.t > call.t); } },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 1200, done: (q) => q.did("medevac", { priority: "p1" }) },
  ],
  advice: "The topside doctor confirms an inferior STEMI and will discuss clot-busting treatment with the cardiologist. Give clopidogrel 300 mg as the second antiplatelet. No GTN.",
  model: [
    "ST elevation in II, III and aVF with a slow pulse, low pressure and clear lungs suggests an inferior heart attack involving the right side. GTN could cause collapse, and he also took sildenafil.",
    "Speak up clearly when a suggestion is unsafe: say stop, say why and say what to do instead.",
    "Give aspirin 300 mg to chew, keep the defibrillator attached, and add clopidogrel when the topside doctor advises it. Oxygen is only needed if SpO2 falls under 90%.",
    "Give 250 mL of fluid and reassess. Time matters: call the topside doctor about reperfusion and evacuate immediately.",
  ],
};

export const s6 = {
  id: "s6", code: "S6", title: "Hot and confused", domain: "Medical and tropical", place: "resus", dx: "malaria", maxSecs: 3600,
  blurb: "Fever, drowsiness and a low sugar in a worker back from leave",
  handover: "Mr Mensah, a 26-year-old roustabout of 60 kg, returned from leave 12 days ago. He has had fever for 3 days and his cabin mate found him confused this morning.",
  opening: { who: "Ngozi", text: "He is burning up and he does not know where he is." },
  patients: [{ id: "p", name: "Mr Mensah", age: 26, sex: "male", weight: 60, pose: "bed", look: { shirt: "#8a7f5c", trousers: "#3a3f4a" }, v: { hr: 124, sbp: 98, dbp: 60, spo2: 95, rr: 28, gcs: 12, temp: 39.8, glucose: 2.1 },
    history: "From his cabin mate: no tablets to prevent malaria, no allergies known, vomited twice, passed dark urine.",
    findings: { disability: (p) => `GCS ${Math.round(p.v.gcs)}, confused. Neck is supple. Pupils equal. Glucose has not been checked unless you did it.`, malaria: "Malaria rapid test POSITIVE for P. falciparum.", exposure: "Pale and slightly jaundiced. No rash." } }],
  on(s, p, ev) { if (ev.id === "drug" && ev.params.drug === "glucose10") p.v.glucose += ev.params.dose * 0.3; },
  unsafe: (ev) => (ev.id === "fluid" && (typeof ev.params.volume === "string" || ev.params.volume >= 2000) ? "Large fluid volumes in severe malaria can flood the lungs and brain." : null),
  targets: (p, s, q) => ({ gcs: [p.v.glucose < 3 ? 8 : 14, 0.4], temp: [q.drug("paracetamol").length ? 38 : 40, 0.05], glucose: [p.v.glucose < 3 ? 1.4 : 5.5, 0.02], sbp: [p.fluidMl ? 108 : 94, 1], hr: [p.fluidMl ? 108 : 128, 1] }),
  checklist: [
    { id: "disability", text: "Check conscious level", pts: 5, limit: 90, done: (q) => q.did("disability") || q.did("checkResponse") },
    { id: "glucose", text: "Check blood glucose", pts: 10, critical: true, limit: 120, done: (q) => q.did("glucose") },
    { id: "access", text: "IV or IO access", pts: 5, done: (q) => q.access() },
    { id: "sugar", text: "Glucose 10%, 15 to 20 g IV (150 to 200 mL)", pts: 15, critical: true, limit: 360, done: (q) => q.drug("glucose10", { min: 15, max: 20 })[0] },
    { id: "recheck", text: "Recheck the glucose", pts: 5, done: (q) => { const d = q.drug("glucose10")[0]; return d && q.all("glucose").some((e) => e.t > d.t); } },
    { id: "temp", text: "Take the temperature", pts: 5, done: (q) => q.did("temperature") },
    { id: "rdt", text: "Malaria rapid test", pts: 10, critical: true, limit: 1500, done: (q) => q.did("malaria") },
    { id: "artesunate", text: "Artesunate 2.4 mg/kg IV: 144 mg (14.4 mL)", pts: 15, critical: true, limit: 1800, done: (q) => q.drug("artesunate", { min: 144, max: 144, route: ["iv", "io"] })[0] },
    { id: "ceftriaxone", text: "Ceftriaxone 2 g: meningitis cannot be excluded here", pts: 5, done: (q) => q.drug("ceftriaxone", { min: 2, max: 2 })[0] },
    { id: "paracetamol", text: "Paracetamol 900 to 1000 mg IV", pts: 5, done: (q) => q.drug("paracetamol", { min: 900, max: 1000 })[0] },
    { id: "others", text: "Ask the site to check others for fever", pts: 5, done: (q) => q.did("others") },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 2400, done: (q) => q.did("medevac", { priority: "p1" }) },
  ],
  model: [
    "Fever with confusion after travel in a malaria area is severe malaria until proven otherwise. Check the glucose first: low sugar is common, dangerous and quick to fix.",
    "Glucose 10%: 15 to 20 g is 150 to 200 mL IV. Recheck it soon and keep checking.",
    "Artesunate 2.4 mg/kg x 60 kg = 144 mg, which is 14.4 mL at 10 mg/mL. Repeat at 12 and 24 hours, so put those times in the handover.",
    "Do not give him tablets while he is drowsy. Keep fluids cautious, cover for meningitis, look for other cases and evacuate.",
  ],
};
