let ctx;
let out;
/** Browsers allow sound only after a tap, click or key press, so this runs on every one (see listenForSound). */
export function unlockSound() {
  try {
    if (!ctx) {
      // Lets an iPhone play sound with its ring switch on silent, as a game or video does.
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      // The limiter stops loud sounds crackling when several play together.
      out = ctx.createDynamicsCompressor();
      out.threshold.value = -10; out.ratio.value = 12; out.attack.value = 0.002; out.release.value = 0.15;
      out.connect(ctx.destination);
    }
    if (ctx.state !== "running") return ctx.resume().catch(() => {});
  } catch { /* no audio on this device */ }
  return Promise.resolve();
}
/** A phone call, a locked screen or another app can stop the sound. The next touch brings it back. */
export function listenForSound() {
  const names = ["pointerup", "touchend", "click", "keydown"];
  const back = () => { if (ctx && !document.hidden) unlockSound(); };
  names.forEach((n) => window.addEventListener(n, unlockSound, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", back);
  return () => { names.forEach((n) => window.removeEventListener(n, unlockSound, { capture: true })); document.removeEventListener("visibilitychange", back); };
}
function tone(freq, start, length, gain, type = "sine", to = freq) {
  if (!ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + start;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.linearRampToValueAtTime(to, t + length);
  // A very short rise, so that notes do not start with a click.
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.setValueAtTime(gain, t + length * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + length + 0.02);
}
const SOUNDS = {
  alarm: () => [0, 0.22, 0.44].forEach((t) => tone(880, t, 0.16, 0.22, "square")),
  charge: () => tone(300, 0, 1.3, 0.16, "sawtooth", 1400),
  shock: () => { tone(190, 0, 0.32, 0.6, "square", 45); tone(1500, 0, 0.07, 0.25, "sawtooth", 200); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.13, 0.28, 0.35, "triangle")),
  done: () => tone(620, 0, 0.08, 0.28, "triangle", 760),
  no: () => [0, 0.13].forEach((t) => tone(230, t, 0.1, 0.25, "square", 190)),
  // High enough for a phone's small speaker.
  push: () => tone(330, 0, 0.1, 0.32, "triangle", 130),
};
export function play(name) { SOUNDS[name]?.(); }
/** The monitor beep drops in pitch as oxygen falls. */
export const beep = (spo2) => tone(480 + Math.max(0, spo2 - 60) * 12, 0, 0.11, 0.3, "triangle");
/** One sound for each chest compression. Call it on every frame. */
let pushed = 0;
export function compressions(rate, now = performance.now()) {
  if (rate && now - pushed >= 60000 / rate) { pushed = now; play("push"); }
}
