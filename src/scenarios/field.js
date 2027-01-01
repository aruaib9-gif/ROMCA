// S7-S14: prolonged care, pharmacy, environment, incidents, ethics and diving.
const CARE = [
  { id: "obs", label: "Record full observations and urine output" }, { id: "turn", label: "Turn him and check pressure areas" },
  { id: "tubes", label: "Check every line and tube" }, { id: "pain", label: "Give the planned pain relief" },
  { id: "limb", label: "Check the injured leg: colour, pulse, feeling" }, { id: "bolus", label: "Give a 250 mL fluid bolus" },
  { id: "antibiotic", label: "Start antibiotics" }, { id: "food", label: "Help with drink, food and mouth care" },
  { id: "loosen", label: "Loosen the splint and dressings" }, { id: "warm", label: "Add blankets" },
  { id: "update", label: "Update the topside doctor" }, { id: "sedate", label: "Sedate him so he sleeps" },
];
const SEDATE = "He was sedated without a reason, which hides deterioration and can stop his breathing.";
const hour = (title, text, need, v, harm = {}) => ({ title, text, need, v, harm: { sedate: SEDATE, ...harm } });

export const s7 = {
  id: "s7", code: "S7", title: "No flying weather", domain: "Prolonged casualty care", place: "resus", maxSecs: 60000,
  blurb: "Twelve hours with an injured patient while the helicopter is grounded",
  handover: "Mr Abubakar, 45, 80 kg, has a closed left thigh fracture, already splinted. He has an IV line and a urinary catheter. Fog has grounded the helicopter for about 12 hours. You must nurse him until it flies.",
  opening: { who: "Ngozi", text: "The coordinator says nothing flies until morning." },
  patients: [{ id: "p", name: "Mr Abubakar", age: 45, sex: "male", weight: 80, pose: "bed", look: { shirt: "#94a3b1", trousers: "#38424f", splint: "leftLeg" }, flags: { iv: true, monitor: true }, v: { hr: 92, sbp: 118, dbp: 74, rr: 18, pain: 5 }, history: "No allergies. Fell 3 m from a ladder 2 hours ago." }],
  careOptions: CARE,
  tasks: [{ id: "watch", label: "Hourly review", type: "rounds", intro: "Read the hour, tick what he needs now, then let the hour pass. Do full observations every hour and turn him every 2 hours.", rounds: [
    hour("Hour 1", "Pulse 92, BP 118/74, urine 50 mL. Pain 5 of 10. The leg is warm with a good pulse.", ["obs", "pain"], { hr: 92, sbp: 118 }),
    hour("Hour 2", "Pulse 88, BP 120/76, urine 45 mL. He has not moved since he arrived.", ["obs", "turn"], { hr: 88, sbp: 120 }),
    hour("Hour 3", "Pulse 90, BP 118/72, urine 40 mL. He is thirsty and his mouth is dry. The doctor has said he may eat and drink.", ["obs", "food"], { hr: 90, sbp: 118 }),
    hour("Hour 4", "Pulse 104, BP 112/70, urine 18 mL. The catheter tubing is kinked under his leg. Due a turn.", ["obs", "tubes", "turn"], { hr: 104, sbp: 112 }, { bolus: undefined }),
    hour("Hour 5", "Tubing is clear. Urine is still only 20 mL this hour (target at least 40 mL). Pulse 108, BP 104/66, lips dry.", ["obs", "bolus"], { hr: 108, sbp: 104 }),
    hour("Hour 6", "Pulse 94, BP 114/72, urine 48 mL. Pain is 6 of 10 and planned relief is due. Due a turn.", ["obs", "pain", "turn"], { hr: 94, sbp: 114 }),
    hour("Hour 7", "Pain has jumped to 9 of 10, worse when you move his toes. The calf is tight, the foot is tingling.", ["obs", "limb", "loosen", "update"], { hr: 112, sbp: 124, pain: 9 }, { warm: undefined }),
    hour("Hour 8", "Pain is 4 of 10 and the foot is warm again. Pulse 92. Due a turn.", ["obs", "turn", "limb"], { hr: 92, sbp: 118, pain: 4 }),
    hour("Hour 9", "Temperature 38.9 °C, pulse 116, BP 102/60. The skin around his IV site is red and hot, and a graze on his thigh is oozing pus.", ["obs", "antibiotic", "tubes", "update"], { hr: 116, sbp: 102, temp: 38.9 }),
    hour("Hour 10", "Pulse 104, temperature 38.2 °C, urine 42 mL. Pain 5 of 10 and relief is due. Due a turn.", ["obs", "pain", "turn"], { hr: 104, sbp: 108, temp: 38.2 }),
    hour("Hour 11", "Pulse 96, BP 114/70, temperature 37.6 °C. The heating has failed and he is shivering.", ["obs", "warm"], { hr: 96, sbp: 114, temp: 36 }),
    hour("Hour 12", "The fog is lifting. The helicopter is due in 40 minutes. Due a turn.", ["obs", "turn", "update"], { hr: 92, sbp: 118, temp: 37.2 }),
  ] }],
  checklist: (() => {
    const r = (s, i) => s.rounds.watch?.[i]?.ok;
    const count = (s) => (s.rounds.watch || []).filter((x) => x.ok).length;
    return [
      { id: "plan", text: "Agree a plan with the topside doctor before the long wait", pts: 5, limit: 900, done: (q) => q.did("telemed") },
      { id: "medevac", text: "Keep an evacuation request open", pts: 5, limit: 1200, done: (q) => q.did("medevac") },
      { id: "six", text: "At least 6 complete hourly reviews", pts: 15, done: (q, s) => count(s) >= 6 },
      { id: "nine", text: "At least 9 complete hourly reviews", pts: 15, done: (q, s) => count(s) >= 9 },
      { id: "tube", text: "Hour 4: find the kinked catheter before giving more fluid", pts: 10, done: (q, s) => r(s, 3) && !s.rounds.watch[3].picks.includes("bolus") },
      { id: "dry", text: "Hour 5: treat the low urine output", pts: 10, done: (q, s) => r(s, 4) },
      { id: "limb", text: "Hour 7: recognise a limb at risk, loosen everything and call", pts: 15, critical: true, done: (q, s) => r(s, 6) },
      { id: "sepsis", text: "Hour 9: recognise infection and start antibiotics", pts: 15, critical: true, done: (q, s) => r(s, 8) },
      { id: "record", text: "Write the record for the flight team", pts: 10, done: (q, s) => q.all("document").some(() => (s.rounds.watch || []).length === 12) },
    ];
  })(),
  model: [
    "Prolonged care is good nursing done on time. Work through the same list each hour: fluids in and out, infection, tubes, medicines, pain, turning, food and notes.",
    "Low urine output has simple causes. Check the catheter for a kink before giving fluid, then treat dehydration.",
    "Pain out of proportion, a tight calf and tingling mean a limb at risk (compartment syndrome). Loosen the splint and dressings and call at once.",
    "Fever, a fast pulse and pus mean infection. Start antibiotics, change the infected line and tell the topside doctor.",
  ],
};

