// Draws the bedside monitor. Used by the 3D screen and the strip on the page.
const bump = (x, at, w, h) => h * Math.exp(-(((x - at) / w) ** 2));
const irregular = (p) => !p.arrest && p.v.rhythm === "AF";
/** How far through the current beat we are, 0 to 1. Gaps vary in atrial fibrillation. */
function beat(time, rate, p) {
  const n = (time * rate) / 60;
  return (((irregular(p) ? n + 0.16 * Math.sin(n * 2.3) + 0.12 * Math.sin(n * 3.9 + 1) : n) % 1) + 1) % 1;
}
export function ecgAt(time, p) {
  if (p.wave) return p.wave(time, p);
  if (p.arrest) {
    if (p.arrest.rhythm === "Asystole") return Math.sin(time * 2) * 0.02;
    if (p.arrest.rhythm === "VF") return 0.33 * Math.sin(time * 31 + Math.sin(time * 5) * 2) * (0.7 + 0.4 * Math.sin(time * 2.7)) + 0.12 * Math.sin(time * 47);
  }
  const rate = p.arrest ? 48 : Math.max(20, p.v.hr);
  const x = beat(time, rate, p);
  const raised = p.ecgAnswer === "inferior" ? 0.22 : 0;
  const j = p.ecgAnswer === "osborn" ? bump(x, 0.36, 0.018, 0.3) : 0;
  const af = irregular(p);
  const first = af ? 0.035 * Math.sin(time * 37) + 0.025 * Math.sin(time * 53) : bump(x, 0.16, 0.03, 0.12);
  const tWave = p.ecgAnswer === "hyperk" ? bump(x, 0.52, 0.032, p.flags.calcium ? 0.45 : 0.78) : bump(x, 0.55, 0.05, 0.24);
  return first - bump(x, 0.27, 0.01, 0.13) + bump(x, 0.3, 0.012, 1) - bump(x, 0.33, 0.01, 0.22) + bump(x, 0.42, 0.06, raised) + tWave + j;
}
const plethAt = (time, p) => { if (p.arrest) return 0.04 * Math.sin(time * 9); const x = beat(time, p.v.hr, p); return bump(x, 0.35, 0.13, 0.8) + bump(x, 0.62, 0.09, 0.3); };

export function readings(p, on) {
  const v = p.v;
  const n = (x) => String(Math.round(x));
  if (!on) return { hr: "--", bp: "--/--", spo2: "--", rr: "--", co2: "--", rhythm: "Not attached" };
  if (p.arrest) return { hr: "---", bp: "--/--", spo2: "--", rr: "--", co2: v.etco2.toFixed(1), rhythm: p.arrest.rhythm };
  return { hr: n(v.hr), bp: `${n(v.sbp)}/${n(v.dbp ? Math.min(v.dbp, v.sbp * 0.68) : 0)}`, spo2: n(v.spo2), rr: n(v.rr), co2: v.etco2.toFixed(1), rhythm: irregular(p) ? "Irregular" : v.hr < 55 ? "Slow" : v.hr > 105 ? "Fast" : "Sinus" };
}
export function drawTrace(c, fn, p, now, x, y, w, h, colour, secs = 4) {
  c.strokeStyle = colour;
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i <= w; i += 1.5) {
    const val = fn(now - secs + (i / w) * secs, p);
    c.lineTo(x + i, y + h * (0.72 - val * 0.62));
  }
  c.stroke();
}
export function drawMonitor(c, w, h, p, on, now) {
  c.fillStyle = "#050b10";
  c.fillRect(0, 0, w, h);
  const r = readings(p, on);
  const left = w * 0.66;
  if (on) {
    drawTrace(c, ecgAt, p, now, 8, 4, left - 16, h * 0.45, "#4df08a");
    drawTrace(c, plethAt, p, now, 8, h * 0.5, left - 16, h * 0.4, "#58c7ff");
  } else {
    c.fillStyle = "#5b6c78";
    c.font = `${h * 0.09}px Barlow, sans-serif`;
    c.fillText("No leads attached", 20, h / 2);
  }
  [["HR", r.hr, "#4df08a"], ["BP", r.bp, "#ffffff"], ["SpO2", r.spo2, "#58c7ff"], ["RR", r.rr, "#ffd84d"]].forEach(([label, val, colour], i) => {
    const y = (h / 4) * i;
    c.fillStyle = colour;
    c.font = `${h * 0.07}px Barlow, sans-serif`;
    c.fillText(label, left, y + h * 0.08);
    c.font = `600 ${h * 0.15}px "Barlow Condensed", sans-serif`;
    c.fillText(val, left, y + h * 0.215);
  });
}
export { plethAt };
