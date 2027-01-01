// Where everything is, in metres. x runs left to right, z towards the yard.
export const WALLS = [
  [-12, -5, 11, -5], [-12, -5, -12, 5], [11, -5, 11, 5],
  [-12, 5, -1.2, 5], [1.2, 5, 11, 5],
  [-4.5, -5, -4.5, 0.6], [-4.5, 3, -4.5, 5],
  [4.5, -5, 4.5, 0.6], [4.5, 3, 4.5, 5],
];
export const BOXES = [ // colliders for furniture: centre x, z, width, depth
  [0, -1.2, 1, 2.2], [2.6, -3.9, 1.1, 0.7], [-2.9, -3.9, 1.6, 0.6], [-11.2, -0.5, 0.7, 4.4], [-8.2, -4.4, 3.4, 0.7],
  [7.8, -4.4, 5.4, 0.7], [10.5, 0, 0.7, 4.5], [-6.5, 19, 4.6, 4.6], [6.5, 20.5, 7, 3.2],
];
export const WORLD = { minX: -14, maxX: 14, minZ: -6, maxZ: 23 };

export const SPOTS = {
  waiting: { patient: [-8, 0, -0.6], chair: [-8, 0, -3.95], start: [-7.4, 2.6, 0.12], ngozi: [-6, 0, -1], tunde: [-10, 0, 1.4] },
  resus: { patient: [0, 0, -1.3], chair: [0, 0, -1.3], start: [0, 2.4, 0], ngozi: [1.5, 0, -1.6], tunde: [-1.8, 0, -0.6], ada: [1.5, 0, -1.2], musa: [1.35, 0, -2.5], grace: [-1.6, 0, -0.5], dr: [-1.9, 0, -2] },
  drugroom: { patient: [7.6, 0, -3.6], chair: [7.6, 0, -3.6], start: [7.4, 1, 0], ngozi: [9.2, 0, -1.8], tunde: [5.6, 0, 1.8] },
  deck: { patient: [-2, 0, 13], chair: [-2, 0, 13], start: [0, 9, Math.PI], ngozi: [3, 0, 11.5], tunde: [-5.6, 0, 10.6] },
};
const YARD = { a: [-1.6, 0, 13], b: [1.4, 0, 13.4], c1: [-4, 0, 11.6], c2: [-2.4, 0, 14.4], c3: [0, 0, 13], c4: [2.4, 0, 14.4], c5: [4.4, 0, 12.6], c6: [-0.4, 0, 16.6], c7: [5.8, 0, 14.4], c8: [3, 0, 17.4] };

/** Chest position of a patient; the body is laid out around this point. */
export function patientSpot(scenario, p) {
  if (scenario.place === "deck") return YARD[p.id] || SPOTS.deck.patient;
  return p.pose === "chair" ? SPOTS[scenario.place].chair : SPOTS[scenario.place].patient;
}
export const inTank = { a: [-4.9, 0, 15.6], b: [-2.8, 0, 15.9] };
export const DRUG_TROLLEY = [2.6, 0.9, -3.9];
export const DRUG_SHELF = [7.8, 1.3, -4.4];

export function blocked(x, z, r = 0.3) {
  if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return true;
  for (const [x1, z1, x2, z2] of WALLS) {
    const t = 0.1 + r;
    if (x > Math.min(x1, x2) - t && x < Math.max(x1, x2) + t && z > Math.min(z1, z2) - t && z < Math.max(z1, z2) + t) return true;
  }
  return BOXES.some(([cx, cz, w, d]) => Math.abs(x - cx) < w / 2 + r && Math.abs(z - cz) < d / 2 + r);
}
export const BED_TOP = 0.7;

/** Where a patient is right now: a patient from the bench is laid on the floor. */
export function currentSpot(s, p) {
  if (s.scenario.hazard && !s.flags.safe && inTank[p.id]) return inTank[p.id];
  const [x, y, z] = patientSpot(s.scenario, p);
  if (p.pose === "chair" && p.position !== "sit") return [x, y, z + 2];
  return [x, y, z];
}
export const onBed = (p) => p.pose === "bed";
/** Casualties in the yard face the clinic when upright. */
export const facesBack = (p) => p.pose !== "chair" && isUpright(p);
export const isUpright = (p) => p.pose === "stand" || (p.pose === "chair" && p.position === "sit") || (p.pose === "sitfloor" && p.position === "sit");
