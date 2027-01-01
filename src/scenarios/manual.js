// S15-S20: built from worked cases in the ROMCA Training Manual. The reference
// above each case is where its doses, limits and steps come from.
const r = Math.round;
const p1 = (q) => q.did("medevac", { priority: "p1" });
const neb = (q) => q.drug("salbutamol", { min: 5, max: 5, route: ["neb"] });

// Vol 3, 3.2 and Case 3.2
export const s15 = {
  id: "s15", code: "S15", title: "Wheezing welder", domain: "Airway and breathing", place: "resus", dx: "asthma", maxSecs: 2400,
  blurb: "An asthmatic who cannot finish a sentence after working in fumes",
  handover: "Mr Balogun, a 30-year-old welder of 70 kg with known asthma, became breathless while working in fumes. His own inhaler has not helped.",
  opening: { who: "Ngozi", text: "He can only manage one or two words at a time." },
  patients: [{ id: "p", name: "Mr Balogun", age: 30, sex: "male", weight: 70, pose: "bed", look: { shirt: "#4a5a68", trousers: "#2b3440" }, v: { hr: 120, sbp: 132, dbp: 82, spo2: 91, rr: 30 },
    history: "Asthma since childhood. Uses a salbutamol inhaler. No allergies. Was welding in a poorly ventilated space.",
    findings: {
      airway: "Clear, but he is too breathless to finish a sentence.",
      breathing: (p) => `Rate ${r(p.v.rr)}, SpO2 ${r(p.v.spo2)}%. ${p.v.spo2 < 94 ? "Loud wheeze on both sides, using his neck muscles." : "Wheeze is easing and air entry is better."}`,
      peakFlow: (p) => (p.v.rr > 25 ? "Peak flow 30% of his best." : "Peak flow 55% of his best, and rising."),
    } }],
  unsafe: (ev) => (ev.id === "ventilate" && ev.params.rate === "25" ? "Fast bagging in asthma traps air in the chest. Use a slow rate with a long time to breathe out." : null),
  targets: (p, s, q) => {
    const n = Math.min(2, neb(q).length) + (q.drug("ipratropium").length ? 1 : 0) + (q.drug("magnesium").length ? 1 : 0);
    if (!n) return { spo2: [p.oxygen ? 88 : 40, p.oxygen ? 1 : 2], hr: [138, 1.5], rr: [36, 1] };
    return { spo2: [(p.oxygen ? 92 : 89) + n, 2], hr: [122 - n * 4, 2], rr: [30 - n * 2.5, 1.5] };
  },
  advice: "The topside doctor agrees this is life-threatening asthma and wants him out on the first aircraft. Watch for tiring.",
  checklist: [
    { id: "sit", text: "Sit him up", pts: 5, limit: 60, done: (q) => q.did("sitUp") },
    { id: "oxygen", text: "Give oxygen, aiming for SpO2 94 to 98%", pts: 10, critical: true, limit: 120, done: (q) => q.did("oxygen", { dose: ["mask5", "nrb15"] }) },
    { id: "neb1", text: "Salbutamol 5 mg nebulised", pts: 15, critical: true, limit: 240, done: (q) => neb(q)[0] },
    { id: "ipratropium", text: "Ipratropium 500 micrograms nebulised", pts: 10, limit: 420, done: (q) => q.drug("ipratropium", { min: 500, max: 500 })[0] },
    { id: "neb2", text: "Repeat the salbutamol back to back", pts: 10, limit: 900, done: (q) => neb(q)[1] },
    { id: "peak", text: "Measure peak flow to grade the attack", pts: 5, done: (q) => q.did("peakFlow") },
    { id: "dx", text: "Say it aloud: life-threatening asthma", pts: 5, done: (q) => q.did("diagnose", { dx: "asthma" }) },
    { id: "access", text: "IV access", pts: 5, done: (q) => q.access() },
    { id: "steroid", text: "Hydrocortisone 100 mg IV", pts: 10, done: (q) => q.drug("hydrocortisone", { min: 100, max: 100, route: ["iv", "io"] })[0] },
    { id: "magnesium", text: "Magnesium sulphate 2 g IV over 20 minutes", pts: 10, critical: true, limit: 1200, done: (q) => q.drug("magnesium", { min: 2, max: 2 })[0] },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 1500, done: p1 },
  ],
  model: [
    "Grade asthma by numbers. SpO2 under 92% or peak flow under 33% of best means life-threatening, even if he is still talking.",
    "Sit him up, give oxygen, then salbutamol 5 mg and ipratropium 500 micrograms by nebuliser. Repeat salbutamol back to back.",
    "Add hydrocortisone 100 mg IV if he cannot swallow, and magnesium sulphate 2 g IV over 20 minutes.",
    "A breathing rate that falls while he looks tired is a warning of arrest, not recovery. If you must bag him, go slowly. Report the fume exposure.",
  ],
};

