// Moving ECG traces for the ACLS course. Each function takes time in seconds and
// a ventricular rate, and returns a height where 1 is a normal R wave.
const g = (u, w, h = 1) => h * Math.exp(-((u / w) ** 2));
const noise = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const narrow = (u) => g(u, 0.012) - g(u + 0.03, 0.01, 0.13) - g(u - 0.03, 0.01, 0.22);
const wide = (u) => g(u, 0.05, 0.9) - g(u - 0.13, 0.07, 0.45);
const pWave = (u) => g(u, 0.03, 0.14);
const tWave = (u, T) => g(u - Math.min(0.27, T * 0.38), 0.05, 0.25);
/** Adds up every beat close enough to matter at time t. */
function beats(t, T, shape, shift = () => 0) {
  const n = Math.round(t / T);
  let sum = 0;
  for (let k = n - 2; k <= n + 2; k++) sum += shape(t - k * T - shift(k) * T, T);
  return sum;
}
const sinus = (pr) => (t, hr) => beats(t, 60 / hr, (u, T) => pWave(u + pr) + narrow(u) + tWave(u, T));
/** Repeating groups of P waves, some of which are followed by a QRS. */
const group = (prs, Ta, qrs) => (t) => {
  const len = prs.length * Ta;
  let sum = 0;
  for (let gp = Math.floor(t / len) - 1; gp <= Math.floor(t / len) + 1; gp++) prs.forEach((pr, k) => {
    const at = t - gp * len - k * Ta - 0.1;
    sum += pWave(at) + (pr ? qrs(at - pr) + tWave(at - pr, 0.8) : 0);
  });
  return sum;
};
const block3 = (t, hr) => beats(t, 0.76, (u) => pWave(u)) + beats(t + 0.21, 60 / hr, (u, T) => wide(u) + tWave(u - 0.1, T));
const spikes = (t, rate) => beats(t, 60 / rate, (u) => g(u + 0.09, 0.011, 0.75));
const WAVES = {
  sinus: sinus(0.16), stach: sinus(0.14), sbrady: sinus(0.17), av1: sinus(0.32),
  mob1: group([0.16, 0.26, 0.38, 0], 0.8, narrow), mob2: group([0.18, 0.18, 0], 0.78, narrow), chb: block3,
  svt: (t, hr) => beats(t, 60 / hr, (u, T) => narrow(u) + tWave(u, T)),
  af: (t, hr) => 0.05 * Math.sin(t * 41) + 0.035 * Math.sin(t * 57 + 1) + beats(t, 60 / hr, (u) => narrow(u) + g(u - 0.2, 0.05, 0.16), (k) => (noise(k) - 0.5) * 0.62),
  flutter: (t, hr) => { const x = (t * 5) % 1; return 0.2 * (x < 0.75 ? x / 0.75 : (1 - x) / 0.25) - 0.1 + beats(t, 60 / hr, (u) => narrow(u)); },
  vt: (t, hr) => { const a = (2 * Math.PI * t * hr) / 60; return 0.62 * Math.sin(a) + 0.16 * Math.sin(2 * a + 0.7); },
  torsades: (t) => (0.16 + 0.68 * Math.abs(Math.sin((Math.PI * t) / 2.3))) * Math.sin(2 * Math.PI * 3.8 * t + Math.sin((Math.PI * t) / 2.3)),
  vf: (t) => 0.36 * Math.sin(t * 29 + 2 * Math.sin(t * 4.7)) * (0.7 + 0.4 * Math.sin(t * 2.3)) + 0.15 * Math.sin(t * 43 + Math.sin(t * 7)),
  vffine: (t) => 0.1 * Math.sin(t * 33 + 2 * Math.sin(t * 5.1)) + 0.05 * Math.sin(t * 51),
  asystole: (t) => 0.018 * Math.sin(t * 1.7) + 0.008 * Math.sin(t * 9),
  pea: (t, hr) => beats(t, 60 / hr, (u, T) => pWave(u + 0.17) + 0.8 * narrow(u) + tWave(u, T)),
  hyperk: (t, hr) => beats(t, 60 / hr, (u) => g(u, 0.045, 0.6) - g(u - 0.1, 0.05, 0.25) + g(u - 0.34, 0.055, 0.75)),
  paced: (t, hr) => spikes(t, hr) + beats(t, 60 / hr, (u, T) => wide(u) + tWave(u - 0.12, T)),
};
WAVES.pvt = WAVES.vt;

