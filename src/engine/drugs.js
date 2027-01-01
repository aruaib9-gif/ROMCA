// The drug room. `conc` is the amount per mL in `unit` (or per `per` for things
// that are counted, such as tablets). Limits are single-dose safety ceilings for
// adults in this simulator, not a prescribing reference.
const v = (label, conc) => ({ label, conc });
const perfusing = (p) => !p.arrest;

export const DRUGS = [
  { id: "adrenaline", name: "Adrenaline", unit: "mg", vials: [v("1 mg in 10 mL (1:10,000)", 0.1), v("1 mg in 1 mL (1:1000)", 1)], routes: ["iv", "io", "im", "neb"], max: 1,
    danger: (p, d) => perfusing(p) && (d.route === "iv" || d.route === "io") ? "An IV or IO bolus of adrenaline was given to a patient with a pulse. It can cause a fatal arrhythmia. Give 0.5 mg IM."
      : perfusing(p) && d.route === "im" && d.dose > 0.5 ? "The adult IM dose of adrenaline is 0.5 mg." : null },
  { id: "amiodarone", name: "Amiodarone", unit: "mg", vials: [v("300 mg in 10 mL", 30), v("150 mg in 3 mL", 50)], routes: ["iv", "io"], max: 300 },
  { id: "atropine", name: "Atropine", unit: "mg", vials: [v("0.6 mg in 1 mL", 0.6)], routes: ["iv", "io"], max: 1 },
  { id: "txa", name: "Tranexamic acid", unit: "mg", vials: [v("500 mg in 5 mL", 100)], routes: ["iv", "io"], max: 1000 },
  { id: "midazolam", name: "Midazolam", unit: "mg", vials: [v("5 mg in 5 mL", 1), v("10 mg in 2 mL", 5)], routes: ["iv", "io", "im", "buccal"], max: 10 },
  { id: "glucose10", name: "Glucose 10%", unit: "g", vials: [v("10%: 50 g in 500 mL", 0.1)], routes: ["iv", "io"], max: 25 },
  { id: "glucagon", name: "Glucagon", unit: "mg", vials: [v("1 mg in 1 mL", 1)], routes: ["im"], max: 1 },
  { id: "gtn", name: "GTN spray", unit: "mcg", per: "spray", vials: [v("400 mcg per spray", 400)], routes: ["sublingual"], max: 800,
    danger: (p) => (p.v.sbp <= 90 ? "GTN was given with a systolic pressure of 90 or less. It can cause a sudden collapse." : null) },
  { id: "aspirin", name: "Aspirin", unit: "mg", per: "tablet", vials: [v("300 mg tablet", 300), v("75 mg tablet", 75)], routes: ["oral"], max: 300 },
  { id: "clopidogrel", name: "Clopidogrel", unit: "mg", per: "tablet", vials: [v("75 mg tablet", 75), v("300 mg tablet", 300)], routes: ["oral"], max: 600 },
  { id: "salbutamol", name: "Salbutamol", unit: "mg", vials: [v("5 mg in 2.5 mL nebule", 2)], routes: ["neb"], max: 5 },
  { id: "ipratropium", name: "Ipratropium", unit: "mcg", vials: [v("500 mcg in 2 mL nebule", 250)], routes: ["neb"], max: 500 },
  { id: "magnesium", name: "Magnesium sulphate", unit: "g", vials: [v("5 g in 10 mL (50%)", 0.5)], routes: ["iv", "io"], max: 4 },
  { id: "calcium", name: "Calcium chloride", unit: "g", vials: [v("1 g in 10 mL (10%)", 0.1)], routes: ["iv", "io"], max: 1 },
  { id: "hydrocortisone", name: "Hydrocortisone", unit: "mg", vials: [v("100 mg in 2 mL", 50)], routes: ["iv", "io", "im"], max: 200 },
  { id: "chlorphenamine", name: "Chlorphenamine", unit: "mg", vials: [v("10 mg in 1 mL", 10)], routes: ["iv", "im"], max: 10 },
  { id: "artesunate", name: "Artesunate", unit: "mg", vials: [v("60 mg made up to 6 mL for IV", 10)], routes: ["iv", "io"], max: 300 },
  { id: "ceftriaxone", name: "Ceftriaxone", unit: "g", vials: [v("1 g in 10 mL", 0.1)], routes: ["iv", "io"], max: 2 },
  { id: "doxycycline", name: "Doxycycline", unit: "mg", per: "capsule", vials: [v("100 mg capsule", 100)], routes: ["oral"], max: 300 },
  { id: "paracetamol", name: "Paracetamol", unit: "mg", vials: [v("1000 mg in 100 mL", 10)], routes: ["iv"], max: 1000 },
  { id: "morphine", name: "Morphine", unit: "mg", vials: [v("10 mg diluted to 10 mL", 1), v("10 mg in 1 mL", 10)], routes: ["iv", "io"], max: 10,
    danger: (p) => (p.v.sbp < 85 || p.v.gcs < 13 ? "Morphine was given to a patient who is hypotensive or drowsy." : null) },
  { id: "ketamine", name: "Ketamine", unit: "mg", vials: [v("200 mg in 20 mL", 10), v("500 mg in 10 mL", 50)], routes: ["iv", "io"], max: 40 },
  { id: "naloxone", name: "Naloxone", unit: "mcg", vials: [v("400 mcg in 1 mL", 400)], routes: ["iv", "io", "im"], max: 400 },
  { id: "ondansetron", name: "Ondansetron", unit: "mg", vials: [v("4 mg in 2 mL", 2)], routes: ["iv", "im"], max: 8 },
  { id: "nitrous", name: "Nitrous oxide and oxygen", unit: "dose", per: "dose", vials: [v("Entonox cylinder, one dose", 1)], routes: ["inhaled"], max: 1 },
];
export const DRUG = Object.fromEntries(DRUGS.map((d) => [d.id, d]));
export const ROUTES = [
  ["iv", "IV"], ["io", "IO"], ["im", "IM"], ["oral", "Oral"], ["neb", "Nebulised"], ["buccal", "Buccal"], ["sublingual", "Under tongue"], ["inhaled", "Inhaled"],
].map(([id, label]) => ({ id, label }));