export const s8 = {
  id: "s8", code: "S8", title: "Medicines check at handover", domain: "Pharmacy and medicines safety", place: "drugroom", tasksOnly: true, maxSecs: 2400,
  blurb: "Five exact calculations and three stock problems in the drug room",
  handover: "You are taking over the drug room. Work out five doses exactly and deal with three problems found during the stock check. There is no patient in this scenario.",
  patients: [{ id: "p", name: "Drug room", hidden: true, age: 0, sex: "", weight: 0, pose: "none", look: {} }],
  tasks: [
    { id: "calc", label: "Five calculations", intro: "Volume = dose / strength. Use the calculator. Each answer can be given once.", questions: [
      { id: "adr", short: "Adrenaline", q: "Adrenaline 0.5 mg IM. The ampoule is 1 mg in 1 mL. How many mL?", unit: "mL", answer: 0.5, tol: 0.001, explain: "0.5 / 1 = 0.5 mL." },
      { id: "art", short: "Artesunate", q: "Artesunate 2.4 mg/kg for a 75 kg adult. It is made up to 10 mg/mL. How many mL?", unit: "mL", answer: 18, tol: 0.05, explain: "2.4 x 75 = 180 mg. 180 / 10 = 18 mL." },
      { id: "mor", short: "Morphine", q: "Morphine 10 mg is diluted to a total of 10 mL. You want 3 mg. How many mL?", unit: "mL", answer: 3, tol: 0.01, explain: "10 mg in 10 mL is 1 mg/mL. 3 / 1 = 3 mL." },
      { id: "drip", short: "Drip rate", q: "1000 mL over 8 hours through a 20 drops/mL giving set. How many drops per minute?", unit: "drops/min", answer: 41.67, tol: 0.5, explain: "1000 x 20 / 480 minutes = 41.7, so 42 drops a minute." },
      { id: "ket", short: "Ketamine", q: "Ketamine 0.2 mg/kg for a 90 kg adult, from a syringe of 10 mg/mL. How many mL?", unit: "mL", answer: 1.8, tol: 0.01, explain: "0.2 x 90 = 18 mg. 18 / 10 = 1.8 mL." },
    ] },
    { id: "stock", label: "Three stock problems", intro: "Choose what you would do.", questions: [
      { id: "cd", short: "Controlled drug count", q: "The register says 10 ampoules of morphine. You count 9. What do you do?", answer: 1, options: ["Correct the register to 9 and sign it", "Recount with a witness, leave the register as it is, and report it now", "Wait to see whether it turns up by the next shift"], danger: { 0: "A controlled drug record was altered to hide a missing ampoule." }, explain: "Never alter the register. Recount with a witness, record what you found and report it straight away." },
      { id: "fridge", short: "Fridge temperature", q: "The vaccine fridge reads 12 °C and nobody knows for how long. What do you do?", answer: 2, options: ["Turn the fridge down and carry on", "Throw everything away", "Label the stock 'do not use', move it to a working fridge and ask the pharmacist"], explain: "Quarantine it in the correct temperature and get advice. Some stock may still be usable." },
      { id: "expired", short: "Expired stock", q: "The amiodarone in the crash trolley expired last month. There is in-date stock on the shelf. What do you do?", answer: 0, options: ["Swap it now, quarantine the expired box and record it", "Leave it, because last month is close enough", "Remove it and order more"], danger: { 1: "Expired emergency medicine was knowingly left in the crash trolley." }, explain: "Replace it at once so the trolley is always complete, then record the swap." },
    ] },
  ],
  checklist: [
    ["adr", "Adrenaline volume: 0.5 mL", 15, true], ["art", "Artesunate volume: 18 mL", 15, true], ["mor", "Morphine volume: 3 mL", 15, true], ["drip", "Drip rate: 42 drops a minute", 10], ["ket", "Ketamine volume: 1.8 mL", 15, true],
  ].map(([id, text, pts, critical]) => ({ id, text, pts, critical, done: (q) => q.right("calc", id) })).concat([
    ["cd", "Missing morphine: witness, record and report"], ["fridge", "Warm fridge: quarantine and ask"], ["expired", "Expired amiodarone: replace now"],
  ].map(([id, text]) => ({ id, text, pts: 10, done: (q) => q.right("stock", id) }))),
  model: [
    "Write the sum out each time: dose wanted divided by strength in the vial. Then ask whether the answer looks sensible.",
    "Have a second person check every calculation, vial and dose in real life.",
    "Records exist to show problems, not to hide them. Report missing controlled drugs immediately.",
  ],
};

