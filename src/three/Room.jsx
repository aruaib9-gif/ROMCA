import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { WALLS } from "./layout.js";

const Box = ({ at, size, color, rot, rough = 0.8, metal = 0, cast = true }) => (
  <mesh position={at} rotation={rot} castShadow={cast} receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={rough} metalness={metal} /></mesh>
);
const Tube = ({ at, r, h, color, rot, metal = 0.5, r2 }) => (
  <mesh position={at} rotation={rot} castShadow receiveShadow><cylinderGeometry args={[r, r2 ?? r, h, 20]} /><meshStandardMaterial color={color} metalness={metal} roughness={0.4} /></mesh>
);

function useTexture(draw, w, h, repeat) {
  const tex = useMemo(() => {
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
    // Drawn once: every caller passes constants.
  }, []); // eslint-disable-line
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}
function Sign({ text, at, rot = [0, 0, 0], size = [1.6, 0.36], bg = "#14313a", fg = "#ffffff" }) {
  const map = useTexture((c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = fg; c.textAlign = "center"; c.textBaseline = "middle";
    let px = h * 0.6;
    do { c.font = `600 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`; px -= 2; } while (c.measureText(text).width > w * 0.9);
    c.fillText(text, w / 2, h / 2 + 2);
  }, 512, Math.round((512 * size[1]) / size[0]));
  return <mesh position={at} rotation={rot}><planeGeometry args={size} /><meshStandardMaterial map={map} roughness={0.6} /></mesh>;
}

function Wall({ x1, z1, x2, z2 }) {
  const along = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const len = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1)) + 0.16;
  const at = [(x1 + x2) / 2, 0, (z1 + z2) / 2];
  const size = (h, t) => (along ? [len, h, t] : [t, h, len]);
  return (
    <group position={at}>
      <Box at={[0, 0.55, 0]} size={size(1.1, 0.16)} color="#5f8f97" />
      <Box at={[0, 1.13, 0]} size={size(0.06, 0.2)} color="#e9eff0" />
      <Box at={[0, 2.08, 0]} size={size(1.84, 0.16)} color="#e6ecec" />
    </group>
  );
}

const Shelf = ({ at, rot, seed = 1 }) => {
  const colors = ["#d95d39", "#2f86a6", "#f0c24b", "#eef2f3", "#4c9f70", "#7c6fb0"];
  return (
    <group position={at} rotation={rot}>
      {[1.25, 1.65, 2.05].map((y, r) => <group key={y}>
        <Box at={[0, y, 0]} size={[2.2, 0.03, 0.32]} color="#cdd6d8" />
        {Array.from({ length: 9 }, (_, i) => { const n = (i * 7 + r * 5 + seed * 3) % 6; const h = 0.1 + ((i * 5 + r * 3 + seed) % 5) * 0.03;
          return <Box key={i} at={[-0.95 + i * 0.235, y + 0.015 + h / 2, 0]} size={[0.12 + (n % 3) * 0.025, h, 0.18]} color={colors[n]} />; })}
      </group>)}
    </group>
  );
};
const Counter = ({ at, rot, w, color = "#7ea4aa" }) => (
  <group position={at} rotation={rot}>
    <Box at={[0, 0.43, 0]} size={[w, 0.86, 0.6]} color={color} />
    <Box at={[0, 0.88, 0]} size={[w + 0.06, 0.05, 0.68]} color="#f2f5f5" rough={0.35} />
    {Array.from({ length: Math.round(w / 0.6) }, (_, i) => <Box key={i} at={[-w / 2 + 0.3 + i * (w / Math.round(w / 0.6)), 0.7, 0.31]} size={[0.16, 0.02, 0.02]} color="#d8dfe0" metal={0.7} rough={0.3} />)}
  </group>
);

