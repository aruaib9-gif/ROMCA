// The ACLS cases. Every stage says what it looks like, what the leader must do,
// and what the findings are. Doses and energies follow the ROMCA ACLS brief.
const need = (id, text, done) => ({ id, text, done });
const PULSE = need("pulse", "Check the pulse and breathing.", (q) => q.did("pulse"));
const STABLE = need("stable", "Check stability: BP, alertness, chest pain and signs of shock.", (q) => q.did("stable"));
const ADR = need("adrenaline", "Adrenaline 1 mg IV or IO with a 20 mL flush, then every 3 to 5 minutes.", (q) => q.adrenaline);
const CPR2 = need("cpr2", "Give 2 minutes of CPR, then check the rhythm.", (q) => q.flow >= 100);
const AIRWAY = need("igel", "Place an i-gel and give 1 breath every 6 seconds.", (q) => q.s.airway?.type === "igel" && q.ventilated);
const MEDEVAC = need("medevac", "Request a Priority 1 medevac.", (q) => q.did("medevac", { value: "p1" }));
const TELEMED = need("telemed", "Call the telemedicine doctor.", (q) => q.did("telemed"));
const ECG = need("ecg", "Record a 12-lead ECG.", (q) => q.did("ecg"));
const GLUCOSE = need("glucose", "Check the blood glucose.", (q) => q.did("glucose"));

const vf = ({ rhythm = "vf", shocks = 2, amio = false, cue = ["Nurse Grace", "The patient has stopped responding!"] } = {}) => ({
  rhythm, pulse: false, cue, plan: "shock", module: "m4",
  treat: `${rhythm === "pvt" ? "Pulseless VT" : "VF"}: ${shocks} shock${shocks > 1 ? "s" : ""}, CPR${amio ? ", adrenaline and amiodarone" : " and adrenaline"}`,
  needs: [
    need("shock1", "Charge to 120 to 200 J, clear everyone and shock.", (q) => q.shocks.length >= 1),
    ...(shocks > 1 ? [need("shock2", "After 2 minutes of CPR, give a 2nd shock.", (q) => q.shocks.length >= 2)] : []),
    need("adrenaline", "Adrenaline 1 mg after the 2nd shock, then every 3 to 5 minutes.", (q) => q.adrenaline),
    ...(shocks > 2 ? [need("shock3", "After 2 more minutes of CPR, give a 3rd shock.", (q) => q.shocks.length >= 3)] : []),
    ...(amio ? [need("amio", "Amiodarone 300 mg IV push after the 3rd shock (or lidocaine 1 to 1.5 mg/kg).", (q) => q.drug("amiodarone", 300, 300, { speed: "push" }).length || q.drug("lidocaine", q.p.weight, 1.5 * q.p.weight).length)] : []),
    need("cprShock", "Give 2 minutes of CPR after the shock, then check the rhythm.", (q) => q.shocks.length && q.flowSinceShock >= 100),
  ],
});
const flat = ({ rhythm = "pea", rate = 56, cause, name, fix, findings, cue = ["Nurse Grace", "I cannot feel a pulse."] }) => ({
  rhythm, rate, pulse: false, cue, plan: "noshock", module: "m5", cause, findings,
  treat: `${rhythm === "pea" ? "PEA" : "Asystole"}: CPR, adrenaline, no shock${name ? `, and treat ${name}` : ""}`,
  needs: [...(rhythm === "asystole" ? [need("leads", "Check the leads and gain before calling it asystole.", (q) => q.did("leads"))] : []), ADR, need("cause", "Look for the cause, and name it aloud (Hs and Ts).", (q) => q.did("cause", { ok: true })), ...fix, CPR2],
});
const FIX = {
  hypovolaemia: [need("fluid", "Give at least 500 mL of 0.9% sodium chloride fast.", (q) => q.all("fluid").reduce((n, e) => n + e.params.value, 0) >= 500)],
  hypoxia: [AIRWAY],
  potassium: [need("calcium", "Calcium chloride 10%, 10 mL (1 g) IV.", (q) => q.drug("calcium", 1).length), need("bicarb", "Sodium bicarbonate 8.4%, 50 mL IV.", (q) => q.drug("bicarb", 50).length)],
  toxins: [AIRWAY, need("naloxone", "Naloxone 0.4 mg, while ventilating.", (q) => q.drug("naloxone", 0.4).length)],
  tension: [need("needle", "Needle decompression of the left chest.", (q) => q.did("needle"))],
};
const BP = need("bp", "Get systolic BP above 90 and mean pressure above 65: fluid, or an adrenaline or dopamine infusion.", (q) => q.p.v.sbp > 90 && (q.p.v.sbp + 2 * q.p.v.dbp) / 3 > 65);
const supported = (q) => q.drug("adrInf", 2, 10).length || q.drug("dopamine", 5, 20).length || q.did("fluid");
const rosc = (v = {}, extra = {}) => ({
  rhythm: "sinus", pulse: true, last: true, limit: 900, plan: "post", module: "m8", treat: "ROSC recognised and post-arrest care given", cue: ["Dr Tunde", "The CO2 has jumped to 44."],
  v: { hr: 96, sbp: 84, dbp: 48, rr: 6, gcs: 4, etco2: 42, ...v }, goal: (q) => (supported(q) ? { sbp: 112, dbp: 66 } : null),
  needs: [PULSE, need("vent", "Breathe for the patient: 1 breath every 6 seconds.", (q) => q.ventilated), need("oxygen", "Adjust oxygen to keep SpO2 at 92 to 98%.", (q) => q.did("oxygen", { value: "target" })), BP, ECG, GLUCOSE, need("cool", "Start temperature control and prevent fever.", (q) => q.did("cool")), TELEMED, MEDEVAC],
  ...extra,
});
const wake = { rhythm: "sinus", pulse: true, last: true, limit: 600, plan: "post", module: "m8", treat: "Return of a pulse recognised", cue: ["Dr Tunde", "The CO2 has jumped to 44."], v: { hr: 92, sbp: 112, dbp: 68, rr: 10, gcs: 8 }, needs: [PULSE, STABLE] };