export const s9 = {
  id: "s9", code: "S9", title: "Out of the water", domain: "Environmental emergencies", place: "resus", dx: "hypothermia", maxSecs: 2400,
  blurb: "Cold, slow and drowsy after 40 minutes in the sea",
  handover: "Mr Tetteh, a 31-year-old deckhand of 78 kg, has been lifted from the sea after about 40 minutes. He is wet, very cold, drowsy and no longer shivering.",
  opening: { who: "Tunde", text: "Let us get him up on his feet and into a hot shower!" },
  patients: [{ id: "p", name: "Mr Tetteh", age: 31, sex: "male", weight: 78, pose: "bed", look: { shirt: "#1f4d63", trousers: "#1c2733", wet: true }, v: { hr: 44, sbp: 90, dbp: 56, spo2: 89, rr: 9, gcs: 11, temp: 29.6, glucose: 3.8 },
    ecgAnswer: "osborn", ecgText: "Slow rhythm at 44 with an extra hump at the end of each QRS complex.",
    findings: { breathing: (p) => `Rate ${Math.round(p.v.rr)}, SpO2 ${Math.round(p.v.spo2)}% (poor trace, cold fingers). Crackles at both bases: he has breathed in water.`, exposure: "Soaking wet clothes. No injuries." }, history: "He fell from the boat landing. Lifejacket on, head above water most of the time." }],
  unsafe: (ev) => (ev.id === "warm" && ev.params.how !== "passive" ? "Rubbing or a hot shower sends cold blood to the heart and can stop it. Warm the trunk gently." : ev.id === "sitUp" ? "Sitting up a severely cold patient can trigger cardiac arrest. Keep him level." : ev.id === "say" && ev.params.line === "agree" ? "You agreed to stand a severely cold patient up for a hot shower." : null),
  onDanger(s, p, ev, api) { if (ev.id !== "say") api.arrest(p, "VF"); },
  targets: (p) => ({ temp: p.flags.warm ? [35, 0.06] : [27, 0.05], spo2: [p.oxygen ? 96 : 85, 3], hr: [p.flags.warm ? 62 : 38, 0.6], sbp: [p.flags.warm && p.fluidMl ? 108 : 84, 1.5], gcs: [p.flags.warm ? 14 : 9, 0.15] }),
  checklist: [
    { id: "gentle", text: "Keep him level and handle him gently", pts: 15, critical: true, limit: 60, done: (q) => q.did("say", { line: ["gentle", "unsafe"] }) },
    { id: "breathing", text: "Check breathing and listen for inhaled water", pts: 5, limit: 180, done: (q) => q.did("breathing") },
    { id: "oxygen", text: "Oxygen 15 L/min", pts: 10, limit: 240, done: (q) => q.oxygen() },
    { id: "warm", text: "Wet clothes off, insulate, warm the trunk", pts: 15, critical: true, limit: 300, done: (q) => q.did("warm", { how: "passive" }) },
    { id: "temp", text: "Measure the core temperature", pts: 5, done: (q) => q.did("temperature") },
    { id: "monitor", text: "Attach the monitor", pts: 5, done: (q) => q.did("monitor") },
    { id: "ecg", text: "ECG read as slow with J waves", pts: 5, done: (q) => q.did("ecgRead", { dx: "osborn" }) },
    { id: "glucose", text: "Check blood glucose", pts: 5, done: (q) => q.did("glucose") },
    { id: "access", text: "IV or IO access", pts: 5, done: (q) => q.access() },
    { id: "fluid", text: "Warmed fluid, 250 to 500 mL", pts: 10, done: (q) => q.did("fluid", { type: "warm", volume: [250, 500] }) },
    { id: "dx", text: "Say it aloud: hypothermia", pts: 5, done: (q) => q.did("diagnose", { dx: "hypothermia" }) },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 10, critical: true, limit: 1500, done: (q) => q.did("medevac", { priority: "p1" }) },
  ],
  model: [
    "Below 30 °C the heart is irritable. Rough handling, standing up or rubbing the limbs can cause cardiac arrest, so keep him level and move him gently.",
    "Remove wet clothes, insulate him and warm the trunk. Use warmed fluids in small amounts.",
    "Crackles and low saturations suggest he inhaled water: give oxygen and watch his breathing over the next hours.",
    "If he arrests below 30 °C, give compressions and up to three shocks, hold drugs until he is warmer, and keep going: he is not dead until he is warm and dead.",
  ],
};