export function Trolley({ at, color = "#c8322b" }) {
  return (
    <group position={at}>
      <Box at={[0, 0.5, 0]} size={[0.8, 0.74, 0.5]} color={color} rough={0.45} />
      <Box at={[0, 0.89, 0]} size={[0.86, 0.04, 0.56]} color="#e8edee" rough={0.3} />
      {[0.25, 0.42, 0.59, 0.76].map((y) => <group key={y}><Box at={[0, y, 0.255]} size={[0.74, 0.14, 0.015]} color={color} rough={0.35} /><Box at={[0, y + 0.03, 0.275]} size={[0.3, 0.02, 0.025]} color="#dfe5e6" metal={0.8} rough={0.25} /></group>)}
      {[[-0.33, -0.2], [0.33, -0.2], [-0.33, 0.2], [0.33, 0.2]].map(([x, z]) => <Tube key={`${x}${z}`} at={[x, 0.06, z]} r={0.06} h={0.04} rot={[0, 0, Math.PI / 2]} color="#222" />)}
    </group>
  );
}
export function Defib({ at, rot }) {
  return (
    <group position={at} rotation={rot}>
      <Box at={[0, 0.14, 0]} size={[0.34, 0.27, 0.2]} color="#f0a51c" rough={0.5} />
      <Box at={[-0.04, 0.17, 0.103]} size={[0.2, 0.14, 0.01]} color="#07131a" rough={0.2} />
      <Tube at={[0.12, 0.2, 0.105]} r={0.02} h={0.02} rot={[Math.PI / 2, 0, 0]} color="#e33a2c" metal={0} />
      <Tube at={[0.12, 0.13, 0.105]} r={0.02} h={0.02} rot={[Math.PI / 2, 0, 0]} color="#37b26b" metal={0} />
      <Box at={[0, 0.31, 0]} size={[0.22, 0.03, 0.04]} color="#2a2a2c" />
    </group>
  );
}
export function Bed({ at, back = 0 }) {
  return (
    <group position={at}>
      <Box at={[0, 0.35, 0]} size={[0.5, 0.1, 1.5]} color="#8d9ba1" metal={0.5} rough={0.4} />
      <Box at={[0, 0.52, 0]} size={[0.8, 0.05, 2.05]} color="#b9c4c8" metal={0.4} rough={0.4} />
      <Box at={[0, 0.6, 0.42]} size={[0.74, 0.1, 1.2]} color="#22536b" />
      <group position={[0, 0.6, -0.18]} rotation={[back, 0, 0]}><Box at={[0, 0, -0.42]} size={[0.74, 0.1, 0.86]} color="#22536b" /><Box at={[0, 0.07, -0.68]} size={[0.5, 0.07, 0.28]} color="#f4f6f6" /></group>
      {[-0.42, 0.42].map((x) => <group key={x}><Tube at={[x, 0.78, 0.15]} r={0.014} h={0.9} rot={[Math.PI / 2, 0, 0]} color="#dfe5e7" />{[-0.28, 0.58].map((z) => <Tube key={z} at={[x, 0.66, z]} r={0.012} h={0.25} color="#dfe5e7" />)}</group>)}
      {[[-0.3, -0.8], [0.3, -0.8], [-0.3, 0.8], [0.3, 0.8]].map(([x, z]) => <group key={`${x}${z}`}><Tube at={[x, 0.27, z]} r={0.02} h={0.45} color="#8d9ba1" /><Tube at={[x, 0.07, z]} r={0.07} h={0.04} rot={[0, 0, Math.PI / 2]} color="#1f2224" metal={0.1} /></group>)}
    </group>
  );
}
export const DripStand = ({ at }) => (
  <group position={at}>
    <Tube at={[0, 0.98, 0]} r={0.013} h={1.95} color="#cfd8da" /><Tube at={[0, 0.03, 0]} r={0.2} r2={0.24} h={0.04} color="#6f7c82" />
    <Box at={[0.1, 1.93, 0]} size={[0.24, 0.012, 0.012]} color="#cfd8da" />
    <mesh position={[0.18, 1.76, 0]}><boxGeometry args={[0.13, 0.25, 0.045]} /><meshStandardMaterial color="#dff1f5" transparent opacity={0.72} roughness={0.1} /></mesh>
  </group>
);