/** What the monitor draws for a patient in an ACLS case. */
export function trace(t, p) {
  if (!p.flags.pads && !p.flags.monitor) return 0;
  let y = (WAVES[p.rhythm] || WAVES.sinus)(t, Math.max(15, p.ecgRate || p.v.hr || 60));
  if (p.pacing) y += spikes(t + 0.17, p.pacing);
  if (p.artefact) y = y * 0.5 + 0.42 * Math.sin(t * 11.5) + 0.14 * Math.sin(t * 23 + 1);
  return y;
}
export const wave = (rhythm, t, hr) => WAVES[rhythm](t, hr);

export const RHYTHMS = [
  { id: "sinus", name: "Sinus rhythm", hr: 76, look: "A P wave before every QRS. Regular, 60 to 100 a minute." },
  { id: "stach", name: "Sinus tachycardia", hr: 124, look: "P waves before every QRS, over 100 a minute. Look for the cause: pain, fever, blood loss." },
  { id: "sbrady", name: "Sinus bradycardia", hr: 42, look: "P waves before every QRS, under 60 a minute (treat when under 50 with poor perfusion)." },
  { id: "av1", name: "First-degree block", hr: 66, look: "Every P wave gets through, but the PR gap is long (over 0.20 seconds) and constant." },
  { id: "mob1", name: "Second-degree block, type I", hr: 56, look: "The PR gap gets longer and longer, then a QRS is missed." },
  { id: "mob2", name: "Second-degree block, type II", hr: 51, look: "The PR gap stays the same, then a QRS is missed without warning. It can become complete block." },
  { id: "chb", name: "Third-degree (complete) block", hr: 34, look: "P waves and QRS complexes march at their own speeds, with no link between them." },
  { id: "svt", name: "Supraventricular tachycardia (SVT)", hr: 188, look: "Fast, narrow and perfectly regular, with no clear P waves." },
  { id: "af", name: "Atrial fibrillation", hr: 142, look: "Irregularly irregular, with no P waves and a shaky baseline." },
  { id: "flutter", name: "Atrial flutter", hr: 100, look: "Saw-tooth waves between the QRS complexes." },
  { id: "vt", name: "Monomorphic VT with a pulse", hr: 176, look: "Fast, wide and regular, and every complex looks the same. A pulse is present." },
  { id: "pvt", name: "Pulseless VT", hr: 184, arrest: true, look: "The same wide, fast trace as VT, but with no pulse. Treat it as VF." },
  { id: "torsades", name: "Polymorphic VT (torsades)", hr: 220, look: "Wide and fast, with a height that swells and shrinks as it twists around the line." },
  { id: "vf", name: "Ventricular fibrillation", hr: 0, arrest: true, look: "A chaotic line with no QRS complexes. It can be coarse (tall) or fine (small)." },
  { id: "asystole", name: "Asystole", hr: 0, arrest: true, look: "An almost flat line. Check the leads and gain first." },
  { id: "pea", name: "Pulseless electrical activity (PEA)", hr: 58, arrest: true, look: "An organised rhythm that should give a pulse, but there is none." },
  { id: "paced", name: "Paced rhythm", hr: 70, look: "A thin spike, then a wide QRS after every spike. That is electrical capture." },
];
export const RHYTHM = Object.fromEntries(RHYTHMS.map((x) => [x.id, x]));
/** What a learner should call each trace, where the trace has its own name. */
export const NAME_OF = { vffine: "vf", hyperk: "sbrady" };

export function strips(rng = Math.random) {
  const list = RHYTHMS.map((x) => x.id);
  const rest = ["vffine", "pvt", "asystole", "pea", "svt", "af", "vt", "torsades", "chb", "mob2", "mob1", "flutter", "sbrady"];
  return shuffle([...list, ...rest], rng).map((trace, i) => {
    const id = NAME_OF[trace] || trace;
    return { key: i, trace, answer: id, hr: RHYTHM[id].hr, pulse: !RHYTHM[id].arrest };
  });
}
export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** 90% overall, and no mistake on a cardiac arrest rhythm. */
export function scoreStrips(list, answers) {
  const right = list.filter((x, i) => answers[i] === x.answer).length;
  const arrestMissed = list.filter((x, i) => RHYTHM[x.answer].arrest && answers[i] !== x.answer).length;
  return { right, total: list.length, arrestMissed, pass: right / list.length >= 0.9 && arrestMissed === 0 };
}