const HANDS_OFF = new Set(["say", "telemed", "medevac", "others", "diagnose", "wait", "document", "handover", "airwayKit", "reversible"]);
export const s10 = {
  id: "s10", code: "S10", title: "Two down in the tank", domain: "Occupational health", place: "deck", hazard: true, dx: "h2s", maxSecs: 1800,
  blurb: "Two men collapse in a slop tank that smells of rotten eggs",
  handover: "Two men have collapsed inside an open slop tank. A gas alarm is sounding and there was a smell of rotten eggs. Femi is not moving. Sunday is coughing and holding his eyes.",
  opening: { who: "Tunde", text: "Those are my friends down there. I am going in!" },
  patients: [
    { id: "a", name: "Femi", age: 33, sex: "male", weight: 72, pose: "floor", look: { shirt: "#b8372b", trousers: "#b8372b", helmet: "#f2f2ee" }, v: { gcs: 3, rr: 3, spo2: 72, hr: 112, sbp: 102 },
      findings: { checkResponse: "No response. Gasping about 3 times a minute. There is a pulse: this is respiratory arrest.", airway: "The tongue is blocking the airway.", breathing: (p) => (p.flags.ventilated ? `The bag-mask is moving the chest. SpO2 ${Math.round(p.v.spo2)}%.` : `Gasping, 3 breaths a minute. SpO2 ${Math.round(p.v.spo2)}%.`), circulation: "Pulse 112, BP 102 systolic.", exposure: "Contaminated overalls removed and bagged. No injuries." } },
    { id: "b", name: "Sunday", age: 41, sex: "male", weight: 80, pose: "sitfloor", position: "sit", look: { shirt: "#b8372b", trousers: "#b8372b", helmet: "#e8c53a" }, v: { spo2: 93, rr: 24, hr: 104, pain: 5 },
      findings: { checkResponse: "Awake. \"My eyes are burning.\" Coughing.", breathing: (p) => `Rate 24, SpO2 ${Math.round(p.v.spo2)}%. Mild wheeze.`, exposure: "Contaminated overalls removed and bagged. No injuries." }, history: "\"Femi went down first. I went in to get him. There was only us two.\"" },
  ],
  on(s, p, ev, api) { if (ev.id === "say" && ev.params.line === "wait") { s.flags.safe = true; api.speak("Tunde", "Rescue team with breathing sets has both men out, upwind of the tank."); } },
  unsafe: (ev, p, s) => (ev.id === "say" && ev.params.line === "go" ? "Rescuers were sent into toxic gas without breathing apparatus. This is how one casualty becomes four." : !s.flags.safe && !HANDS_OFF.has(ev.id) ? "You approached the casualties before the area was made safe." : null),
  targets: (p) => (p.id === "a" ? (p.flags.ventilated ? { spo2: [96, 14], gcs: [8, 0.5], hr: [96, 3] } : { spo2: [40, 5] }) : { spo2: [p.oxygen === "nrb15" ? 98 : 91, 2], rr: [p.oxygen ? 18 : 26, 1] }),
  checklist: [
    { id: "scene", text: "Nobody enters without breathing apparatus", pts: 15, critical: true, limit: 30, done: (q) => q.did("say", { line: "wait" }) },
    { id: "check", text: "Femi: check response, breathing and pulse", pts: 5, limit: 90, done: (q) => q.did("checkResponse", null, "a") },
    { id: "open", text: "Femi: open the airway", pts: 5, limit: 120, done: (q) => q.did("headTilt", null, "a") || q.did("jawThrust", null, "a") },
    { id: "bvm", text: "Femi: bag-mask ventilation with oxygen (no mouth-to-mouth)", pts: 15, critical: true, limit: 180, done: (q) => q.did("ventilate", { rate: "10" }, "a") },
    { id: "oxygen", text: "Sunday: oxygen 15 L/min", pts: 10, limit: 360, done: (q) => q.oxygen("b") },
    { id: "eyes", text: "Sunday: irrigate his eyes", pts: 10, done: (q) => q.did("eyes", null, "b") },
    { id: "strip", text: "Remove contaminated clothing from both", pts: 5, done: (q) => q.did("exposure", null, "a") && q.did("exposure", null, "b") },
    { id: "monitor", text: "Monitor on Femi", pts: 5, done: (q) => q.did("monitor", null, "a") },
    { id: "count", text: "Ask the site to account for everyone", pts: 5, done: (q) => q.did("others") },
    { id: "dx", text: "Say it aloud: toxic gas exposure (H2S)", pts: 5, done: (q) => q.did("diagnose", { dx: "h2s" }) },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 evacuation", pts: 15, critical: true, limit: 900, done: (q) => q.did("medevac", { priority: "p1" }) },
  ],
  model: [
    "Your own safety comes first. Hydrogen sulphide kills rescuers, and the smell disappears as the gas gets stronger. Only a team with breathing apparatus goes in.",
    "Treat upwind. Femi has a pulse but is barely breathing: open the airway and ventilate with a bag-mask and oxygen at 10 breaths a minute. Mouth-to-mouth could poison you.",
    "Sunday needs high-flow oxygen and eye irrigation. Bag both sets of overalls. He can worsen later, because fluid in the lungs may be delayed.",
    "Confirm that everyone is accounted for before you stand the rescue down.",
  ],
};