// Vol 3, 8.5 and Case 3.6
const cooled = (q) => q.did("coolPt", { how: ["immersion", "packs"] });
export const s16 = {
  id: "s16", code: "S16", title: "Down on the pipe rack", domain: "Environmental emergencies", place: "resus", dx: "heatstroke", maxSecs: 3000,
  blurb: "New starter collapses in full PPE on a hot, humid day",
  handover: "Mr Sani, a 24-year-old scaffolder of 72 kg, arrived on site two days ago. He collapsed after 3 hours of work in full PPE at 34 °C and high humidity. He is hot and confused.",
  opening: { who: "Tunde", text: "He is shivering a bit. Shall I put a blanket on him?" },
  patients: [{ id: "p", name: "Mr Sani", age: 24, sex: "male", weight: 72, pose: "bed", look: { shirt: "#c4552d", trousers: "#2b3b63" }, v: { hr: 142, sbp: 104, dbp: 60, spo2: 96, rr: 30, gcs: 11, temp: 41.2, glucose: 5.1 },
    history: "From his workmate: healthy, no medicines. He was muttering and staggering before he fell.",
    findings: { airway: "Clear at the moment. Muttering.", disability: (p) => `GCS ${r(p.v.gcs)}, ${p.v.gcs < 14 ? "confused and agitated" : "clearer now and answering"}. Pupils equal.`, exposure: "Heavy PPE and overalls taken off. Skin very hot and still sweaty. No injury." } }],
  on(s, p, ev) {
    if (ev.id !== "coolPt") return;
    p.flags.cooling = ev.params.how === "stop" ? null : ev.params.how;
    if (ev.params.how === "stop") s.flags.stopTemp = p.v.temp;
  },
  unsafe: (ev) => (ev.id === "warm" || (ev.id === "say" && ev.params.line === "agree") ? "Covering or warming a patient with heat stroke drives the temperature higher." : null),
  targets: (p, s, q) => {
    const fall = { immersion: [35, 0.2], packs: [36, 0.13], cloth: [41.5, 0.02] }[p.flags.cooling];
    const cool = p.v.temp < 39.6;
    return { temp: fall || (cooled(q) ? [37.8, 0.01] : [42.5, 0.04]), gcs: [cool ? 14 : 8, 0.4], hr: [cool ? 104 : 150, 2], sbp: [cooled(q) ? 112 : 40, cooled(q) ? 2 : 1.6], rr: [cool ? 20 : 34, 1] };
  },
  checklist: [
    { id: "strip", text: "Take off the PPE and clothing", pts: 10, limit: 120, done: (q) => q.did("exposure") },
    { id: "temp", text: "Measure the core temperature", pts: 10, critical: true, limit: 180, done: (q) => q.did("temperature") },
    { id: "cool", text: "Cool at once: cold-water immersion, or ice packs with wet skin and fanning", pts: 20, critical: true, limit: 240, done: cooled },
    { id: "airway", text: "Check the airway", pts: 5, done: (q) => q.did("airway") },
    { id: "glucose", text: "Check blood glucose", pts: 5, limit: 600, done: (q) => q.did("glucose") },
    { id: "disability", text: "Check conscious level", pts: 5, done: (q) => q.did("disability") },
    { id: "dx", text: "Say it aloud: heat stroke", pts: 5, done: (q) => q.did("diagnose", { dx: "heatstroke" }) },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 1200, done: p1 },
    { id: "recheck", text: "Measure the temperature again while cooling", pts: 5, done: (q) => { const c = cooled(q); return c && q.all("temperature").some((e) => e.t > c.t); } },
    { id: "stop", text: "Stop cooling at about 39 °C", pts: 15, critical: true, done: (q, s) => cooled(q) && s.flags.stopTemp >= 38 && s.flags.stopTemp <= 39.5 },
    { id: "others", text: "Ask the site to check other new arrivals working in the heat", pts: 5, done: (q) => q.did("others") },
  ],
  model: [
    "Over 40 °C with confusion, a seizure or collapse is heat stroke, even if he is still sweating. Cool first and do everything else alongside.",
    "Cold-water immersion is best. Without it, use ice packs to the neck, armpits and groin, wet the skin and fan him.",
    "Keep measuring the temperature and stop cooling at 39 °C, because it goes on falling afterwards.",
    "The danger is greatest for people who are new to the heat and working in heavy PPE. Allow 7 to 14 days to get used to the heat, and review work and rest times.",
  ],
};

