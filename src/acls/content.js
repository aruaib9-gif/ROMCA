// Teaching cards, self-check, written test and reference cards for ROMCA ACLS.
// Clinical facts come from the ROMCA ACLS brief (AHA 2025 aligned).
export const NOTICE = "Simulation-based ROMCA training and assessment. This is not an American Heart Association ACLS provider card.";
/** Turn on only when an ACLS instructor or the clinical director has signed the course off. */
export const SIGNED_OFF = false;

export const SKILLS = [
  ["cpr", "High-quality CPR", ["m1"]], ["bvm", "Bag-valve-mask ventilation", ["m2"]], ["rhythm", "Rhythm recognition", ["m3"]], ["defib", "Defibrillation", ["m4"]], ["sync", "Synchronised cardioversion", ["m7"]],
  ["pacing", "Pacing", ["m6"]], ["drugs", "Arrest drugs", ["m4", "m5"]], ["causes", "Reversible causes", ["m5"]], ["post", "Post-arrest care", ["m8"]], ["lead", "Leading a team", ["m1"]],
].map(([id, label, modules]) => ({ id, label, modules }));

const t = (h, ...points) => ({ h, points });
export const MODULES = [
  { id: "m1", title: "High-quality CPR and the code team", guided: ["m1g"], check: ["m1c"], teach: [
    t("Good compressions", "100 to 120 a minute, 5 to 6 cm deep, with full recoil.", "Keep every pause under 10 seconds. Aim for compressions more than 80% of the time.", "Change compressor every 2 minutes, before the depth drops."),
    t("Breaths", "No advanced airway: 30 compressions, then 2 breaths.", "With an i-gel or tube: 1 breath every 6 seconds while compressions continue.", "Just enough to see the chest rise. Too much air cuts blood flow."),
    t("Lead the team", "Give each person a named job in the first minute. Wait for them to repeat it.", "Say the rhythm and the plan aloud at every rhythm check.", "Ask for ideas, ask for a summary, and stop anything unsafe."),
    t("CO2 tells you how CPR is going", "EtCO2 under 10 mmHg (1.3 kPa) during CPR means the compressions need to improve.", "A sudden jump towards 40 mmHg often means the heart has started again.")] },
  { id: "m2", title: "Airway and ventilation", drill: "airway", teach: [
    t("Open, clear, measure", "Head tilt and chin lift, or jaw thrust if the neck may be injured.", "Suction what you can see.", "An oropharyngeal airway runs from the corner of the mouth to the angle of the jaw. Use it only with no gag reflex."),
    t("Bag-mask", "Two people are better than one: one holds the seal, one squeezes.", "Squeeze over 1 second, and stop when the chest rises."),
    t("i-gel sizes", "Size 3: 30 to 60 kg. Size 4: 50 to 90 kg. Size 5: over 90 kg.", "Confirm with chest rise, both sides of the chest and a CO2 wave."),
    t("Rate", "Advanced airway in arrest, or not breathing with a pulse: 1 breath every 6 seconds (10 a minute).")] },
  { id: "m3", title: "Rhythm recognition", drill: "rhythm", teach: [
    t("Ask five questions", "Is there a pulse? Look at the patient before the screen.", "Is it fast or slow?", "Is it regular?", "Is the QRS narrow or wide?", "Is there a P wave before every QRS?"),
    t("The check", "You see 30 strips. You need 27 right, with no mistake on VF, pulseless VT, asystole or PEA.")] },
  { id: "m4", title: "VF and pulseless VT", guided: ["m4g"], check: ["m4c"], teach: [
    t("Shock", "120 to 200 J biphasic, or the maximum if you do not know the machine.", "Compress while it charges. Clear everyone, look, then shock.", "Go straight back to compressions for 2 minutes. Do not check for a pulse first."),
    t("Medicines", "Adrenaline 1 mg after the 2nd shock, then every 3 to 5 minutes.", "Amiodarone 300 mg after the 3rd shock. A second dose is 150 mg.", "Or lidocaine 1 to 1.5 mg/kg, then 0.5 to 0.75 mg/kg.", "Follow every IV medicine with a 20 mL flush."),
    t("SYNC must be off", "In VF there is no R wave, so a machine in SYNC mode will not fire.")] },
  { id: "m5", title: "Asystole and PEA", guided: ["m5g"], check: ["m5c"], teach: [
    t("No shock", "CPR, and adrenaline 1 mg as soon as you can, then every 3 to 5 minutes.", "Flat line? Check the leads, the gain and a second view."),
    t("The Hs", "Hypovolaemia, hypoxia, hydrogen ion (acidosis), low or high potassium, hypothermia."),
    t("The Ts", "Tension pneumothorax, tamponade, toxins, thrombosis in the lungs, thrombosis in the heart."),
    t("Find it, name it, treat it", "High potassium: calcium chloride 10%, 10 mL, and sodium bicarbonate 50 mL.", "Tension pneumothorax: needle decompression. Blood loss: fast fluid. Low oxygen: secure the airway.")] },
  { id: "m6", title: "Bradycardia and pacing", guided: ["m6g"], check: ["m6c"], teach: [
    t("Is the patient unstable?", "Low BP, confusion, chest pain, signs of shock or heart failure.", "Stable: watch and find the cause."),
    t("Treat", "Atropine 1 mg every 3 to 5 minutes, up to 3 mg.", "If it fails: pacing, dopamine 5 to 20 micrograms/kg/min, or adrenaline 2 to 10 micrograms/min."),
    t("Pacing", "Set the rate, then raise the current until every spike has a wide beat. That is electrical capture.", "Feel the femoral pulse. That is mechanical capture, and you need both.")] },
  { id: "m7", title: "Tachycardia with a pulse", guided: ["m7g", "m7d"], check: ["m7a", "m7b"], teach: [
    t("Unstable: cardiovert", "Check the pulse and stability first. Press SYNC and see a mark on each R wave.", "Narrow and regular: 50 to 100 J. Narrow and irregular: 120 to 200 J. Wide and regular: 100 J.", "Press SYNC again after every shock."),
    t("Stable and narrow", "Vagal manoeuvre first. Then adenosine 6 mg, fast push with a flush. Then 12 mg."),
    t("Stable and wide", "Amiodarone 150 mg over 10 minutes, and expert advice."),
    t("Polymorphic VT (torsades)", "Magnesium 2 g, and an unsynchronised shock if unstable. SYNC cannot follow this rhythm.")] },
  { id: "m8", title: "Post-cardiac arrest care", guided: ["m8g"], check: ["m8c"], teach: [
    t("Breathing", "SpO2 92 to 98%. 1 breath every 6 seconds, with normal CO2."),
    t("Circulation", "Systolic BP above 90 and mean pressure above 65 mmHg. Use fluid or an infusion.", "12-lead ECG as soon as you can."),
    t("Brain and next steps", "Check glucose. Control temperature and prevent fever.", "Treat the cause. Call telemedicine and ask for a Priority 1 medevac.")] },
  { id: "m9", title: "Acute coronary syndromes", guided: ["m9g"], check: ["m9c"], teach: [
    t("First 10 minutes", "12-lead ECG within 10 minutes of arrival. Aspirin 300 mg.", "Oxygen only if SpO2 is under 90%."),
    t("GTN", "Only if systolic BP is above 90 and there is no right ventricular infarct.", "Inferior heart attack? Record V4R before you think about GTN."),
    t("Open the artery", "Fibrinolysis only on the cardiologist's advice, with the checklist.", "Otherwise medevac to a hospital that can do PCI.")] },
  { id: "m10", title: "Stroke and respiratory arrest", guided: ["m10g"], check: ["m10a", "m10b"], teach: [
    t("Stroke", "BE-FAST: balance, eyes, face, arms, speech, time.", "Ask when they were last known well. Check glucose.", "Nothing by mouth until a swallow screen. Priority 1 medevac."),
    t("Not breathing, but there is a pulse", "1 breath every 6 seconds. Check the pulse every 2 minutes.", "Suspected opioid: naloxone 0.4 mg, but breathe for the patient first.")] },
];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m]));