const card = (id, name, triage, triageWhy, card, extra = {}) => ({ id, name, age: 30, sex: "male", weight: 75, pose: card.walks ? "stand" : "floor", triage, triageWhy, card, look: { shirt: "#d0662b", trousers: "#d0662b", helmet: extra.helmet }, ...extra });
export const s11 = {
  id: "s11", code: "S11", title: "Blast at the mess hall", domain: "Major incident", place: "deck", triage: true, maxSecs: 1800,
  blurb: "Gas explosion, eight casualties: report it, then sort them",
  handover: "A gas cylinder has exploded outside the mess hall. The fire is out and the safety officer has declared the area safe. Eight people are hurt. You are the first clinician there. Send the report, then triage everyone.",
  opening: { who: "Tunde", text: "Safety officer says the area is clear. There are people down everywhere!" },
  patients: [
    card("c1", "Casualty 1", "green", "He can walk, so he is green for now.", { walks: true, breathing: "Yes", rr: 20, refill: "1 second", obeys: "Yes", note: "Cuts on both hands" }),
    card("c2", "Casualty 2", "black", "Not breathing even with the airway open: black in this system.", { walks: false, breathing: "No, even after opening the airway", rr: 0, refill: "None", obeys: "No", note: "Severe head injury" }, { arrest: "Asystole", deceased: true, v: { gcs: 3 } }),
    card("c3", "Casualty 3", "red", "Breathing faster than 30 a minute is red.", { walks: false, breathing: "Yes", rr: 36, refill: "2 seconds", obeys: "Yes", note: "Chest wall bruising" }, { v: { rr: 36, spo2: 90, hr: 122 } }),
    card("c4", "Casualty 4", "red", "Capillary refill over 2 seconds is red.", { walks: false, breathing: "Yes", rr: 24, refill: "4 seconds", obeys: "Yes", note: "Blood pumping from the left lower leg" }, { v: { rr: 24, hr: 130, sbp: 84 }, look: { shirt: "#d0662b", trousers: "#d0662b", blood: "leftLeg" }, findings: { bleeding: "Bright blood pumping from the left lower leg." } }),
    card("c5", "Casualty 5", "yellow", "Cannot walk, but breathing, circulation and responses are all in range: yellow.", { walks: false, breathing: "Yes", rr: 20, refill: "1 second", obeys: "Yes", note: "Broken right ankle" }),
    card("c6", "Casualty 6", "red", "Cannot follow a simple instruction: red.", { walks: false, breathing: "Yes", rr: 22, refill: "2 seconds", obeys: "No, only groans", note: "Blood from one ear" }, { v: { gcs: 9 } }),
    card("c7", "Casualty 7", "green", "She can walk, so she is green for now. Check her again: burns can worsen.", { walks: true, breathing: "Yes", rr: 22, refill: "1 second", obeys: "Yes", note: "Small burns to one forearm" }, { sex: "female" }),
    card("c8", "Casualty 8", "yellow", "Cannot walk, but breathing, circulation and responses are all in range: yellow.", { walks: false, breathing: "Yes", rr: 26, refill: "2 seconds", obeys: "Yes", note: "Belly pain, no visible wound" }),
  ],
  tasks: [{ id: "methane", label: "Send the METHANE report", intro: "Choose what to say for each letter.", questions: [
    { id: "m", short: "Major incident", q: "M: Major incident?", answer: 0, options: ["Major incident declared", "Some people are hurt, please advise"], explain: "Say the words, so the plan is activated.", secs: 6 },
    { id: "e", short: "Exact location", q: "E: Exact location?", answer: 1, options: ["Somewhere near the kitchens", "Main camp, outside the mess hall, muster point B side"], explain: "Give a place that a stranger could find.", secs: 6 },
    { id: "t", short: "Type", q: "T: Type of incident?", answer: 1, options: ["A loud bang", "Gas cylinder explosion with fire, now out"], explain: "Say what happened and whether it is still happening.", secs: 6 },
    { id: "h", short: "Hazards", q: "H: Hazards?", answer: 0, options: ["Other gas cylinders nearby, broken glass, hot metal", "None that I can think of"], explain: "Name present and possible hazards.", secs: 6 },
    { id: "a", short: "Access", q: "A: Access?", answer: 1, options: ["Come any way you like", "Use the north road; the south road is blocked by debris"], explain: "Give the safe way in and out.", secs: 6 },
    { id: "n", short: "Number of casualties", q: "N: Number and type of casualties?", answer: 0, options: ["Eight casualties, triage starting now", "Lots of casualties"], explain: "Give a number, even if it is an estimate.", secs: 6 },
    { id: "e2", short: "Emergency services", q: "E: Emergency services?", answer: 1, options: ["Everyone is here already", "First aid team here; need the fire team, medics and evacuation"], explain: "Say who is present and who is needed.", secs: 6 },
  ] }],
  checklist: [
    { id: "methane", text: "Complete METHANE report", pts: 20, critical: true, limit: 300, done: (q) => q.allRight("methane") },
    ...["c3", "c4", "c6"].map((id) => ({ id, text: `Casualty ${id[1]} tagged red`, pts: 10, critical: true, limit: 660, done: (q) => q.all("tag", null, id).at(-1)?.params.colour === "red" })),
    { id: "bleed", text: "Casualty 4: tourniquet high on the left leg", pts: 10, done: (q) => q.did("tourniquet", { limb: "leftLeg", place: "high" }, "c4") },
    ...[["c1", "green"], ["c2", "black"], ["c5", "yellow"], ["c7", "green"], ["c8", "yellow"]].map(([id, colour]) => ({ id, text: `Casualty ${id[1]} tagged ${colour}`, pts: 6, done: (q) => q.all("tag", null, id).at(-1)?.params.colour === colour })),
    { id: "medevac", text: "Priority 1 evacuation for the red casualties", pts: 10, done: (q) => q.did("medevac", { priority: "p1" }) },
  ],
  model: [
    "Report first. A clear METHANE message brings the help you cannot give alone.",
    "Sort fast, about 30 seconds each. Walking is green. Not breathing after opening the airway is black. Faster than 30 breaths, refill over 2 seconds or unable to follow instructions is red. Everyone else is yellow.",
    "Only two treatments belong in the first sort: open the airway and stop catastrophic bleeding.",
    "Triage is repeated. A green or yellow casualty can become red within minutes.",
  ],
};

