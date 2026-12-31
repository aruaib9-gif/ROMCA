import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

// A jointed figure built from simple shapes. Angles are in radians; negative x
// swings a limb forwards. Poses are targets that the joints ease towards.
export const POSES = {
  stand: { hips: 0.95, lean: 0, head: 0, armL: [0.03, 0.1], armR: [0.03, -0.1], elbow: -0.18, leg: 0, knee: 0 },
  sit: { hips: 0.56, lean: -0.06, head: 0.12, armL: [-0.55, 0.05], armR: [-0.55, -0.05], elbow: -0.75, leg: -1.5, knee: 1.5 },
  sitfloor: { hips: 0.16, lean: -0.05, head: 0.35, armL: [-1.1, -0.1], armR: [-1.1, 0.1], elbow: -1.6, leg: -1.75, knee: 0.9 },
  lie: { hips: 0.95, lean: 0, head: 0, armL: [0, 0.28], armR: [0, -0.28], elbow: -0.12, leg: 0, knee: 0.04 },
  legs: { hips: 0.95, lean: 0, head: 0, armL: [0, 0.28], armR: [0, -0.28], elbow: -0.12, leg: -0.55, knee: 0.05 },
  halfsit: { hips: 0.95, lean: 0.85, head: 0.1, armL: [-0.2, 0.2], armR: [-0.2, -0.2], elbow: -0.5, leg: 0, knee: 0.08 },
  kneel: { hips: 0.52, lean: 0.35, head: 0.25, armL: [-0.6, -0.1], armR: [-0.6, 0.1], elbow: -0.5, leg: -0.12, knee: 1.65 },
  cpr: { hips: 0.48, lean: 0.75, head: 0.2, armL: [-0.75, -0.32], armR: [-0.75, 0.32], elbow: 0, leg: -0.15, knee: 1.7 },
  cprStand: { hips: 0.95, lean: 0.5, head: 0.2, armL: [-0.5, -0.32], armR: [-0.5, 0.32], elbow: -0.4, leg: -0.05, knee: 0.08 },
  tend: { hips: 0.95, lean: 0.35, head: 0.25, armL: [-0.9, -0.1], armR: [-0.9, 0.1], elbow: -0.55, leg: 0, knee: 0 },
};
const SKIN = ["#5a3825", "#6d452e", "#4a2d1e", "#7a5138"];

function Limb({ r1, r2, length, color, rough = 0.85 }) {
  return (
    <mesh position={[0, -length / 2, 0]} castShadow>
      <cylinderGeometry args={[r1, r2, length, 14]} />
      <meshStandardMaterial color={color} roughness={rough} />
    </mesh>
  );
}
const Ball = ({ r, color, at = [0, 0, 0], scale, rough = 0.8 }) => (
  <mesh position={at} scale={scale} castShadow><sphereGeometry args={[r, 18, 14]} /><meshStandardMaterial color={color} roughness={rough} /></mesh>
);