// Topics used for test scores, with the modules that teach them.
export const TOPICS = { cpr: ["CPR", ["m1", "m2"]], arrest: ["Arrest algorithms", ["m4", "m5"]], brady: ["Bradycardia", ["m6"]], tachy: ["Tachycardia", ["m7"]], post: ["Post-arrest", ["m8"]], acs: ["ACS and stroke", ["m9", "m10"]] };
// The right answer is first here. The test shuffles the options.
const q = (topic, text, options, why) => ({ topic, text, options, why });
export const QUESTIONS = [
  q("cpr", "What is the compression rate for an adult?", ["100 to 120 per minute", "80 to 100 per minute", "120 to 140 per minute", "60 to 80 per minute"], "Slower gives too little flow. Faster does not let the heart fill."),
  q("cpr", "What is the compression depth for an adult?", ["5 to 6 cm", "3 to 4 cm", "7 to 8 cm", "As deep as possible"], "5 to 6 cm with full recoil moves blood without extra injury."),
  q("cpr", "What is the longest acceptable pause in compressions for a rhythm check or shock?", ["Under 10 seconds", "15 seconds", "20 seconds", "30 seconds"], "Blood flow to the heart and brain falls at once when you stop."),
  q("cpr", "How often do you give a breath during CPR once an advanced airway is in place?", ["1 breath every 6 seconds", "1 breath every 2 seconds", "2 breaths after every 30 compressions", "1 breath every 15 seconds"], "Compressions carry on without a pause, with 10 breaths a minute."),
  q("cpr", "EtCO2 stays below 10 mmHg (1.3 kPa) during CPR. What should the leader do?", ["Improve compression quality", "Give sodium bicarbonate", "Stop resuscitation", "Give a shock"], "Low CO2 means little blood is reaching the lungs."),
  q("arrest", "The defibrillator is attached and shows VF. What is the next step?", ["Shock, then resume CPR at once", "Give adrenaline first", "Check for a pulse for 20 seconds", "Give amiodarone first"], "An early shock is the treatment for VF, and CPR follows at once."),
  q("arrest", "Under the AHA algorithm, when is the first adrenaline given in VF?", ["After the 2nd shock", "Before the 1st shock", "After the 5th shock", "Only after ROSC"], "Shocks come first. Adrenaline follows the 2nd shock, then every 3 to 5 minutes."),
  q("arrest", "What is the adrenaline dose and interval in cardiac arrest?", ["1 mg IV every 3 to 5 minutes", "0.5 mg every 10 minutes", "1 mg once only", "3 mg every 2 minutes"], "1 mg every 3 to 5 minutes, each followed by a 20 mL flush."),
  q("arrest", "What is the first dose of amiodarone for refractory VF or pulseless VT?", ["300 mg IV bolus", "150 mg over 10 minutes", "900 mg over 24 hours", "50 mg"], "300 mg after the 3rd shock. The second dose is 150 mg."),
  q("arrest", "What is the alternative to amiodarone for refractory VF?", ["Lidocaine 1 to 1.5 mg/kg", "Adenosine 6 mg", "Atropine 1 mg", "Magnesium 10 g"], "Lidocaine 1 to 1.5 mg/kg, then 0.5 to 0.75 mg/kg."),
  q("arrest", "What is the correct treatment for asystole?", ["CPR and adrenaline as soon as possible; no shock", "Shock at 200 J", "Atropine 3 mg", "Synchronised cardioversion"], "A flat line has nothing to reset, so a shock does not help."),
  q("arrest", "Which describes PEA?", ["Organised electrical activity on the monitor with no pulse", "A flat line", "VF with a pulse", "Sinus rhythm with a normal BP"], "The screen looks alive but the patient has no pulse. Check the patient."),
  q("arrest", "A patient with kidney failure arrests after peaked T waves. Which drug treats the cause?", ["Calcium chloride", "Amiodarone", "Atropine", "Adenosine"], "Calcium protects the heart from high potassium."),
  q("arrest", "PEA after chest trauma, with absent breath sounds on one side and distended neck veins. What is the treatment?", ["Needle decompression", "Adenosine", "Pacing", "Sodium bicarbonate"], "These are the signs of a tension pneumothorax."),
  q("brady", "What is the first drug for symptomatic bradycardia with low BP?", ["Atropine 1 mg, repeat up to 3 mg", "Adenosine 6 mg", "Amiodarone 300 mg", "Adrenaline 1 mg bolus"], "Atropine 1 mg every 3 to 5 minutes, up to 3 mg."),
  q("brady", "Atropine has not worked and BP stays low. What is next?", ["Transcutaneous pacing or a dopamine or adrenaline infusion", "More atropine, up to a total dose of 10 mg", "Synchronised cardioversion at 100 J", "Observe and repeat the BP in 30 minutes"], "Pace, or start dopamine 5 to 20 micrograms/kg/min or adrenaline 2 to 10 micrograms/min."),
  q("tachy", "Stable regular narrow-complex tachycardia: vagal manoeuvres fail. What is next?", ["Adenosine 6 mg rapid IV push with a flush", "Defibrillation 200 J", "Atropine 1 mg", "Amiodarone 300 mg bolus"], "Adenosine is cleared in seconds, so it needs a fast push and a flush."),
  q("tachy", "What is the second dose of adenosine if the first fails?", ["12 mg", "6 mg", "3 mg", "24 mg"], "6 mg first, then 12 mg."),
  q("tachy", "Regular wide-complex tachycardia with a pulse, BP 70/40 and confusion. What is the treatment?", ["Synchronised cardioversion", "Adenosine and observe", "Oral beta blocker", "Unsynchronised shock at 360 J without checking the pulse"], "Low BP and confusion mean unstable: SYNC on, 100 J."),
  q("tachy", "Polymorphic VT with no pulse. What is the treatment?", ["Unsynchronised defibrillation and CPR", "Synchronised cardioversion at 50 J", "Adenosine 6 mg", "Atropine 1 mg"], "SYNC cannot find a steady R wave in this rhythm."),
  q("tachy", "Which drug treats torsades de pointes?", ["Magnesium sulfate 2 g IV", "Adenosine 12 mg", "Atropine 1 mg", "Calcium chloride 10 mL"], "Magnesium 2 g IV."),
  q("post", "What is the oxygen saturation target after ROSC?", ["92 to 98%", "100%", "85 to 88%", "Any value above 80%"], "Too little harms the brain, and too much can as well."),
  q("post", "What is the blood pressure target after ROSC?", ["Systolic above 90 mmHg and mean above 65 mmHg", "Systolic above 160 mmHg", "Systolic 60 to 70 mmHg", "No target"], "The brain and heart need steady flow after an arrest."),
  q("acs", "What is the time limit for a 12-lead ECG in chest pain?", ["Within 10 minutes", "Within 1 hour", "Only if pain continues", "After medevac"], "The ECG decides whether the artery must be opened."),
  q("acs", "Which time decides whether clot-busting treatment may still be possible in a stroke?", ["Time last known well", "Time of arrival in the ER", "Time of the first telemedicine call", "Time of the first meal"], "The treatment window is counted from when the patient was last known well."),
];