export function Room({ place }) {
  const tiles = useTexture((c, w, h) => { c.fillStyle = "#cbd5d6"; c.fillRect(0, 0, w, h); c.fillStyle = "#d4dddd"; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); c.strokeStyle = "#b4c0c2"; c.lineWidth = 2; c.strokeRect(0, 0, w / 2, h / 2); c.strokeRect(w / 2, h / 2, w / 2, h / 2); }, 256, 256, [19, 8]);
  const yard = useTexture((c, w, h) => { c.fillStyle = "#8e8b82"; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { c.fillStyle = ["#827f77", "#99968d", "#a19e94", "#77746d"][i % 4]; c.fillRect((i * 97) % w, (i * 61 + ((i * i) % 37)) % h, 2, 2); } }, 256, 256, [16, 12]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.5, 0.005, 0]} receiveShadow><planeGeometry args={[23, 10]} /><meshStandardMaterial map={tiles} roughness={0.45} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 10]} receiveShadow><planeGeometry args={[70, 60]} /><meshStandardMaterial map={yard} roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-3.2, 0.012, 1.8]}><planeGeometry args={[11, 0.16]} /><meshStandardMaterial color="#e8571a" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 6]}><planeGeometry args={[0.16, 8.4]} /><meshStandardMaterial color="#e8571a" /></mesh>
      {WALLS.map((w) => <Wall key={w.join()} x1={w[0]} z1={w[1]} x2={w[2]} z2={w[3]} />)}
      {[[-4.5, 1.8, true], [4.5, 1.8, true], [0, 5, false]].map(([x, z, side]) => <Box key={`${x}${z}`} at={[x, 2.68, z]} size={side ? [0.16, 0.64, 2.4] : [2.4, 0.64, 0.16]} color="#e6ecec" />)}
      <mesh position={[-0.5, 3, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[23, 10]} /><meshStandardMaterial color="#eef2f2" side={THREE.FrontSide} /></mesh>
      {[-10, -6.5, -2, 1.5, 6.5, 9.2].map((x) => <mesh key={x} position={[x, 2.98, -0.8]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.6, 2.4]} /><meshBasicMaterial color="#ffffff" /></mesh>)}

      <Sign text="WAITING AREA" at={[-8, 2.4, -4.9]} />
      <Sign text="RESUSCITATION BAY" at={[0, 2.4, -4.9]} size={[2.3, 0.36]} bg="#b8321f" />
      <Sign text="DRUG ROOM" at={[4.4, 2.7, 1.8]} rot={[0, -Math.PI / 2, 0]} />
      <Sign text="MUSTER POINT B" at={[1.9, 2.2, 5.1]} size={[1.2, 0.34]} bg="#1f7a4b" />
      <Sign text="EMERGENCY ROOM" at={[-3.6, 2.4, 5.1]} size={[3.2, 0.5]} bg="#b8321f" />

      {/* waiting area */}
      <group position={[-8.2, 0, -4.4]}><Box at={[0, 0.42, 0]} size={[3.4, 0.08, 0.6]} color="#2c6277" /><Box at={[0, 0.78, -0.3]} size={[3.4, 0.5, 0.06]} color="#2c6277" />{[-1.5, 0, 1.5].map((x) => <Box key={x} at={[x, 0.2, 0]} size={[0.07, 0.4, 0.5]} color="#51606a" />)}</group>
      <group position={[-11.3, 0, -0.5]}><Box at={[0, 0.42, 0]} size={[0.6, 0.08, 4.4]} color="#2c6277" /><Box at={[-0.3, 0.78, 0]} size={[0.06, 0.5, 4.4]} color="#2c6277" />{[-2, 0, 2].map((z) => <Box key={z} at={[0, 0.2, z]} size={[0.5, 0.4, 0.07]} color="#51606a" />)}</group>
      <Tube at={[-4.95, 0.45, -4.4]} r={0.17} h={0.9} color="#e9eef0" metal={0} /><Tube at={[-4.95, 1.08, -4.4]} r={0.14} h={0.36} color="#8fd0ea" metal={0} />
      <Sign text="WASH YOUR HANDS" at={[-11.9, 1.8, 3]} rot={[0, Math.PI / 2, 0]} size={[1.1, 0.7]} bg="#1f6f8b" />

      {/* resuscitation bay */}
      <Counter at={[-2.9, 0, -4.5]} w={1.9} /><Shelf at={[-3.1, 0.1, -4.74]} />
      <Trolley at={[2.6, 0, -3.9]} />
      <Tube at={[-1.35, 0.7, -2.6]} r={0.11} h={1.3} color="#1d1f22" metal={0.3} /><Tube at={[-1.35, 1.4, -2.6]} r={0.05} h={0.14} color="#f2f2f2" />
      <DripStand at={[0.75, 0, -2.45]} />

      {/* drug room */}
      <Counter at={[7.8, 0, -4.5]} w={5.6} color="#8fa9ad" /><Shelf at={[6.6, 0.1, -4.74]} seed={2} /><Shelf at={[9.1, 0.1, -4.74]} seed={5} />
      <Counter at={[10.6, 0, 0]} rot={[0, -Math.PI / 2, 0]} w={4.4} color="#8fa9ad" />
      <Box at={[10.55, 1.35, 1.4]} size={[0.6, 0.85, 0.65]} color="#f3f5f6" rough={0.3} /><Sign text="FRIDGE 2-8 °C" at={[10.24, 1.55, 1.4]} rot={[0, -Math.PI / 2, 0]} size={[0.5, 0.14]} />
      <Box at={[10.7, 1.25, -1]} size={[0.4, 0.6, 0.7]} color="#6b747a" metal={0.6} rough={0.35} /><Sign text="CONTROLLED DRUGS" at={[10.49, 1.35, -1]} rot={[0, -Math.PI / 2, 0]} size={[0.56, 0.13]} bg="#b8321f" />

      <Yard place={place} />
    </group>
  );
}