const brady = { rhythm: "sbrady", pulse: true, plan: "brady", module: "m6", threshold: 70, treat: "Bradycardia: atropine 1 mg, then pacing or an infusion", v: { hr: 36, sbp: 74, dbp: 42, spo2: 94, rr: 20, gcs: 13 } };
const ATROPINE = need("atropine", "Atropine 1 mg IV.", (q) => q.drug("atropine", 1).length);
const PACE = need("pace", "Start pacing: raise the current until every spike has a wide beat, then feel the femoral pulse. Or start a dopamine or adrenaline infusion.", (q) => q.did("femoral", { captured: true }) || q.drug("dopamine", 5, 20).length || q.drug("adrInf", 2, 10).length);
const bradyGoal = (q) => (q.drug("dopamine", 5, 20).length || q.drug("adrInf", 2, 10).length ? { hr: 68, sbp: 104, dbp: 62, gcs: 15 } : q.drug("atropine", 1).length ? { hr: 42, sbp: 78, dbp: 44 } : null);
const SYNC = (text, rhythm) => need("sync", text, (q) => q.shocks.some((e) => e.params.rhythm === rhythm && e.params.sync));
const ADENO6 = need("adeno6", "Adenosine 6 mg, fast push with a 20 mL flush.", (q) => q.drug("adenosine", 6, 6, { speed: "push" }).length);
const VAGAL = need("vagal", "Try a vagal manoeuvre first.", (q) => q.did("vagal"));
const svtFast = { rhythm: "svt", rate: 196, pulse: true, plan: "sync", module: "m7", treat: "Unstable SVT: synchronised cardioversion, 50 to 100 J", v: { hr: 196, sbp: 72, dbp: 44, gcs: 12, rr: 26, spo2: 93 }, needs: [PULSE, STABLE, SYNC("SVT is unstable: SYNC on, 50 to 100 J, clear and shock.", "svt")] };
const vtFast = { rhythm: "vt", rate: 178, pulse: true, plan: "sync", module: "m7", treat: "Unstable VT with a pulse: synchronised cardioversion, 100 J", v: { hr: 178, sbp: 70, dbp: 40, gcs: 12, rr: 26, spo2: 92 }, needs: [PULSE, STABLE, SYNC("VT is unstable: SYNC on, 100 J, clear and shock.", "vt")] };
const ASPIRIN = need("aspirin", "Aspirin 300 mg, chewed.", (q) => q.drug("aspirin", 300).length);
const NO_O2 = need("noO2", "No oxygen while SpO2 is 90% or more.", (q) => !q.p.oxygen);
const LYSIS = need("lysis", "Go through the fibrinolysis checklist for the cardiologist.", (q) => q.did("lysis"));
const opioid = { rhythm: "sbrady", rate: 48, pulse: true, plan: "vent", module: "m10", treat: "Respiratory arrest: 1 breath every 6 seconds and naloxone 0.4 mg", v: { hr: 48, sbp: 98, dbp: 58, spo2: 74, rr: 2, gcs: 3, etco2: 78 }, needs: [PULSE, need("vent", "Bag-mask or i-gel with oxygen, 1 breath every 6 seconds.", (q) => q.ventilated), need("naloxone", "Naloxone 0.4 mg IM, IV or IO.", (q) => q.drug("naloxone", 0.4).length)], findings: { pupils: "Both pupils are pinpoint.", history: "Strong opioid tablets were found in the cabin." } };

