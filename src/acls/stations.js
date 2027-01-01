// Scoring for the two hands-on stations. The screen records times in seconds.
const gaps = (times) => times.slice(1).map((x, i) => x - times[i]);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
/** Compressions a minute from a list of push times. */
export const rateOf = (times) => (times.length > 1 ? Math.round(60 / mean(gaps(times))) : 0);

export const BLS_START = [["safe", "Make sure the scene is safe"], ["response", "Check for a response: tap and shout"], ["help", "Shout for help and send for the defibrillator"], ["pulse", "Check breathing and pulse together, for no more than 10 seconds"]];
export const BLS_SHOCK = [["pads", "Put the pads on bare skin"], ["analyse", "Stop, and read the rhythm: it is VF"], ["clear", "Call and look: everyone clear"], ["shock", "Press SHOCK"], ["resume", "Go straight back to compressions"]];
/** order: ids as pressed. sets: push times. breaths: pause lengths. off: shock to next push. */
export function scoreBls({ order, sets, breaths, shockOrder, off }) {
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const rates = sets.map(rateOf);
  const items = [
    ["Safety, response, help, then breathing and pulse, in order", same(order, BLS_START.map((x) => x[0])), true],
    ["30 compressions in every set", sets.length >= 3 && sets.every((x) => x.length === 30), true],
    ["Compression rate 100 to 120 a minute in every set", rates.length > 0 && rates.every((r) => r >= 100 && r <= 120), true, rates.map((r) => `${r}/min`).join(", ")],
    ["Pause for 2 breaths under 10 seconds", breaths.length > 0 && breaths.every((x) => x < 10), true, breaths.map((x) => `${x.toFixed(1)} s`).join(", ")],
    ["Pads, rhythm, clear, shock, in order", same(shockOrder, BLS_SHOCK.map((x) => x[0])), true],
    ["Compressions restarted within 10 seconds of the shock", off !== null && off < 10, true, off === null ? "" : `${off.toFixed(1)} s`],
  ].map(([text, ok, critical, detail]) => ({ text, ok: Boolean(ok), critical, detail }));
  return { items, pass: items.every((i) => i.ok), critical: shockOrder.includes("shock") && !(shockOrder.indexOf("clear") >= 0 && shockOrder.indexOf("clear") < shockOrder.indexOf("shock")) };
}

const a = (id, q, options, right) => ({ id, q, options, right });
export const AIRWAY_STEPS = [
  a("open", "A 70 kg man is unconscious with a pulse and is not breathing. He snored before he stopped. There is no injury. What do you do first?", ["Head tilt and chin lift", "Place an i-gel at once", "Roll him onto his side"], 0),
  a("suction", "You see vomit in the mouth. What next?", ["Give 2 breaths first", "Suction what you can see, for under 10 seconds", "Push an airway past it"], 1),
  a("opa", "He has no gag reflex. How do you size the oropharyngeal airway?", ["Nose to ear lobe", "Chin to collarbone", "Corner of the mouth to the angle of the jaw"], 2),
  a("seal", "The chest does not rise with the bag-mask. What do you do?", ["Squeeze harder and faster", "Reposition the head and use two people for the seal", "Carry on and wait for the i-gel"], 1),
  a("size", "Which i-gel do you choose for 70 kg?", ["Size 3", "Size 4", "Size 5"], 1),
  a("confirm", "The i-gel is in. How do you confirm it?", ["Mist in the tube only", "SpO2 only", "Chest rise, both sides of the chest and a CO2 wave"], 2),
];
export function scoreAirway({ answers, squeezes }) {
  const g = gaps(squeezes);
  const items = [
    ...AIRWAY_STEPS.map((s) => ({ text: { open: "Opened the airway", suction: "Cleared the mouth with suction", opa: "Measured the oropharyngeal airway", seal: "Fixed a poor mask seal", size: "Chose the right i-gel size", confirm: "Confirmed the airway with CO2" }[s.id], ok: answers[s.id] === s.right, critical: s.id === "confirm" })),
    { text: "8 breaths, each about 6 seconds apart (5 to 7)", ok: squeezes.length >= 8 && g.every((x) => x >= 5 && x <= 7), critical: true, detail: g.map((x) => x.toFixed(1)).join(", ") },
  ];
  return { items, pass: items.every((i) => i.ok), critical: false };
}