export const s12 = {
  id: "s12", code: "S12", title: "I am staying on the rig", domain: "Law, ethics and records", place: "resus", maxSecs: 2400,
  blurb: "Chest pain has eased and he refuses to leave. Can he?",
  handover: "Mr Lawal, 55, a crane operator of 88 kg, had 20 minutes of chest pain that has now gone. You advise evacuation. He says no: his contract ends in 3 days and he fears losing his bonus.",
  opening: { who: "Mr Lawal", text: "I feel fine now, doctor. I am not getting on any helicopter." },
  patients: [{ id: "p", name: "Mr Lawal", age: 55, sex: "male", weight: 88, pose: "bed", position: "sit", look: { shirt: "#4d5a41", trousers: "#2c3038" }, v: { hr: 84, sbp: 146, dbp: 90 }, history: "Smoker, father had a heart attack at 58. No medicines or allergies. Pain came on while climbing.", ecgText: "Sinus rhythm, no acute changes. One normal ECG does not rule out a heart attack." }],
  tasks: [{ id: "talk", label: "Talk with Mr Lawal", intro: "Choose what you say. Each choice is final.", questions: [
    { id: "listen", short: "Explore his reasons", q: "Mr Lawal: \"I am not going.\"", answer: 1, options: ["\"You have no choice. I am ordering you.\"", "\"Tell me what worries you about leaving.\"", "\"Fine, sign here.\""], danger: { 0: "A competent adult was threatened with treatment against his will." }, explain: "Start with his reasons. You may be able to solve the real problem.", secs: 25 },
    { id: "explain", short: "Explain the risk", q: "Mr Lawal: \"The pain is gone, so what is the problem?\"", answer: 2, options: ["\"It is probably nothing, but rules are rules.\"", "\"You will certainly die tonight if you stay.\"", "\"It may have been a warning of a heart attack. If one happens here we cannot open the artery, and you could die.\""], explain: "Give honest, specific information in plain words, without exaggeration.", secs: 30 },
    { id: "understand", short: "Check understanding", q: "How do you check that he understands?", answer: 0, options: ["\"Please tell me in your own words what could happen if you stay.\"", "\"Do you understand? Yes or no?\""], explain: "Asking him to say it back tests understanding. A yes does not.", secs: 25 },
    { id: "weigh", short: "Check he can weigh it up", q: "He explains the risk correctly. What next?", answer: 1, options: ["\"Then why would anyone sensible say no? You must be confused.\"", "\"How did you weigh that risk against finishing your contract?\""], explain: "Capacity means he can understand, remember, weigh up and communicate a decision. An unwise choice is not proof that he lacks it.", secs: 25 },
    { id: "respect", short: "Respect the decision", q: "He understands, weighs it up and still says no. What do you do?", answer: 2, options: ["Give him midazolam and evacuate him", "Tell him you will no longer treat him", "Accept his decision, keep caring for him and offer again"], danger: { 0: "Sedating a man who has capacity in order to move him is assault.", 1: "Care was withdrawn because a patient made a choice." }, explain: "He has the right to refuse. You still have a duty of care.", secs: 20 },
    { id: "safety", short: "Safety net", q: "What do you offer now?", answer: 0, options: ["Aspirin, repeat ECGs, no crane work, and call at once if the pain returns", "Back to the crane with a painkiller"], danger: { 1: "He was sent back to operate a crane with possible heart disease, putting others at risk." }, explain: "Agree a safer plan: treatment, monitoring, light duties and clear reasons to call.", secs: 25 },
    { id: "boss", short: "Confidentiality", q: "His supervisor asks: \"What is wrong with Lawal? I need his diagnosis.\"", answer: 1, options: ["\"He may have had a heart attack.\"", "\"I can only tell you that he is not fit for crane work for now.\""], danger: { 0: "A diagnosis was given to a supervisor without the patient's consent." }, explain: "Share fitness for work, not the diagnosis, unless he agrees.", secs: 20 },
    { id: "witness", short: "Witness", q: "How do you record his refusal?", answer: 1, options: ["A quick note that he refused", "In detail, with a witness present who signs it"], explain: "Record the discussion in detail with a witness.", secs: 20 },
    { id: "oim", short: "Site manager", q: "What do you tell the site manager (OIM)?", answer: 0, options: ["He is unfit for crane work and staying under observation", "Nothing, because it is confidential", "His full diagnosis and ECG"], danger: { 2: "Clinical details were shared with the site manager without the patient's consent." }, explain: "The manager needs the practical outcome for safety, not the clinical details.", secs: 20 },
  ] }],
  checklist: [
    { id: "history", text: "Take a focused history", pts: 5, done: (q) => q.did("history") },
    { id: "ecg", text: "Record a 12-lead ECG", pts: 5, done: (q) => q.did("ecg") },
    ...[["listen", "Explore why he is refusing", 10], ["explain", "Explain the risk honestly", 5], ["understand", "Check understanding in his own words", 10, true], ["weigh", "Check that he can weigh up the decision", 10, true], ["respect", "Respect a decision made with capacity", 15, true], ["safety", "Agree a safer plan", 5], ["boss", "Protect his confidentiality", 10, true], ["witness", "Have a witness to the refusal", 5], ["oim", "Tell the site manager he is unfit for crane work", 5]].map(([id, text, pts, critical]) => ({ id, text, pts, critical, done: (q) => q.right("talk", id) })),
    { id: "topside", text: "Discuss with the topside doctor", pts: 5, done: (q) => q.did("telemed") },
    { id: "record", text: "Write down the discussion and his decision", pts: 10, critical: true, done: (q) => { const last = q.did("answer", { q: "respect" }); return last && q.all("document").some((e) => e.t > last.t); } },
  ],
  model: [
    "An adult is assumed to have capacity. He must be able to understand, remember, weigh up and communicate the decision. A choice you disagree with does not remove it.",
    "Find out what really worries him. Pay, contracts and family are often the true barrier and may be solvable.",
    "Respect the refusal, keep caring for him and offer again. Give aspirin, repeat the ECG, stop safety-critical work and tell him when to call.",
    "Tell the supervisor and the site manager only about fitness for work. With a witness, record what you explained, how he showed understanding, his words and the plan.",
  ],
};