export const CARDS = [
  { h: "Cardiac arrest: VF or pulseless VT", points: ["CPR, pads on, shock 120 to 200 J.", "CPR for 2 minutes. IV or IO.", "Shock 2. CPR. Adrenaline 1 mg, then every 3 to 5 minutes.", "Shock 3. CPR. Amiodarone 300 mg, or lidocaine 1 to 1.5 mg/kg.", "Keep going every 2 minutes. Treat the cause."] },
  { h: "Cardiac arrest: asystole or PEA", points: ["CPR. Adrenaline 1 mg as soon as you can, then every 3 to 5 minutes.", "No shock. Check leads in asystole.", "Find and treat the Hs and Ts."] },
  { h: "Bradycardia with poor perfusion", points: ["Atropine 1 mg every 3 to 5 minutes, up to 3 mg.", "Pacing, or dopamine 5 to 20 micrograms/kg/min, or adrenaline 2 to 10 micrograms/min."] },
  { h: "Tachycardia with a pulse", points: ["Unstable: synchronised cardioversion. Narrow regular 50 to 100 J, narrow irregular 120 to 200 J, wide regular 100 J.", "Stable narrow regular: vagal, adenosine 6 mg, then 12 mg.", "Stable wide regular: amiodarone 150 mg over 10 minutes and expert advice.", "Torsades: magnesium 2 g. Unstable: unsynchronised shock."] },
  { h: "After ROSC", points: ["SpO2 92 to 98%, normal CO2, 1 breath every 6 seconds.", "Systolic above 90, mean above 65 mmHg.", "ECG, glucose, no fever, treat the cause, Priority 1 medevac."] },
];
export const GLOSSARY = [["Asystole", "No electrical activity in the heart."], ["Capture", "The heart answers a pacing spike. Electrical capture is on the screen. Mechanical capture is a pulse."], ["Cardioversion", "A shock timed to the R wave, for a patient with a pulse."], ["Compression fraction", "The share of the arrest time spent compressing."], ["EtCO2", "Carbon dioxide at the end of a breath."], ["IO", "A needle into bone, used when a vein cannot be found."], ["PCI", "Opening a blocked heart artery in hospital."], ["PEA", "A rhythm on the screen but no pulse."], ["ROSC", "Return of spontaneous circulation: the pulse is back."], ["SVT", "A fast, narrow rhythm that starts above the ventricles."], ["VF and VT", "Ventricular fibrillation and ventricular tachycardia."]];
