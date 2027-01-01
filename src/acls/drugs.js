// ACLS medicines, with the strengths and doses in the ROMCA ACLS brief.
// conc is units per mL. range is the normal dose, used to catch ten-fold errors.
const v = (label, conc) => ({ label, conc });
export const ROUTES = { iv: "IV", io: "IO", im: "IM", oral: "By mouth", sl: "Under the tongue" };
const V = ["iv", "io"];
export const DRUGS = [
  { id: "adrenaline", name: "Adrenaline", unit: "mg", vials: [v("1 mg in 10 mL", 0.1), v("1 mg in 1 mL", 1)], routes: [...V, "im"], range: () => [1, 1] },
  { id: "amiodarone", name: "Amiodarone", unit: "mg", vials: [v("300 mg in 10 mL", 30)], routes: V, speeds: true, range: () => [150, 300] },
  { id: "lidocaine", name: "Lidocaine", unit: "mg", vials: [v("20 mg/mL", 20)], routes: V, range: (kg) => [0.5 * kg, 1.5 * kg] },
  { id: "atropine", name: "Atropine", unit: "mg", vials: [v("1 mg in 10 mL", 0.1)], routes: V, range: () => [1, 1] },
  { id: "adenosine", name: "Adenosine", unit: "mg", vials: [v("6 mg in 2 mL", 3)], routes: V, speeds: true, range: () => [6, 12] },
  { id: "calcium", name: "Calcium chloride 10%", unit: "g", vials: [v("1 g in 10 mL", 0.1)], routes: V, range: () => [1, 1] },
  { id: "bicarb", name: "Sodium bicarbonate 8.4%", unit: "mmol", vials: [v("50 mmol in 50 mL", 1)], routes: V, range: () => [50, 50] },
  { id: "magnesium", name: "Magnesium sulfate", unit: "g", vials: [v("2 g in 10 mL", 0.2)], routes: V, range: () => [2, 2] },
  { id: "glucose", name: "Glucose 10%", unit: "g", vials: [v("10 g in 100 mL", 0.1)], routes: V, range: () => [10, 25] },
  { id: "naloxone", name: "Naloxone", unit: "mg", vials: [v("0.4 mg in 1 mL", 0.4)], routes: [...V, "im"], range: () => [0.4, 0.4] },
  { id: "aspirin", name: "Aspirin", unit: "mg", vials: [v("300 mg tablet", 300)], routes: ["oral"], per: "tablet", range: () => [300, 300] },
  { id: "gtn", name: "Glyceryl trinitrate (GTN)", unit: "mg", vials: [v("0.4 mg per spray", 0.4)], routes: ["sl"], per: "spray", range: () => [0.4, 0.4] },
  { id: "dopamine", name: "Dopamine infusion", unit: "micrograms/kg/min", infusion: true, routes: V, range: () => [5, 20] },
  { id: "adrInf", name: "Adrenaline infusion", unit: "micrograms/min", infusion: true, routes: V, range: () => [2, 10] },
];
export const DRUG = Object.fromEntries(DRUGS.map((d) => [d.id, d]));
export const say = (o) => { const d = DRUG[o.drug]; return `${d.name} ${+Number(o.dose).toFixed(2)} ${d.unit} ${ROUTES[o.route]}${d.speeds ? (o.speed === "push" ? ", fast push" : ", over 10 minutes") : ""}`; };
export const needsFlush = (d) => !d.infusion && !d.per;
export function tenfold(o, kg) {
  const [lo, hi] = DRUG[o.drug].range(kg);
  return o.dose >= hi * 9.9 || o.dose <= lo / 9.9;
}
/** A reason the order cannot be carried out as spoken, or null. */
export function orderProblem(o, p) {
  const d = DRUG[o.drug];
  if (!d) return "Choose a medicine.";
  if (!d.infusion && !d.vials[o.vial]) return "Read the label and choose a strength.";
  if (!(o.dose > 0)) return `Enter the dose in ${d.unit}.`;
  if (!d.infusion && !(o.volume > 0)) return d.per ? `Enter the number of ${d.per}s.` : "Enter the volume in mL.";
  if (!d.routes.includes(o.route)) return "Choose a route this medicine can go by.";
  if (d.speeds && !["push", "slow"].includes(o.speed)) return "Say how fast to give it.";
  if (V.includes(o.route) && !p.flags[o.route]) return `There is no ${o.route.toUpperCase()} line yet. Ask someone to place one.`;
  if (o.route === "oral" && p.v.gcs < 14) return "The patient is not awake enough to swallow.";
  if (!d.infusion) {
    const real = o.volume * d.vials[o.vial].conc;
    if (Math.abs(real - o.dose) > o.dose * 0.03) return `${o.volume} ${d.per || "mL"} of that strength is ${+real.toFixed(2)} ${d.unit}, not ${o.dose} ${d.unit}. Say the order again.`;
  }
  return null;
}