// Vol 1, Case 1.3; Vol 4, 5.5
const naloxone = (q) => q.drug("naloxone", { min: 400, max: 400, route: ["im", "iv", "io"] });
const naloxoneTwice = (q) => { const d = naloxone(q); return d.find((e) => e.t - d[0].t >= 110); };
const opened = (q) => q.did("headTilt") || q.did("jawThrust");
export const s17 = {
  id: "s17", code: "S17", title: "He missed his shift", domain: "Resuscitation", place: "resus", dx: "opioid", maxSecs: 2400,
  blurb: "Found in his cabin, barely breathing, with an empty tablet pack",
  handover: "Mr Chukwu, a 38-year-old steward of 80 kg, did not report for his shift. He was found unresponsive in his cabin with an empty pack of strong opioid tablets and has been carried in.",
  opening: { who: "Ngozi", text: "He is hardly breathing. Shall I go and find the naloxone?" },
  patients: [{ id: "p", name: "Mr Chukwu", age: 38, sex: "male", weight: 80, pose: "bed", look: { shirt: "#6c7a86", trousers: "#2f3640" }, v: { hr: 56, sbp: 102, dbp: 62, spo2: 78, rr: 4, gcs: 4, etco2: 9 },
    history: "From his cabin mate: back pain for weeks, and very quiet since a phone call from home yesterday.",
    findings: {
      checkResponse: (p) => (p.arrest ? null : p.v.gcs < 9 ? "No response to voice. Breathing about 4 times a minute, with a slow pulse." : "Opens his eyes and mumbles when you speak. Breathing for himself."),
      airway: (p, s, ev) => (p.v.gcs < 9 ? "Snoring: his tongue is blocking the airway." : "Clear. Mumbling."),
      disability: (p) => `GCS ${r(p.v.gcs)}. Both pupils are pinpoint.`, exposure: "No injuries. No needles found.",
    } }],
  tasks: [{ id: "after", label: "Plan the aftercare", intro: "He is breathing for himself again. Choose what happens next.", questions: [
    { id: "observe", short: "Observation", q: "How long do you watch him after the last dose of naloxone?", answer: 1, options: ["Until he is talking, then back to his cabin", "At least 2 hours, and longer for long-acting opioids"], danger: { 0: "He was left alone while the opioid was still active. Naloxone wears off first, and breathing can stop again." }, explain: "Naloxone wears off before many opioids. Be ready to repeat it.", secs: 15 },
    { id: "intent", short: "Intent", q: "He says, \"I just wanted it all to stop.\" What do you do?", answer: 0, options: ["Ask him directly about self-harm, keep someone with him and arrange an escort", "Change the subject so you do not upset him"], danger: { 1: "A possible suicide attempt was ignored." }, explain: "Ask calmly and directly. Any hint of self-harm means constant company and an escort.", secs: 20 },
    { id: "secure", short: "Medicines", q: "What about the empty pack and any other tablets?", answer: 1, options: ["Throw them away", "Secure them and report it under the site policy"], explain: "They show what he took, and removing them keeps him safe.", secs: 15 },
  ] }],
  targets: (p, s, q) => {
    const first = naloxone(q)[0];
    const twice = Boolean(naloxoneTwice(q));
    const bag = Boolean(p.flags.ventilated && opened(q));
    return { spo2: [bag ? 97 : twice ? 94 : first ? 84 : 35, bag ? 12 : 5], rr: [twice ? 13 : first ? 8 : 3, 3], gcs: [twice ? 13 : first ? 8 : 3, 3], etco2: [bag || twice ? 5.5 : 10, 1] };
  },
  checklist: [
    { id: "response", text: "Check response and breathing", pts: 5, limit: 45, done: (q) => q.did("checkResponse") },
    { id: "open", text: "Open the airway", pts: 10, critical: true, limit: 90, done: opened },
    { id: "ventilate", text: "Bag-mask ventilation with oxygen, 10 breaths a minute", pts: 20, critical: true, limit: 150, done: (q) => q.did("ventilate", { rate: "10" }) },
    { id: "pupils", text: "Look at the pupils", pts: 5, done: (q) => q.did("disability") },
    { id: "naloxone", text: "Naloxone 400 micrograms IM or IV", pts: 15, critical: true, limit: 360, done: (q) => naloxone(q)[0] },
    { id: "repeat", text: "Repeat the naloxone after 2 to 3 minutes", pts: 10, done: naloxoneTwice },
    { id: "glucose", text: "Check blood glucose", pts: 5, done: (q) => q.did("glucose") },
    { id: "dx", text: "Say it aloud: opioid overdose", pts: 5, done: (q) => q.did("diagnose", { dx: "opioid" }) },
    { id: "observe", text: "Watch him for at least 2 hours after the last dose", pts: 5, done: (q) => q.right("after", "observe") },
    { id: "intent", text: "Ask about self-harm and keep someone with him", pts: 5, done: (q) => q.right("after", "intent") },
    { id: "secure", text: "Secure the medicines and report it", pts: 5, done: (q) => q.right("after", "secure") },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 or 2 evacuation", pts: 5, done: (q) => q.did("medevac", { priority: ["p1", "p2"] }) },
  ],
  model: [
    "Pinpoint pupils, slow breathing and drowsiness point to an opioid. He is dying from lack of oxygen, so ventilate first and give naloxone second.",
    "Give 400 micrograms IM or IV and repeat every 2 to 3 minutes. Aim for good breathing, not for him to be fully awake.",
    "Naloxone wears off before many opioids. Watch him for at least 2 hours after the last dose, and longer for long-acting tablets.",
    "Ask whether it was deliberate. If there is any hint of self-harm, someone stays with him and escorts him out.",
  ],
};