export function expectedVolume(drugId, vialIndex, dose) {
  return dose / DRUG[drugId].vials[vialIndex].conc;
}

/** Whether a drug can physically be given now. Returns a message, or null. */
export function drugBlocked(p, d) {
  const drug = DRUG[d.drug];
  if (!drug) return "Choose a drug.";
  if (!drug.vials[d.vial]) return "Choose the vial by its label.";
  if (!(d.dose > 0)) return "Enter the dose.";
  if (!(d.volume > 0)) return `Enter the ${drug.per ? `number of ${drug.per}s` : "volume to draw up"}.`;
  if (!ROUTES.some((r) => r.id === d.route)) return "Choose the route.";
  if (d.route === "iv" && !p.flags.iv) return "There is no IV access yet.";
  if (d.route === "io" && !p.flags.io) return "There is no IO access yet.";
  return null;
}

/** Why giving this is a critical error. Returns a reason, or null when safe. */
export function drugDanger(p, d) {
  const drug = DRUG[d.drug];
  const allergy = (p.allergies || []).includes(d.drug);
  if (allergy) return `The patient is allergic to ${drug.name.toLowerCase()}.`;
  if (!drug.routes.includes(d.route)) return `${drug.name} must not be given by that route.`;
  if (d.route === "oral" && p.v.gcs < 13) return "An oral medicine was given to a drowsy patient, who may choke on it.";
  const right = expectedVolume(d.drug, d.vial, d.dose);
  if (Math.abs(d.volume - right) > right * 0.05 + 0.001) {
    const got = +(d.volume * drug.vials[d.vial].conc).toFixed(2);
    return `Drug calculation error: ${d.volume} ${drug.per ? `${drug.per}(s)` : "mL"} of that vial contains ${got} ${drug.unit}, not ${d.dose} ${drug.unit}.`;
  }
  if (d.dose > drug.max) return `${d.dose} ${drug.unit} is above the safe single dose of ${drug.name.toLowerCase()} here (${drug.max} ${drug.unit}).`;
  return drug.danger?.(p, d) || null;
}

/** The on-screen calculator: numbers, + - * / and brackets only. */
export function calculate(text) {
  const tokens = String(text).replace(/×/g, "*").replace(/÷/g, "/").match(/\d*\.?\d+|[-+*/()]|\S/g) || [];
  let i = 0;
  const factor = () => {
    const t = tokens[i++];
    if (t === "-") return -factor();
    if (t === "(") {
      const x = sum();
      if (tokens[i++] !== ")") throw new Error("bracket");
      return x;
    }
    if (!/^\d*\.?\d+$/.test(t || "")) throw new Error("number");
    return Number(t);
  };
  const product = () => {
    let x = factor();
    while (tokens[i] === "*" || tokens[i] === "/") x = tokens[i++] === "*" ? x * factor() : x / factor();
    return x;
  };
  const sum = () => {
    let x = product();
    while (tokens[i] === "+" || tokens[i] === "-") x = tokens[i++] === "+" ? x + product() : x - product();
    return x;
  };
  try {
    const x = sum();
    return i === tokens.length && Number.isFinite(x) ? +x.toFixed(4) : null;
  } catch {
    return null;
  }
}