function Yard({ place }) {
  return (
    <group>
      <Tube at={[-6.5, 1.1, 19]} r={2.3} h={2.2} color="#77858c" /><Tube at={[-6.5, 2.24, 19]} r={2.36} h={0.09} color="#e8b923" />
      <Box at={[-5.1, 0.7, 16.95]} size={[1.1, 1.3, 0.2]} rot={[0, 0.65, 0]} color="#0c0f11" /><Sign text="SLOP TANK 2" at={[-6.5, 1.75, 16.66]} size={[1.5, 0.32]} bg="#e8b923" fg="#111111" />
      <group position={[6.5, 0, 20.5]}><Box at={[0, 1.4, 0]} size={[7, 2.8, 3.2]} color="#b7a88a" /><Box at={[0, 2.88, 0]} size={[7.4, 0.14, 3.6]} color="#5b6670" /><Sign text="MESS HALL" at={[0, 2.3, -1.62]} rot={[0, Math.PI, 0]} size={[2.2, 0.46]} />
        {place === "deck" && <Box at={[-2.4, 1.2, -1.62]} size={[1.5, 1.7, 0.05]} color="#1a1714" />}<Box at={[1.8, 1.4, -1.62]} size={[1.6, 0.9, 0.05]} color="#6f97a8" rough={0.2} /></group>
      {[-9, -3, 9].map((x) => <group key={x} position={[x, 0, 8]}><Tube at={[0, 0.03, 0]} r={0.2} h={0.05} color="#e8571a" metal={0} /><Tube at={[0, 0.34, 0]} r={0.03} r2={0.13} h={0.6} color="#e8571a" metal={0} /><Tube at={[0, 0.36, 0]} r={0.065} r2={0.085} h={0.12} color="#f4f4f4" metal={0} /></group>)}
      {[[-12, 12], [-12, 15.4]].map(([x, z], i) => <group key={z} position={[x, 1.25, z]}><Box at={[0, 0, 0]} size={[2.4, 2.5, 3]} color={i ? "#2c6277" : "#b8532f"} /><Box at={[1.21, 0, 0]} size={[0.02, 2.2, 0.06]} color="#1c262b" /></group>)}
      {[-13, -4, 5, 14].map((x) => <Tube key={x} at={[x, 0.55, 24]} r={0.04} h={1.1} color="#e8b923" />)}<Box at={[0, 1.05, 24]} size={[28, 0.06, 0.06]} color="#e8b923" /><Box at={[0, 0.6, 24]} size={[28, 0.05, 0.05]} color="#e8b923" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 95]}><planeGeometry args={[300, 130]} /><meshStandardMaterial color="#3f7f95" roughness={0.25} metalness={0.2} /></mesh>
    </group>
  );
}