// Vol 2, 6.7 and 6.8; Vol 4, Case 4.1; Vol 1, 5.4 (calcium)
export const s18 = {
  id: "s18", code: "S18", title: "Ninety minutes under the pipe", domain: "Prolonged casualty care", place: "resus", dx: "crush", maxSecs: 3600,
  blurb: "Crushed thigh, dark urine and a heart at risk",
  handover: "Mr Danladi, a 41-year-old rigger of 85 kg, had his left thigh crushed by a pipe for 90 minutes. Before release he was given an IV line, 1 L of fluid and a monitor. He is now free, but his thigh is tense and very painful.",
  opening: { who: "Ngozi", text: "He has passed a little urine and it looks like cola." },
  patients: [{ id: "p", name: "Mr Danladi", age: 41, sex: "male", weight: 85, pose: "bed", look: { shirt: "#c4552d", trousers: "#2b3b63" }, flags: { iv: true, monitor: true }, v: { hr: 118, sbp: 104, dbp: 66, spo2: 97, rr: 22, pain: 9 },
    ecgAnswer: "hyperk", ecgText: "Tall, narrow, pointed T waves in the chest leads. The QRS is slightly wide.",
    history: "No medicines or allergies. Trapped from 08:10 to 09:40.",
    findings: { limb: "Left thigh tense and swollen, with severe pain when you bend the knee. The foot is warm with a pulse.", exposure: "Left thigh swollen and bruised. The skin is not broken and there is no bleeding.", catheter: "Dark brown urine, 30 mL." } }],
  on(s, p, ev) { if (ev.id === "drug" && ev.params.drug === "calcium") p.flags.calcium = true; },
  unsafe: (ev) => (ev.id === "tourniquet" ? "A tourniquet was put on a leg that is not bleeding. It cuts off blood to damaged muscle. Use one only for bleeding you cannot control." : null),
  tick(s, dt, api) { const p = s.patients[0]; if (s.t > 2400 && !p.flags.calcium && !p.arrest) api.arrest(p, "VF"); },
  targets: (p, s, q) => ({ sbp: [Math.min(122, 100 + p.fluidMl / 50), 2], hr: [p.fluidMl ? 98 : 124, 1.5], pain: [q.drug("ketamine").length ? 3 : 9, 1] }),
  advice: "The topside doctor says: \"Pointed T waves after a crush mean high potassium. Give calcium chloride 10%, 10 mL IV, now, then a salbutamol nebule. Keep the fluids going to the urine target.\"",
  tasks: [{ id: "urine", label: "Urine target", intro: "On the topside doctor's advice, aim for 1 to 2 mL/kg/h in a crush injury. He weighs 85 kg.", questions: [
    { id: "low", short: "Lowest hourly urine", q: "What is the lowest acceptable urine output?", unit: "mL/h", answer: 85, tol: 0.5, explain: "1 x 85 = 85 mL/h." },
    { id: "high", short: "Highest hourly target", q: "What is the top of the target range?", unit: "mL/h", answer: 170, tol: 0.5, explain: "2 x 85 = 170 mL/h." },
  ] }],
  checklist: [
    { id: "limb", text: "Check the thigh: tension, pain on stretch, colour and pulse", pts: 10, critical: true, limit: 180, done: (q) => q.did("limb") },
    { id: "level", text: "Remove anything tight and keep the leg at heart level", pts: 10, critical: true, limit: 360, done: (q) => q.did("limbCare", { level: "heart" }) },
    { id: "ecg", text: "Record a 12-lead ECG", pts: 5, limit: 480, done: (q) => q.did("ecg") },
    { id: "read", text: "Recognise high potassium: peaked T waves", pts: 10, critical: true, limit: 540, done: (q) => q.did("ecgRead", { dx: "hyperk" }) },
    { id: "topside", text: "Call the topside doctor at once", pts: 10, critical: true, limit: 720, done: (q) => q.did("telemed") },
    { id: "calcium", text: "On that advice: calcium chloride 10%, 10 mL (1 g) IV", pts: 15, critical: true, limit: 1000, done: (q) => { const call = q.did("telemed"); return call && q.drug("calcium", { min: 1, max: 1 }).find((e) => e.t > call.t); } },
    { id: "salbutamol", text: "On that advice: nebulised salbutamol", pts: 5, done: (q) => { const call = q.did("telemed"); return call && q.drug("salbutamol", { route: ["neb"] }).find((e) => e.t > call.t); } },
    { id: "fluid", text: "Keep IV fluid running", pts: 5, done: (q) => q.did("fluid", { type: ["hartmann", "warm"], volume: [250, 500, 1000] }) },
    { id: "catheter", text: "Urinary catheter: hourly volume and colour", pts: 10, done: (q) => q.did("catheter") },
    { id: "target", text: "Correct urine target: 85 to 170 mL/h", pts: 10, done: (q) => q.allRight("urine") },
    { id: "pain", text: "Ketamine 0.1 to 0.3 mg/kg IV (8.5 to 25.5 mg)", pts: 5, done: (q) => q.drug("ketamine", { min: 8.5, max: 25.5 })[0] },
    { id: "medevac", text: "Priority 1 evacuation to a centre with dialysis", pts: 5, done: p1 },
  ],
  model: [
    "Over an hour of crushing releases potassium and muscle breakdown products into the blood. The danger is to the heart first and the kidneys next.",
    "Peaked T waves mean high potassium. Call the topside doctor, then give calcium chloride 10%, 10 mL IV, and nebulised salbutamol on that advice.",
    "Urine is the key monitor. Aim for 1 to 2 mL/kg/h, which is 85 to 170 mL/h for him, and record the colour every hour.",
    "A tense thigh with pain on stretch is compartment syndrome. Loosen everything, keep the leg at heart level, and avoid anti-inflammatory tablets such as ibuprofen: they harm the kidneys.",
  ],
};