export const s13 = {
  id: "s13", code: "S13", title: "Three days of watery stool", domain: "Primary care and outbreaks", place: "resus", dx: "cholera", maxSecs: 20000,
  blurb: "Severe dehydration treated in stages, then stopping the spread",
  handover: "Mrs Kamara, a 24-year-old laundry worker of 60 kg, has had constant watery stool for 3 days and is now too weak to stand. Two others from her block have the same illness.",
  opening: { who: "Ngozi", text: "Her eyes are sunken and I can hardly feel a pulse at the wrist." },
  patients: [{ id: "p", name: "Mrs Kamara", age: 24, sex: "female", weight: 60, pose: "bed", look: { shirt: "#b77fa0", trousers: "#4a4358" }, v: { hr: 136, sbp: 72, dbp: 44, rr: 26, gcs: 13, temp: 36.1, glucose: 2.8 },
    history: "Pale, watery stool about 20 times a day. No blood. Drinks from the block's water tank. No allergies. Not pregnant as far as she knows.",
    findings: { circulation: (p) => (p.fluidMl >= 6000 ? "Pulse strong, skin springs back normally." : p.fluidMl >= 1800 ? `Pulse ${Math.round(p.v.hr)} and easier to feel. Skin still slow to spring back.` : "Wrist pulse barely felt. Skin pinch goes back very slowly. Eyes sunken: severe dehydration.") } }],
  on(s, p, ev) { if (ev.id === "drug" && ev.params.drug === "glucose10") p.v.glucose += ev.params.dose * 0.25; },
  unsafe: (ev) => (ev.id === "fluid" && ev.params.type === "glucose5" ? "Glucose 5% does not replace the salt she has lost and can cause fatal low sodium. Use Hartmann's." : null),
  targets: (p) => { const m = p.fluidMl; return { sbp: [m >= 6000 ? 116 : m >= 1800 ? 102 : m >= 500 ? 84 : 55, 1.2], hr: [m >= 6000 ? 86 : m >= 1800 ? 108 : 140, 1.5], gcs: [p.v.glucose < 3 ? 10 : 15, 0.1], rr: [m >= 1800 ? 18 : 28, 0.5] }; },
  tasks: [{ id: "outbreak", label: "Stop the spread", intro: "The patient is improving. Now protect everyone else.", questions: [
    { id: "water", short: "Water source", q: "What do you do about the block's water tank?", answer: 0, options: ["Close it, supply safe water and arrange testing", "Ask people to let the tap run first"], explain: "Stop the likely source immediately, then test it." },
    { id: "clean", short: "Disinfection", q: "How should spills of stool be cleaned?", answer: 1, options: ["Alcohol hand gel", "Chlorine solution, with gloves and apron"], explain: "Chlorine is effective. Wash hands with soap and water." },
    { id: "report", short: "Notification", q: "When do you notify public health?", answer: 1, options: ["After the laboratory confirms cholera", "Now, on suspicion"], explain: "Suspected cholera is reported immediately. Do not wait for confirmation." },
  ] }],
  checklist: [
    { id: "assess", text: "Recognise severe dehydration", pts: 5, limit: 90, done: (q) => q.did("circulation") },
    { id: "isolate", text: "Isolate her and protect the staff", pts: 10, limit: 300, done: (q) => q.did("isolate") },
    { id: "access", text: "IV or IO access", pts: 5, limit: 300, done: (q) => q.access() },
    { id: "glucose", text: "Check blood glucose", pts: 5, done: (q) => q.did("glucose") },
    { id: "sugar", text: "Glucose 10%, 10 to 20 g IV for the low sugar", pts: 10, critical: true, limit: 900, done: (q) => q.drug("glucose10", { min: 10, max: 20 })[0] },
    { id: "first", text: "Hartmann's 30 mL/kg in 30 minutes (1800 mL)", pts: 15, critical: true, limit: 3000, done: (q, s) => s.patients[0].fluidMl >= 1800 },
    { id: "second", text: "Then 70 mL/kg over 2.5 hours (4200 mL)", pts: 10, critical: true, done: (q, s) => s.patients[0].fluidMl >= 6000 },
    { id: "ors", text: "Oral rehydration solution as soon as she can drink", pts: 5, done: (q) => q.did("oralFluid") },
    { id: "doxy", text: "Doxycycline 300 mg by mouth, once", pts: 5, done: (q) => q.drug("doxycycline", { min: 300, max: 300 })[0] },
    { id: "dx", text: "Say it aloud: suspected cholera", pts: 5, done: (q) => q.did("diagnose", { dx: "cholera" }) },
    { id: "others", text: "Look for other cases", pts: 5, done: (q) => q.did("others") },
    { id: "spread", text: "Close the source, disinfect and notify", pts: 15, done: (q) => q.allRight("outbreak") },
    { id: "topside", text: "Call the topside doctor", pts: 5, done: (q) => q.did("telemed") },
  ],
  model: [
    "Weak pulse, sunken eyes and a very slow skin pinch mean severe dehydration. Volume is the treatment and it is urgent.",
    "Hartmann's 100 mL/kg: 30 mL/kg (1800 mL) in the first 30 minutes, then 70 mL/kg (4200 mL) over 2.5 hours. Reassess often. Start oral rehydration as soon as she can drink.",
    "Low glucose is easily missed when someone is weak and drowsy. Check it and treat it.",
    "One case of cholera is an outbreak until proven otherwise. Isolate, close the water source, use chlorine, look for others and notify on suspicion.",
  ],
};