export function Person({ look = {}, seed = 0, female = false, getPose, eyesClosed, pads, mask, tourniquet }) {
  const j = useRef({});
  const skin = SKIN[seed % SKIN.length];
  const shirt = look.shirt || "#31577e";
  const trousers = look.trousers || shirt;
  const now = useRef({ ...POSES.stand, armL: [0, 0.1], armR: [0, -0.1], first: true });
  const set = (name) => (el) => { j.current[name] = el; };
  const hair = useMemo(() => new THREE.SphereGeometry(0.119, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), []);

  useFrame(({ clock }, dt) => {
    const { pose = "stand", walking, breathing = 14, gasping } = getPose?.() || {};
    const target = POSES[pose] || POSES.stand;
    const n = now.current;
    const k = n.first ? 1 : 1 - Math.exp(-dt * 7);
    n.first = false;
    for (const key of ["hips", "lean", "head", "elbow", "leg", "knee"]) n[key] += (target[key] - n[key]) * k;
    for (const key of ["armL", "armR"]) n[key] = n[key].map((x, i) => x + (target[key][i] - x) * k);
    const t = clock.elapsedTime + seed * 3;
    const J = j.current;
    if (!J.hips) return;
    const press = pose.startsWith("cpr") ? Math.sin(t * 11.7) * 0.05 : 0;
    const stride = walking ? Math.sin(t * 8.5) * 0.55 : 0;
    J.hips.position.y = n.hips + (walking ? Math.abs(Math.cos(t * 8.5)) * 0.03 : 0);
    J.torso.rotation.x = n.lean + press;
    J.head.rotation.x = n.head;
    J.armL.rotation.set(n.armL[0] - stride * 0.7 - press, 0, n.armL[1]);
    J.armR.rotation.set(n.armR[0] + stride * 0.7 - press, 0, n.armR[1]);
    J.elbowL.rotation.x = n.elbow;
    J.elbowR.rotation.x = n.elbow;
    J.legL.rotation.x = n.leg + stride;
    J.legR.rotation.x = n.leg - stride;
    J.kneeL.rotation.x = n.knee + (walking ? Math.max(0, -stride) * 1.1 : 0);
    J.kneeR.rotation.x = n.knee + (walking ? Math.max(0, stride) * 1.1 : 0);
    const swell = breathing ? Math.sin((t * breathing * Math.PI * 2) / 60) * (gasping ? 0.05 : 0.025) : 0;
    J.chest.scale.set(1, 1, 1 + swell);
  });

  const leg = (side, x) => (
    <group ref={set(`leg${side}`)} position={[x, 0, 0]}>
      <Limb r1={0.092} r2={0.068} length={0.45} color={trousers} />
      {look.blood === "leftLeg" && side === "L" && <Ball r={0.075} color="#7c0f12" at={[0.02, -0.26, 0.05]} rough={0.35} />}
      {(tourniquet && side === "L") && <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.097, 0.094, 0.05, 16]} /><meshStandardMaterial color="#e8571a" /></mesh>}
      {look.splint === "leftLeg" && side === "L" && [0.09, -0.09].map((z) => <mesh key={z} position={[z, -0.42, 0]}><boxGeometry args={[0.02, 0.75, 0.09]} /><meshStandardMaterial color="#d9a441" /></mesh>)}
      <group ref={set(`knee${side}`)} position={[0, -0.45, 0]}>
        <Ball r={0.07} color={trousers} />
        <Limb r1={0.067} r2={0.05} length={0.42} color={trousers} />
        <mesh position={[0, -0.44, 0.045]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.85]} castShadow><capsuleGeometry args={[0.05, 0.15, 6, 14]} /><meshStandardMaterial color="#1b1b1e" roughness={0.6} /></mesh>
        {look.vest && <mesh position={[0, -0.24, 0]}><cylinderGeometry args={[0.064, 0.062, 0.045, 14]} /><meshStandardMaterial color="#dfe6e8" metalness={0.3} roughness={0.35} /></mesh>}
      </group>
    </group>
  );
  const arm = (side, x) => (
    <group ref={set(`arm${side}`)} position={[x, 0.47, 0]}>
      <Ball r={0.073} color={shirt} />
      <Limb r1={0.062} r2={0.05} length={0.28} color={shirt} />
      <group ref={set(`elbow${side}`)} position={[0, -0.28, 0]}>
        <Ball r={0.05} color={look.scrubs ? skin : shirt} />
        <Limb r1={0.047} r2={0.034} length={0.24} color={look.scrubs ? skin : shirt} />
        <Ball r={0.045} color={look.gloves ? "#2f86d6" : skin} at={[0, -0.28, 0.005]} scale={[0.8, 1.35, 0.55]} />
        <mesh position={[side === "L" ? -0.032 : 0.032, -0.27, 0.02]} rotation={[0.2, 0, side === "L" ? -0.5 : 0.5]}><capsuleGeometry args={[0.012, 0.045, 4, 8]} /><meshStandardMaterial color={look.gloves ? "#2f86d6" : skin} /></mesh>
      </group>
    </group>
  );

  return (
    <group ref={set("hips")} position={[0, 0.95, 0]}>
      <mesh castShadow scale={[1, 1, 0.72]}><cylinderGeometry args={[0.155, 0.165, 0.19, 20]} /><meshStandardMaterial color={trousers} roughness={0.85} /></mesh>
      {leg("L", 0.09)}{leg("R", -0.09)}
      <group ref={set("torso")} position={[0, 0.06, 0]}>
        <mesh position={[0, 0.02, 0]} scale={[1, 1, 0.74]}><cylinderGeometry args={[0.158, 0.16, 0.05, 20]} /><meshStandardMaterial color="#1d1d20" /></mesh>
        <group ref={set("chest")}>
          <mesh position={[0, 0.24, 0]} scale={[1, 1, 0.63]} castShadow><cylinderGeometry args={[0.19, 0.152, 0.42, 22]} /><meshStandardMaterial color={shirt} roughness={0.88} /></mesh>
          <Ball r={0.19} color={shirt} at={[0, 0.45, 0]} scale={[1.02, 0.42, 0.63]} />
          {look.vest && <>
            <mesh position={[0, 0.2, 0]} scale={[1, 1, 0.64]}><cylinderGeometry args={[0.187, 0.178, 0.05, 22]} /><meshStandardMaterial color="#e4ebec" metalness={0.3} roughness={0.35} /></mesh>
            {[-0.09, 0.09].map((x) => <mesh key={x} position={[x, 0.34, 0.1]} rotation={[-0.12, 0, 0]}><boxGeometry args={[0.035, 0.25, 0.035]} /><meshStandardMaterial color="#e4ebec" metalness={0.3} roughness={0.35} /></mesh>)}
          </>}
          {look.rash && [[-0.05, 0.36], [0.06, 0.3], [0.02, 0.4], [-0.08, 0.24]].map(([x, y]) => <Ball key={x} r={0.022} color="#b3423c" at={[x, y, 0.112]} scale={[1.4, 1, 0.3]} />)}
          {pads && [[-0.08, 0.38], [0.11, 0.2]].map(([x, y]) => <mesh key={x} position={[x, y, 0.117]} rotation={[-0.08, x * 2, 0]}><boxGeometry args={[0.1, 0.13, 0.012]} /><meshStandardMaterial color="#eef2f4" /></mesh>)}
        </group>
        {arm("L", 0.225)}{arm("R", -0.225)}
        <group ref={set("head")} position={[0, 0.52, 0]}>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.05, 0.058, 0.11, 14]} /><meshStandardMaterial color={skin} /></mesh>
          <Ball r={0.112} color={skin} at={[0, 0.17, 0.005]} scale={[0.88, 1.12, 0.98]} />
          <Ball r={0.06} color={skin} at={[0, 0.095, 0.045]} scale={[1.05, 0.8, 0.9]} />
          <Ball r={0.02} color={skin} at={[0, 0.155, 0.115]} scale={[0.95, 1.2, 1]} />
          {[-1, 1].map((s) => <group key={s}>
            <Ball r={0.021} color={skin} at={[s * 0.1, 0.165, 0]} scale={[0.5, 1.2, 0.9]} />
            {eyesClosed ? <mesh position={[s * 0.038, 0.185, 0.104]}><boxGeometry args={[0.03, 0.005, 0.008]} /><meshStandardMaterial color="#1c100a" /></mesh>
              : <><Ball r={0.015} color="#f1ece6" at={[s * 0.038, 0.187, 0.096]} rough={0.3} /><Ball r={0.0085} color="#1a0f0a" at={[s * 0.038, 0.187, 0.108]} rough={0.2} /></>}
            <mesh position={[s * 0.038, 0.213, 0.102]} rotation={[0, 0, s * -0.1]}><boxGeometry args={[0.036, 0.007, 0.01]} /><meshStandardMaterial color="#150c08" /></mesh>
          </group>)}
          <mesh position={[0, 0.106, 0.1]}><boxGeometry args={[0.045, 0.012, 0.012]} /><meshStandardMaterial color="#5e2b26" /></mesh>
          {look.soot && <Ball r={0.03} color="#1a1817" at={[0, 0.125, 0.092]} scale={[1.6, 0.8, 0.6]} />}
          {!look.helmet && <mesh geometry={hair} position={[0, 0.19, -0.008]} rotation={[-0.22, 0, 0]} castShadow><meshStandardMaterial color="#17110e" roughness={1} /></mesh>}
          {female && !look.helmet && <><Ball r={0.062} color="#17110e" at={[0, 0.23, -0.115]} rough={1} /></>}
          {look.helmet && <group position={[0, 0.205, 0]}>
            <mesh castShadow><sphereGeometry args={[0.135, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={look.helmet} roughness={0.35} /></mesh>
            <mesh position={[0, 0.004, 0.03]}><cylinderGeometry args={[0.15, 0.15, 0.012, 24]} /><meshStandardMaterial color={look.helmet} roughness={0.35} /></mesh>
          </group>}
          {mask && <mesh position={[0, 0.125, 0.115]} rotation={[1.45, 0, 0]}><coneGeometry args={[0.055, 0.09, 16, 1, true]} /><meshStandardMaterial color="#bfe6ea" transparent opacity={0.6} side={THREE.DoubleSide} /></mesh>}
        </group>
      </group>
    </group>
  );
}