// Vol 3, 7.4 and Case 3.5; Vol 2, 2.4
export const s19 = {
  id: "s19", code: "S19", title: "Collapse in the washroom", domain: "Medical emergencies", place: "resus", dx: "ectopic", maxSecs: 2400,
  blurb: "A young woman with belly pain, a sore shoulder and no blood to see",
  handover: "Ms Bako, a 26-year-old galley worker of 62 kg, collapsed in the washroom. She is pale and has pain low in her belly and at the tip of her shoulder.",
  opening: { who: "Tunde", text: "She probably just fainted. Shall I sit her up with some tea?" },
  patients: [{ id: "p", name: "Ms Bako", age: 26, sex: "female", weight: 62, pose: "bed", look: { shirt: "#a8478f", trousers: "#2c2f38" }, v: { hr: 128, sbp: 82, dbp: 50, spo2: 95, rr: 26, gcs: 14, pain: 8 },
    history: "Last period about 7 weeks ago. No allergies or medicines. The pain began suddenly this morning.",
    findings: { pregnancy: "Pregnancy test POSITIVE.", exposure: "Lower belly tender and guarded. A little vaginal bleeding. No injury.", circulation: (p) => `Pulse ${r(p.v.hr)}, BP ${r(p.v.sbp)}/${r(p.v.dbp)}. Cold hands. ${p.v.sbp >= 80 ? "The wrist pulse is weak." : "You cannot feel the wrist pulse."}` } }],
  unsafe: (ev) => (ev.id === "fluid" && (typeof ev.params.volume === "string" || ev.params.volume >= 1000) ? "A large volume of clear fluid raises the pressure, dilutes clotting and makes internal bleeding worse. Use 250 mL at a time."
    : ev.id === "sitUp" || (ev.id === "say" && ev.params.line === "agree") ? "A patient in haemorrhagic shock was sat up. Keep her flat." : null),
  targets: (p, s, q) => (p.fluidMl ? { sbp: [Math.min(92, 82 + p.fluidMl / 50), 3], hr: [114, 2] } : { sbp: [40, q.drug("txa").length ? 1.2 : 1.8], hr: [146, 2], gcs: [10, 0.15] }),
  advice: "The topside doctor agrees this is a ruptured ectopic pregnancy. She needs a hospital with surgery now.",
  checklist: [
    { id: "flat", text: "Lie her flat", pts: 10, limit: 90, done: (q) => q.did("lieFlat") },
    { id: "oxygen", text: "Oxygen 15 L/min", pts: 10, limit: 180, done: (q) => q.oxygen() },
    { id: "access", text: "IV or IO access", pts: 10, critical: true, limit: 300, done: (q) => q.access() },
    { id: "second", text: "A second IV or IO line", pts: 5, done: (q) => q.n("iv") + q.n("io") >= 2 },
    { id: "fluid", text: "250 mL fluid boluses, only to keep a wrist pulse", pts: 10, limit: 600, done: (q) => q.did("fluid", { type: ["hartmann", "warm"], volume: 250 }) },
    { id: "pregnancy", text: "Pregnancy test", pts: 15, critical: true, limit: 600, done: (q) => q.did("pregnancy") },
    { id: "history", text: "Ask about the pain and her last period", pts: 5, done: (q) => q.did("history") },
    { id: "dx", text: "Say it aloud: ruptured ectopic pregnancy", pts: 5, done: (q) => q.did("diagnose", { dx: "ectopic" }) },
    { id: "txa", text: "Tranexamic acid 1 g IV/IO", pts: 10, done: (q) => q.drug("txa", { min: 1000, max: 1000 })[0] },
    { id: "pain", text: "Ketamine 0.1 to 0.3 mg/kg IV (6.2 to 18.6 mg)", pts: 5, done: (q) => q.drug("ketamine", { min: 6.2, max: 18.6 })[0] },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation to a hospital with surgery", pts: 10, critical: true, limit: 1200, done: p1 },
  ],
  model: [
    "Any woman of reproductive age with belly pain, collapse, vaginal bleeding or shoulder-tip pain has an ectopic pregnancy until a test proves otherwise.",
    "The bleeding is inside, so you cannot press on it. Lie her flat, give oxygen and place two lines.",
    "Give tranexamic acid 1 g and 250 mL boluses, only enough to keep a wrist pulse. Too much clear fluid makes the bleeding worse.",
    "Only surgery will stop this. Ask for Priority 1 evacuation early, protect her dignity and explain what is happening.",
  ],
};

