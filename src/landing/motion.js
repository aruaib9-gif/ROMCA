import { useEffect } from "react";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const curve = (y, flip) => {
  const edge = 100 * y * 0.7;
  const mid = 100 * (1 - y * 0.7) * 0.75;
  return flip ? `M0 100 L0 ${100 - edge} C25 ${100 - mid} 75 ${100 - mid} 100 ${100 - edge} L100 100 Z` : `M0 0 L0 ${edge} C25 ${mid} 75 ${mid} 100 ${edge} L100 0 Z`;
};

/** All the scroll motion on the landing page: the hero card, curved edges, the text band and slow pictures. */
export function useMotion(root) {
  useEffect(() => {
    const el = root.current;
    window.scrollTo(0, 0);
    const calm = still();
    const all = (q) => [...el.querySelectorAll(q)];
    const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { threshold: 0.18 });
    all("[data-in]").forEach((x) => seen.observe(x));
    for (const p of all(".lp-draw path")) { const n = Math.ceil(p.getTotalLength()); p.style.setProperty("--len", n); }

    const card = el.querySelector(".lp-card"), word = el.querySelector(".lp-word"), after = el.querySelector(".lp-after");
    const curves = all("[data-curve]"), slow = all("[data-slow]");
    const band = el.querySelector(".lp-band"), line = band.querySelector("textPath");
    const text = band.querySelector("text");
    let seg = 0;
    const measure = () => { seg = text.getComputedTextLength() / 4; };
    document.fonts?.ready.then(measure);
    measure();
    let y = window.scrollY, id = 0;
    const draw = () => {
      const h = window.innerHeight;
      const go = window.scrollY;
      y = calm ? go : y + (go - y) * 0.14;
      const shift = go - y; // how far the eased position trails the real one
      const top = (x) => x.getBoundingClientRect().top + shift;
      const p = clamp(y / h);
      el.classList.toggle("scrolled", go > 20);
      if (!calm) {
        card.style.transform = p ? `scale(${1 - 0.14 * p})` : "";
        card.style.opacity = 1 - 0.3 * p;
        word.style.transform = `translateY(${22 * p}%)`;
        after.style.transform = `scale(${0.9 + 0.1 * clamp(p * 1.25)})`;
        for (const x of slow) { const b = x.parentElement.getBoundingClientRect(); if (b.bottom > -200 && b.top < h + 200) x.style.transform = `translateY(${(((b.top + shift + b.height / 2) / h - 0.5) * -9).toFixed(2)}%) scale(1.14)`; }
      }
      for (const c of curves) c.firstChild.setAttribute("d", curve(calm ? 0.35 : clamp(1 - (top(c) + c.clientHeight) / (h + c.clientHeight)), c.dataset.curve === "up"));
      if (seg) line.setAttribute("startOffset", -((calm ? 0 : y * 0.55) % seg));
      id = Math.abs(go - y) > 0.3 ? requestAnimationFrame(draw) : 0;
    };
    const kick = () => { if (!id) id = requestAnimationFrame(draw); };
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    kick();
    return () => { seen.disconnect(); cancelAnimationFrame(id); window.removeEventListener("scroll", kick); window.removeEventListener("resize", kick); window.scrollTo(0, 0); };
  }, [root]);
}

/** The opening zoom plays once in each visit. */
export function firstVisit() {
  if (still()) return false;
  try { if (sessionStorage.getItem("field-er.intro")) return false; sessionStorage.setItem("field-er.intro", "1"); return true; } catch { return false; }
}
