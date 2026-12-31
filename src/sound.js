let ctx;
export function unlockSound() {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch { /* no audio on this device */ }
}
function tone(freq, start, length, gain = 0.05, type = "sine", to = freq) {
  if (!ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + start;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.linearRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + length);
}
export function play(name) {
  if (name === "alarm") [0, 0.2, 0.4].forEach((t) => tone(880, t, 0.15, 0.06, "square"));
  if (name === "charge") tone(300, 0, 1.2, 0.04, "sawtooth", 1400);
  if (name === "shock") tone(120, 0, 0.25, 0.2, "square", 40);
  if (name === "good") [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.25));
}
/** The monitor beep drops in pitch as oxygen falls. */
export const beep = (spo2) => tone(420 + Math.max(0, spo2 - 60) * 11, 0, 0.09, 0.03);