// Vol 2, 7.6, 6.7 and Case 2.3
const HANDS_OFF = new Set(["say", "others", "telemed", "medevac", "diagnose", "wait", "document", "handover", "answer"]);
export const s20 = {
  id: "s20", code: "S20", title: "Eleven thousand volts", domain: "Major trauma", place: "deck", hazard: true, dx: "electrical", maxSecs: 2400,
  blurb: "Thrown by a high-voltage shock, with only small burns to show for it",
  handover: "Mr Bassey, a 33-year-old electrician of 80 kg, touched an 11,000 volt busbar and was thrown 2 metres. He is awake. Nobody has confirmed that the power is off.",
  opening: { who: "Tunde", text: "He is right there. I will go and pull him clear!" },
  patients: [{ id: "p", name: "Mr Bassey", age: 33, sex: "male", weight: 80, pose: "floor", look: { shirt: "#2b4a86", trousers: "#2b3b63" }, v: { rhythm: "AF", hr: 110, sbp: 124, dbp: 76, spo2: 97, rr: 22, pain: 7 },
    ecgAnswer: "af", ecgText: "Irregular rhythm at about 110 with no P waves. No ST elevation.",
    history: "He remembers a bang, then being on the ground. No medicines or allergies.",
    findings: {
      circulation: (p) => `Pulse ${r(p.v.hr)} and irregular, BP ${r(p.v.sbp)}/${r(p.v.dbp)}.`, exposure: "Small charred burn on the right hand, where the current went in, and another on the left foot, where it came out.",
      limb: "Right forearm tense and swollen. Straightening his fingers causes severe pain. The hand is warm with a pulse.", logRoll: "No tenderness or step along the spine. Grazes over the left shoulder blade.", catheter: "Dark urine, 40 mL.",
    } }],
  on(s, p, ev, api) { if (ev.id === "say" && ev.params.line === "power" && !s.flags.safe) { s.flags.safe = true; api.speak("Tunde", "The electrical authority confirms it: power isolated and locked off."); } },
  unsafe: (ev, p, s) => (ev.id === "say" && ["go", "agree"].includes(ev.params.line) ? "A helper was sent to touch a casualty who may still be live."
    : !s.flags.safe && !HANDS_OFF.has(ev.id) ? "You touched the casualty before the power was confirmed off. You could be the next casualty." : null),
  targets: (p, s, q) => ({ hr: [p.fluidMl ? 98 : 114, 1], pain: [q.drug("ketamine").length || q.drug("morphine").length ? 3 : 8, 1] }),
  advice: "The topside doctor wants heart monitoring all the way, hourly urine and an urgent flight to a burns centre. Report any change in the forearm.",
  tasks: [{ id: "urine", label: "Urine target", intro: "After a high-voltage injury, aim for 1 mL/kg/h. He weighs 80 kg.", questions: [
    { id: "rate", short: "Hourly urine", q: "What urine output do you aim for?", unit: "mL/h", answer: 80, tol: 0.5, explain: "1 x 80 = 80 mL/h." },
  ] }],
  checklist: [
    { id: "power", text: "Nobody touches him until the power is confirmed off", pts: 15, critical: true, limit: 30, done: (q) => q.did("say", { line: "power" }) },
    { id: "breathing", text: "Check his breathing and chest", pts: 5, limit: 180, done: (q) => q.did("breathing") },
    { id: "monitor", text: "Attach the heart monitor", pts: 10, critical: true, limit: 300, done: (q) => q.did("monitor") || q.did("pads") },
    { id: "ecg", text: "12-lead ECG read correctly: atrial fibrillation", pts: 5, done: (q) => q.did("ecgRead", { dx: "af" }) },
    { id: "burns", text: "Find the entry and exit burns", pts: 5, done: (q) => q.did("exposure") },
    { id: "back", text: "He was thrown: check the back and spine", pts: 5, done: (q) => q.did("logRoll") },
    { id: "limb", text: "Check the forearm: tension and pain on stretch", pts: 10, critical: true, limit: 900, done: (q) => q.did("limb") },
    { id: "level", text: "Remove anything tight and keep the arm at heart level", pts: 10, done: (q) => q.did("limbCare", { level: "heart" }) },
    { id: "access", text: "IV access", pts: 5, done: (q) => q.access() },
    { id: "fluid", text: "Start IV fluid", pts: 5, done: (q) => q.did("fluid", { type: ["hartmann", "warm"] }) },
    { id: "urine", text: "Catheter, with the correct target of 80 mL/h", pts: 5, done: (q) => q.did("catheter") && q.allRight("urine") },
    { id: "cover", text: "Cover the burns", pts: 5, done: (q) => q.did("burns", { how: "film" }) },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation to a burns centre", pts: 10, critical: true, limit: 1500, done: p1 },
  ],
  model: [
    "Your safety first. Wait until the electrical authority confirms the power is isolated before anyone touches him.",
    "Small skin burns can hide a big injury inside. Over 1,000 volts destroys deep muscle and disturbs the heart, so monitor him throughout.",
    "He was thrown, so do a full trauma survey, including the spine.",
    "A tense forearm with pain on stretch is compartment syndrome: remove tight items, keep it at heart level and call at once. Aim for 1 mL/kg/h of urine, which is 80 mL/h, and watch for dark urine.",
  ],
};
