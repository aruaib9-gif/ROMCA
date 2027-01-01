import { encode } from "uqr";
/** A QR code as one sharp shape, so it prints well at any size. */
export function Qr({ text, label }) {
  const { data, size } = encode(text, { ecc: "M", border: 4 });
  const d = data.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges"><path d={`M0 0h${size}v${size}H0z`} fill="#fff" /><path d={d} fill="#000" /></svg>;
}