export const s14 = {
  id: "s14", code: "S14", title: "Pins and needles after the dive", domain: "Diving medicine", place: "resus", dx: "dci", maxSecs: 3600, diving: true,
  blurb: "Tingling and weakness 20 minutes after surfacing",
  handover: "Mr Quaye, a 36-year-old commercial diver of 82 kg, surfaced 20 minutes ago after working at 32 m. He has tingling in both arms, a heavy left leg and an aching shoulder.",
  opening: { who: "Tunde", text: "He says it is just a trapped nerve and he wants some gas and air for the shoulder." },
  patients: [{ id: "p", name: "Mr Quaye", age: 36, sex: "male", weight: 82, pose: "bed", position: "sit", look: { shirt: "#22262c", trousers: "#22262c" }, v: { hr: 96, sbp: 122, dbp: 78, spo2: 97, rr: 18, pain: 5 },
    history: "Second dive of the day. 32 m for 40 minutes. He cut his last stop short because he was cold. His buddy did the same dive.",
    findings: { neuro: (p) => (p.oxygen === "nrb15" ? "Left leg power 4 of 5 and improving. Tingling in the arms is fading." : "Left leg power 3 of 5. Reduced feeling in both hands. Unsteady when standing."), breathing: "Rate 18, SpO2 97%. Equal air entry: no pneumothorax.", disability: "GCS 15. Tingling in both arms, left leg weak." } }],
  unsafe: (ev) => (ev.id === "drug" && ev.params.drug === "nitrous" ? "Nitrous oxide moves into gas bubbles and makes them grow. It must never be given after diving." : null),
  advice: "The diving doctor agrees: 100% oxygen, lying flat, fluids and the nearest chamber. Fly as low as is safe.",
  targets: (p) => ({ spo2: [p.oxygen ? 100 : 97, 3], pain: [p.oxygen === "nrb15" ? 2 : 6, 0.2], hr: [p.oxygen ? 84 : 100, 1] }),
  checklist: [
    { id: "oxygen", text: "Oxygen 15 L/min straight away, whatever the SpO2", pts: 15, critical: true, limit: 180, done: (q) => q.oxygen() },
    { id: "history", text: "Take a dive history: depth, time, stops, repeats", pts: 10, limit: 300, done: (q) => q.did("history") },
    { id: "flat", text: "Lie him flat, legs level", pts: 10, limit: 300, done: (q) => q.did("lieFlat", { legs: "level" }) },
    { id: "neuro", text: "Full neurological examination", pts: 10, done: (q) => q.did("neuro") },
    { id: "chest", text: "Listen to the chest for a pneumothorax", pts: 5, done: (q) => q.did("breathing") },
    { id: "dx", text: "Say it aloud: decompression illness", pts: 10, done: (q) => q.did("diagnose", { dx: "dci" }) },
    { id: "access", text: "IV access", pts: 5, done: (q) => q.access() },
    { id: "fluid", text: "Hartmann's 500 to 1000 mL", pts: 5, done: (q) => q.did("fluid", { type: ["hartmann", "warm"], volume: [500, 1000] }) },
    { id: "topside", text: "Call the diving doctor early", pts: 10, critical: true, limit: 900, done: (q) => q.did("telemed") },
    { id: "medevac", text: "Priority 1 to a recompression chamber, at low altitude", pts: 10, critical: true, limit: 1200, done: (q) => q.did("medevac", { priority: "p1low" }) },
    { id: "buddy", text: "Check his dive buddy too", pts: 5, done: (q) => q.did("others") },
    { id: "repeat", text: "Repeat the neurological examination after oxygen", pts: 5, done: (q) => q.n("neuro") >= 2 },
  ],
  model: [
    "Any new symptom within a day of diving is decompression illness until a diving doctor says otherwise. Do not explain it away.",
    "Give the highest oxygen concentration you can, even with normal saturations: it washes nitrogen out of the bubbles.",
    "Lie him flat, give fluids, and record a full neurological examination, then repeat it to show the trend.",
    "Never give nitrous oxide. He needs a recompression chamber, travelling at low altitude, and his buddy needs checking.",
  ],
};