const man = (age, weight, shirt = "#5b6d78") => ({ name: "the patient", age, sex: "male", weight, cast: shirt === "#c4552d" ? "Construction_Male_03" : shirt === "#3a5a86" ? "Male_Adult_04" : age > 57 ? "Male_Adult_01" : "Male_Adult_12", look: { shirt, trousers: "#2f3a44" } });
const woman = (age, weight) => ({ name: "the patient", age, sex: "female", weight, cast: "Female_Adult_03", look: { shirt: "#8a5a7c", trousers: "#2f3a44" } });
const c = (id, code, title, handover, patient, stages, extra = {}) => ({ id, code, title, handover, patient, stages, ...extra });
const RELEASE = (text) => ["Dr Tunde", text];

export const CASES = [
  // ------------------------------------------------------------ module cases
  c("m1g", "M1", "Collapse in the corridor", "A 50-year-old cleaner has just been wheeled in after collapsing in the corridor. Nobody has started compressions. Your team of four is waiting for you.", man(50, 80), [flat({ cause: "hypovolaemia", name: "the bleeding with fluid", fix: FIX.hypovolaemia, cue: ["Nurse Grace", "He is not responding!"], findings: { history: "Black, tarry stools for three days.", listen: "Chest clear. Neck veins flat." } }), wake], { lead: true }),
  c("m1c", "M1", "Found in the changing room", "A 46-year-old fitter of 84 kg was found collapsed in the changing room and has been carried in. Your team of four is ready.", man(46, 84, "#3a5a86"), [flat({ rhythm: "asystole", cause: "hypoxia", name: "the lack of oxygen", fix: FIX.hypoxia, cue: ["Nurse Grace", "He is not responding!"], findings: { history: "He had been choking on food.", listen: "No air entry until someone breathes for him." } }), wake], { lead: true }),
  c("m4g", "M4", "Sudden collapse at breakfast", "A 55-year-old engineer of 90 kg collapsed while eating. CPR has not been started.", man(55, 90), [vf({ shocks: 3, amio: true, cue: ["Nurse Grace", "He is not responding!"] }), wake]),
  c("m4c", "M4", "No pulse on the treadmill", "A 48-year-old supervisor of 76 kg collapsed in the gym. He has just been lifted onto the bed.", man(48, 76, "#2e7d5b"), [vf({ rhythm: "pvt", shocks: 3, amio: true, cue: ["Nurse Grace", "He is not responding!"] }), wake]),
  c("m5g", "M5", "Collapse after a fall", "A 39-year-old scaffolder of 82 kg fell onto his left side and has just lost consciousness.", man(39, 82, "#c4552d"), [flat({ cause: "tension", name: "the tension pneumothorax", fix: FIX.tension, cue: ["Nurse Grace", "He has stopped moving!"], findings: { listen: "No breath sounds on the left. Neck veins full. Windpipe pushed to the right.", needle: "A rush of air. The left chest starts to move." } }), wake]),
  c("m5c", "M5", "Missed dialysis", "A 61-year-old visitor of 78 kg with kidney failure missed two dialysis sessions. He has just collapsed.", man(61, 78), [flat({ rhythm: "asystole", cause: "potassium", name: "the high potassium", fix: FIX.potassium, cue: ["Nurse Grace", "He has stopped moving!"], findings: { history: "Kidney failure. Two missed dialysis sessions.", blood: "Potassium 8.1 mmol/L. pH 7.08." } }), wake]),
  c("m6g", "M6", "Slow and dizzy", "A 58-year-old cook of 74 kg is dizzy, pale and sweating. The pulse is very slow.", woman(58, 74), [{ ...brady, last: true, goal: bradyGoal, needs: [PULSE, STABLE, ATROPINE, PACE] }]),
  c("m6c", "M6", "Heart block on night shift", "A 66-year-old consultant of 80 kg fainted twice tonight and is confused.", man(66, 80), [{ ...brady, rhythm: "chb", rate: 31, last: true, threshold: 85, goal: bradyGoal, treat: "Complete heart block: atropine, then pacing or an infusion", v: { ...brady.v, hr: 31, sbp: 70 }, needs: [PULSE, STABLE, ATROPINE, PACE] }]),
  c("m7g", "M7", "Racing heart, falling pressure", "A 34-year-old technician of 70 kg has palpitations and is becoming drowsy.", woman(34, 70), [{ ...svtFast, last: false }, { ...wake, v: { ...wake.v, rr: 16, gcs: 15 }, treat: "Sinus rhythm recognised after the shock", cue: RELEASE("The rhythm has slowed down.") }]),
  c("m7a", "M7", "Palpitations, feeling well", "A 29-year-old radio operator of 68 kg has had palpitations for 20 minutes, with no chest pain.", woman(29, 68), [{ rhythm: "svt", rate: 184, pulse: true, plan: "vagal", module: "m7", treat: "Stable SVT: vagal manoeuvre, adenosine 6 mg, then 12 mg", v: { hr: 184, sbp: 118, dbp: 74, spo2: 98, rr: 18 }, needs: [PULSE, STABLE, VAGAL, ADENO6, need("adeno12", "No change: adenosine 12 mg, fast push with a flush.", (q) => { const six = q.drug("adenosine", 6, 6, { speed: "push" })[0]; return six && q.drug("adenosine", 12, 12, { speed: "push" }).some((e) => e.t > six.t); })] }, { ...wake, treat: "Sinus rhythm recognised", v: { hr: 84, sbp: 122, dbp: 76, rr: 16, gcs: 15 }, cue: RELEASE("The rhythm has slowed down.") }]),
  c("m7b", "M7", "Wide and fast", "A 60-year-old superintendent of 88 kg with an old heart attack is grey, sweating and confused.", man(60, 88), [vtFast, { ...wake, v: { ...wake.v, rr: 16, gcs: 15 }, treat: "Sinus rhythm recognised after the shock", cue: RELEASE("The rhythm has slowed down.") }]),
  c("m7d", "M7", "Wide, fast and talking", "A 57-year-old mechanic of 80 kg has felt his heart racing for an hour. He is talking normally.", man(57, 80, "#3a5a86"), [{ rhythm: "vt", rate: 156, pulse: true, last: true, plan: "slowamio", module: "m7", treat: "Stable wide regular tachycardia: amiodarone 150 mg over 10 minutes and expert advice", v: { hr: 156, sbp: 116, dbp: 72, spo2: 97, rr: 18 }, needs: [PULSE, STABLE, need("amio150", "Amiodarone 150 mg over 10 minutes.", (q) => q.drug("amiodarone", 150, 150, { speed: "slow" }).length), ECG, TELEMED] }]),
  c("m8g", "M8", "A pulse is back", "A 52-year-old rigger of 86 kg has just got a pulse back after 8 minutes of VF. An i-gel and an IV line are in place.", man(52, 86, "#c4552d"), [rosc()], { flags: { pads: true, monitor: true, iv: true, igel: true } }),
  c("m8c", "M8", "After the arrest", "A 63-year-old captain of 78 kg has just got a pulse back after 12 minutes of CPR. An i-gel and an IV line are in place.", man(63, 78, "#2b3b63"), [rosc({ sbp: 76, dbp: 42, hr: 108 }, { findings: { ecg: "ST elevation in V1 to V4: an anterior heart attack.", glucose: "Glucose 11.2 mmol/L." } })], { flags: { pads: true, monitor: true, iv: true, igel: true } }),
  c("m9g", "M9", "Crushing chest pain", "A 54-year-old welder of 84 kg has had crushing chest pain for 40 minutes.", man(54, 84, "#c4552d"), [{ rhythm: "sinus", pulse: true, last: true, plan: "acs", module: "m9", treat: "Heart attack: ECG, aspirin, expert advice, medevac", v: { hr: 88, sbp: 138, dbp: 84, spo2: 96, rr: 18, pain: 8 }, findings: { ecg: "ST elevation in V2 to V5: an anterior heart attack.", history: "No allergies, no bleeding, no recent surgery." }, needs: [STABLE, ECG, ASPIRIN, NO_O2, TELEMED, LYSIS, MEDEVAC] }]),
  c("m9c", "M9", "Chest pain and a low pressure", "A 62-year-old radio officer of 76 kg has chest pain, is sweating and feels faint.", man(62, 76), [{ rhythm: "sinus", pulse: true, last: true, rvInfarct: true, plan: "acs", module: "m9", treat: "Inferior heart attack with right ventricular infarct: no GTN", v: { hr: 64, sbp: 94, dbp: 58, spo2: 95, rr: 18, pain: 7 }, findings: { ecg: "ST elevation in II, III and aVF, and in V4R: an inferior heart attack with right ventricular infarct.", listen: "Chest clear. Neck veins full." }, needs: [STABLE, ECG, ASPIRIN, NO_O2, TELEMED, LYSIS, MEDEVAC] }]),
  c("m10g", "M10", "Blue and barely breathing", "A 31-year-old steward of 70 kg was found in bed, blue and hardly breathing.", man(31, 70), [{ ...opioid, last: true, goal: (q) => (q.drug("naloxone", 0.4).length ? { rr: 12, gcs: 13 } : null) }]),
  c("m10a", "M10", "Words that will not come", "A 64-year-old logistics manager of 72 kg suddenly cannot find words. Her right arm is weak.", woman(64, 72), [{ rhythm: "af", rate: 88, pulse: true, last: true, plan: "stroke", module: "m10", treat: "Stroke: BE-FAST, last known well, glucose, nothing by mouth, medevac", v: { hr: 88, sbp: 168, dbp: 94, spo2: 96, rr: 16 }, findings: { befast: "Right side of the face droops, the right arm drifts down and speech is slurred.", lkw: "Her cabin mate spoke to her normally at 07:40, 50 minutes ago.", glucose: "Glucose 6.4 mmol/L." }, needs: [STABLE, need("befast", "Do the BE-FAST stroke check.", (q) => q.did("befast")), need("lkw", "Ask when she was last known well.", (q) => q.did("lkw")), GLUCOSE, need("nbm", "Nothing by mouth until a swallow screen.", (q) => q.did("nbm")), TELEMED, MEDEVAC] }]),
  c("m10b", "M10", "Breathing twice a minute", "A 42-year-old roustabout of 82 kg was found slumped in the toilet. He has a pulse.", man(42, 82, "#c4552d"), [{ ...opioid, last: true, goal: (q) => (q.drug("naloxone", 0.4).length ? { rr: 12, gcs: 13 } : null) }]),
  // ---------------------------------------------------------------- megacodes
  c("a1", "A1", "The slow pulse", "A 59-year-old storekeeper of 80 kg with stomach pain is pale, faint and very slow. You are the team leader.", man(59, 80), [
    { ...brady, goal: bradyGoal, needs: [PULSE, STABLE, ATROPINE, PACE] }, vf({ rhythm: "pvt", cue: ["Nurse Grace", "He has gone limp!"] }),
    flat({ cause: "hypovolaemia", name: "the blood loss with fluid", fix: FIX.hypovolaemia, findings: { history: "Three days of black stools. He takes ibuprofen for his knee.", listen: "Chest clear. Neck veins flat.", blood: "Haemoglobin 5.9. Potassium 4.4." } }), rosc()], { lead: true }),
  c("a2", "A2", "The racing pulse", "A 37-year-old technician of 72 kg has had palpitations for 30 minutes. She is talking to you. You are the team leader.", woman(37, 72), [
    { rhythm: "svt", rate: 188, pulse: true, plan: "vagal", module: "m7", treat: "Stable SVT: vagal manoeuvre, then adenosine 6 mg", v: { hr: 188, sbp: 112, dbp: 70, spo2: 97, rr: 20 }, needs: [PULSE, STABLE, VAGAL, ADENO6] },
    { ...svtFast, cue: ["Nurse Grace", "She is getting drowsy, and her pressure is dropping!"] }, vf({ cue: ["Nurse Grace", "She is not breathing!"] }),
    flat({ rhythm: "asystole", cause: "hypoxia", name: "the lack of oxygen", fix: FIX.hypoxia, cue: ["Dr Tunde", "The line looks flat."], findings: { listen: "The chest hardly moves with the mask.", blood: "Oxygen level very low. Potassium 4.1." } }), rosc()], { lead: true }),
  c("a3", "A3", "Chest pain at the workshop", "A 56-year-old foreman of 88 kg has had crushing chest pain for 30 minutes. You are the team leader.", man(56, 88), [
    { rhythm: "sinus", pulse: true, plan: "acs", module: "m9", treat: "Heart attack: ECG, aspirin, expert advice", v: { hr: 92, sbp: 132, dbp: 82, spo2: 96, rr: 18, pain: 8 }, findings: { ecg: "ST elevation in V1 to V4: an anterior heart attack." }, needs: [STABLE, ECG, ASPIRIN, NO_O2, TELEMED] },
    vf({ shocks: 3, amio: true }), rosc({ sbp: 72, dbp: 40 }, { findings: { ecg: "ST elevation in V1 to V4." } })], { lead: true }),
  c("a4", "A4", "Grey and confused", "A 62-year-old rigging supervisor of 84 kg is grey, sweating and confused. You are the team leader.", man(62, 84, "#c4552d"), [
    vtFast, vf({ rhythm: "pvt", cue: ["Nurse Grace", "He has lost his pulse!"] }),
    flat({ rhythm: "asystole", cause: "hypoxia", name: "the lack of oxygen", fix: FIX.hypoxia, cue: ["Dr Tunde", "The line looks flat."], findings: { listen: "The chest hardly moves with the mask.", blood: "Oxygen level very low. Potassium 4.3." } }), rosc()], { lead: true }),
  c("a5", "A5", "Found in the cabin", "A 33-year-old cook of 74 kg was found in bed, blue and hardly breathing. You are the team leader.", man(33, 74), [
    opioid, flat({ cause: "toxins", name: "the opioid and the airway", fix: FIX.toxins, findings: opioid.findings }), vf({ shocks: 1, cue: ["Dr Tunde", "The trace has changed."] }), rosc()], { lead: true }),
  c("a6", "A6", "Weak after missed dialysis", "A 60-year-old visitor of 76 kg with kidney failure is weak, faint and slow. You are the team leader.", man(60, 76), [
    { rhythm: "hyperk", rate: 38, pulse: true, plan: "calcium", module: "m5", treat: "High potassium with a slow pulse: calcium chloride 10 mL", v: { hr: 38, sbp: 78, dbp: 44, spo2: 95, rr: 20, gcs: 13 }, findings: { history: "Kidney failure. Two missed dialysis sessions.", ecg: "Tall pointed T waves, wide QRS and no P waves.", blood: "Potassium 7.9 mmol/L." }, needs: [PULSE, STABLE, ECG, FIX.potassium[0]] },
    flat({ cause: "potassium", name: "the high potassium", fix: FIX.potassium, findings: { history: "Kidney failure. Two missed dialysis sessions.", blood: "Potassium 8.0 mmol/L. pH 7.05." } }), vf({ shocks: 1, cue: ["Dr Tunde", "The trace has changed."] }), rosc()], { lead: true }),
  c("a7", "A7", "Fainting on the stairs", "A 68-year-old consultant of 80 kg has fainted three times today. You are the team leader.", man(68, 80), [
    { ...brady, rhythm: "chb", rate: 30, threshold: 65, treat: "Complete heart block: atropine, then pacing with capture", v: { ...brady.v, hr: 30, sbp: 70 }, needs: [PULSE, STABLE, ATROPINE, need("paceOn", "Start pacing: raise the current until every spike has a wide beat, then feel the femoral pulse.", (q) => q.did("femoral", { captured: true }))] },
    { ...brady, rhythm: "chb", rate: 30, threshold: 105, plan: "capture", treat: "Failed capture: raise the current and confirm the pulse", v: { hr: 30, sbp: 70, dbp: 40, gcs: 12 }, cue: ["Dr Tunde", "He is faint again. Look at the pacer spikes."], needs: [PULSE, STABLE, need("recapture", "The spikes have no beat after them. Raise the current until capture returns, then feel the femoral pulse.", (q) => q.did("femoral", { captured: true }))] },
    vf(), rosc()], { lead: true }),
  c("a8", "A8", "The irregular pulse", "A 65-year-old driver of 82 kg is breathless, drowsy and has an irregular pulse. You are the team leader.", man(65, 82, "#3a5a86"), [
    { rhythm: "af", rate: 168, pulse: true, plan: "sync", module: "m7", treat: "Unstable atrial fibrillation: synchronised cardioversion, 120 to 200 J", v: { hr: 168, sbp: 74, dbp: 44, spo2: 92, rr: 28, gcs: 12 }, needs: [PULSE, STABLE, SYNC("AF is unstable: SYNC on, 120 to 200 J, clear and shock.", "af")] },
    { rhythm: "torsades", rate: 220, pulse: true, plan: "poly", module: "m7", treat: "Torsades: unsynchronised shock and magnesium 2 g", v: { hr: 220, sbp: 62, dbp: 36, spo2: 90, rr: 24, gcs: 10 }, cue: ["Dr Tunde", "The rhythm has changed again!"], needs: [PULSE, STABLE, need("magnesium", "Magnesium sulfate 2 g IV.", (q) => q.drug("magnesium", 2).length), need("unsync", "Turn SYNC off: unsynchronised shock at 120 to 200 J.", (q) => q.shocks.some((e) => e.params.rhythm === "torsades"))] },
    vf(), rosc()], { lead: true }),
];
export const CASE = Object.fromEntries(CASES.map((x) => [x.id, x]));
export const MEGACODES = ["a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8"];
