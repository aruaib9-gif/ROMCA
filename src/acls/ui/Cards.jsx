import { CARDS } from "../content.js";

/** The algorithm cards, for learning and practice only. */
export const Cards = () => <div className="teach">{CARDS.map((t) => <section key={t.h}><h3>{t.h}</h3><ul>{t.points.map((p) => <li key={p}>{p}</li>)}</ul></section>)}</div>;
