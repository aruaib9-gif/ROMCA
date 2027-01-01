import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store.js";
import { goTo, keys, look, touch, use } from "../controls.js";
import { drawMonitor } from "../monitor.js";
import { BED_TOP, DRUG_SHELF, DRUG_TROLLEY, SPOTS, blocked, currentSpot, facesBack, isUpright, onBed } from "./layout.js";
import { Bed, Defib, Room } from "./Room.jsx";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Human, PlayerHands } from "./Human.jsx";
import { TEAM_CAST, castOf } from "./cast.js";

const game = () => useGame.getState();
const inPlay = (g) => g.screen === "play" || g.screen === "acls";

// ----------------------------------------------------------------- patients
function patientPose(p) {
  if (p.pose === "stand") return "stand";
  if (p.position === "sit") return p.pose === "chair" ? "sit" : p.pose === "sitfloor" ? "sitfloor" : "halfsit";
  return p.position === "legs" ? "legs" : "lie";
}
const TAG = { red: "#e0281c", yellow: "#f2c511", green: "#27a055", black: "#111111" };
function Patient({ id, index }) {
  const root = useRef();
  const tilt = useRef();
  const p = useGame((g) => g.sim?.patients.find((x) => x.id === id));
  // The simulator changes patients in place, so read the visible parts on each refresh.
  useGame((g) => { const x = g.sim?.patients.find((y) => y.id === id); return x && `${x.position}${x.oxygen}${x.flags.pads}${x.tag}${x.flags.bleeding}${x.v.gcs > 9}${Boolean(x.arrest)}${g.sim.flags.safe}`; });
  useFrame((_, dt) => {
    const s = game().sim;
    const me = s?.patients.find((x) => x.id === id);
    if (!me || !root.current) return;
    const [x, , z] = currentSpot(s, me);
    const up = isUpright(me);
    root.current.position.set(x, up ? 0 : (onBed(me) ? BED_TOP : 0) + 0.1, up ? z : z + 1.28);
    root.current.rotation.x = up ? 0 : -Math.PI / 2;
    const roll = me.position === "side" ? 1.2 : 0;
    if (up || tilt.current.rotation.y > 2) tilt.current.rotation.y = facesBack(me) ? Math.PI : 0;
    else tilt.current.rotation.y += (roll - tilt.current.rotation.y) * Math.min(1, dt * 5);
  });
  if (!p) return null;
  const tourniquet = game().sim.events.some((e) => e.id === "tourniquet" && e.pid === id && !e.failed);
  return (
    <>
      <group ref={root}><group ref={tilt}>
        <Human name={p.cast || castOf(game().sim.scenario.id, id)} seed={index + 1} look={p.look} female={p.sex === "female"} pads={p.flags.pads} mask={Boolean(p.oxygen) || Boolean(p.flags.ventilated)} eyesClosed={Boolean(p.arrest) || p.v.gcs < 10} tourniquet={tourniquet}
          getPose={() => { const me = game().sim?.patients.find((x) => x.id === id) || p; return { pose: patientPose(me), breathing: me.arrest ? 0 : me.v.rr, gasping: me.v.rr > 28, pain: me.v.pain > 5 && me.v.gcs > 9, limp: Boolean(me.arrest) || me.deceased || me.v.gcs < 9 }; }} />
        {p.tag && <mesh position={[0.02, 1.3, 0.16]}><boxGeometry args={[0.13, 0.17, 0.02]} /><meshStandardMaterial color={TAG[p.tag]} emissive={TAG[p.tag]} emissiveIntensity={0.25} /></mesh>}
      </group></group>
      {p.look.blood && <Blood id={id} />}
    </>
  );
}
function Blood({ id }) {
  const ref = useRef();
  useFrame(() => {
    const s = game().sim;
    const p = s?.patients.find((x) => x.id === id);
    if (!p) return;
    const [x, , z] = currentSpot(s, p);
    ref.current.position.set(x + (onBed(p) ? 0.55 : 0.25), 0.02, z + 0.55);
    const r = Math.min(1, 0.45 + s.t / 400);
    if (!s.events.some((e) => e.id === "tourniquet" && e.pid === id && !e.failed)) ref.current.scale.set(r, r * 1.4, 1);
  });
  return <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.42, 28]} /><meshStandardMaterial color="#6d0b0e" roughness={0.15} transparent opacity={0.9} /></mesh>;
}

// --------------------------------------------------------------------- team
const WOMEN = new Set(["ngozi", "ada", "grace"]);
const LOOKS = {
  ngozi: { shirt: "#1f4f8f", trousers: "#1f4f8f", scrubs: true, gloves: true },
  tunde: { shirt: "#e0531b", trousers: "#e0531b", vest: true, helmet: "#f4f4f0", gloves: true },
  ada: { shirt: "#7a4f8f", trousers: "#2c2f38", gloves: true }, musa: { shirt: "#3a5a86", trousers: "#2c2f38", gloves: true }, grace: { shirt: "#1f4f8f", trousers: "#1f4f8f", scrubs: true, gloves: true }, dr: { shirt: "#dfe5e8", trousers: "#2c2f38", gloves: true },
};
const teamPos = {};
function Mate({ id, seed }) {
  const ref = useRef();
  const state = useRef({ pose: "stand", walking: false });
  useFrame((_, dt) => {
    const s = game().sim;
    if (!s || !ref.current) return;
    const spots = SPOTS[s.scenario.place];
    const m = s.team[id];
    const g = ref.current;
    const p = s.patients.find((x) => x.id === (m.task ? m.pid : s.active));
    let to = spots[id];
    let face = null;
    let pose = "stand";
    if (p && !p.hidden) {
      const [x, , z] = currentSpot(s, p);
      const bed = onBed(p);
      const upright = isUpright(p);
      const job = m.task || m.doing;
      face = [x, z];
      if (job === "cpr") { to = [x + (bed ? 0.72 : 0.44), 0, z]; pose = m.doing === "cpr" ? (bed ? "cprStand" : "cpr") : "stand"; }
      else if (job === "bvm" || job === "igel" || job === "oxygen") { to = bed ? [x + 0.1, 0, z - 1.35] : [x, 0, z - (upright ? -0.7 : 0.95)]; pose = bed || upright ? "tend" : "kneel"; }
      else if (job === "defib" || job === "monitor" || job === "draw") { to = m.left > 7 ? [spots.patient[0] + (s.scenario.place === "waiting" ? 2.4 : 1.9), 0, spots.patient[2] + 1.6] : [x - 0.75, 0, z + 0.1]; pose = m.left > 7 ? "stand" : bed ? "tend" : "kneel"; }
      else if (!job && p.arrest && !p.deceased && s.lastCpr === id) { to = [x + 1.15, 0, z + 0.1]; }
      else if (job) { to = [x - 0.75, 0, z + 0.35]; pose = bed || upright ? "tend" : "kneel"; }
    }
    if (g.userData.for !== s) { g.position.set(...to); g.userData.for = s; }
    const dx = to[0] - g.position.x;
    const dz = to[2] - g.position.z;
    const d = Math.hypot(dx, dz);
    const walking = d > 0.06;
    if (walking) { const v = Math.min(d, 2.6 * dt); g.position.x += (dx / d) * v; g.position.z += (dz / d) * v; }
    const angle = walking && d > 0.3 ? Math.atan2(dx, dz) : face ? Math.atan2(face[0] - g.position.x, face[1] - g.position.z) : 0;
    const turn = Math.atan2(Math.sin(angle - g.rotation.y), Math.cos(angle - g.rotation.y));
    g.rotation.y += turn * Math.min(1, dt * 8);
    const busy = !(walking && d > 0.2) && pose !== "stand";
    let reach = null;
    if (busy && p) {
      const [px, , pz] = currentSpot(s, p);
      const top = isUpright(p) ? 1 : (onBed(p) ? BED_TOP : 0) + 0.22;
      const head = m.doing === "bvm" || m.task === "bvm" || m.task === "igel" || m.task === "oxygen";
      reach = head ? [px, top, pz - 0.32] : pose.startsWith("cpr") ? [px, top, pz + 0.1] : m.task === "iv" ? [px - 0.3, top - 0.08, pz + 0.3] : [px, top, pz + 0.02];
    }
    state.current = { pose: busy ? pose : "stand", walking: walking && d > 0.2, reach };
    teamPos[id] = [g.position.x, g.position.z];
  });
  return <group ref={ref}><Human name={TEAM_CAST[id]} seed={seed} look={LOOKS[id]} female={WOMEN.has(id)} getPose={() => state.current} /></group>;
}

// ------------------------------------------------------------------ monitor
function MonitorScreen({ at, rot }) {
  const { canvas, tex } = useMemo(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 420, height: 260 });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, tex: t };
  }, []);
  const last = useRef(0);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ clock }) => {
    const s = game().sim;
    if (!s || clock.elapsedTime - last.current < 0.05) return;
    last.current = clock.elapsedTime;
    const p = s.patients.find((x) => x.id === s.active);
    drawMonitor(canvas.getContext("2d"), 420, 260, p, Boolean(p.flags.monitor), clock.elapsedTime);
    tex.needsUpdate = true;
  });
  return (
    <group position={at} rotation={rot}>
      <mesh castShadow><boxGeometry args={[0.62, 0.42, 0.1]} /><meshStandardMaterial color="#d9e0e2" /></mesh>
      <mesh position={[0, 0.01, 0.052]}><planeGeometry args={[0.55, 0.34]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
      <mesh position={[0, -0.75, -0.02]}><cylinderGeometry args={[0.022, 0.022, 1.1, 12]} /><meshStandardMaterial color="#a9b4b8" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, -1.31, -0.02]}><cylinderGeometry args={[0.24, 0.27, 0.05, 20]} /><meshStandardMaterial color="#56646b" /></mesh>
    </group>
  );
}
/** The wall clock in the megacode bay: arrest time, CPR cycle and adrenaline. */
function CodeTimer() {
  const { canvas, tex } = useMemo(() => { const c = Object.assign(document.createElement("canvas"), { width: 512, height: 200 }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { canvas: c, tex: t }; }, []);
  const last = useRef(-1);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ clock }) => {
    const s = game().sim;
    if (!s?.acls || clock.elapsedTime - last.current < 0.25) return;
    last.current = clock.elapsedTime;
    const c = canvas.getContext("2d");
    c.fillStyle = "#07131a"; c.fillRect(0, 0, 512, 200);
    s.clocks().forEach(([label, value, late], i) => { c.fillStyle = "#a9bcc4"; c.font = "26px Barlow, sans-serif"; c.fillText(label, 18 + i * 168, 52); c.fillStyle = late ? "#ffb27d" : "#ffffff"; c.font = '600 74px "Barlow Condensed", sans-serif'; c.fillText(value, 18 + i * 168, 142); });
    tex.needsUpdate = true;
  });
  return <group position={[2.15, 2.28, -4.86]}><mesh><boxGeometry args={[1.5, 0.62, 0.06]} /><meshStandardMaterial color="#27363d" /></mesh><mesh position={[0, 0, 0.034]}><planeGeometry args={[1.42, 0.555]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh></group>;
}
function Kit() {
  const place = useGame((g) => g.sim?.scenario.place);
  const pads = useGame((g) => g.sim?.patients.find((p) => p.id === g.sim.active)?.flags.pads);
  const active = useGame((g) => g.sim?.active);
  const back = useGame((g) => (g.sim?.patients[0].pose === "bed" && g.sim.patients[0].position === "sit" ? 0.85 : 0));
  const s = game().sim;
  if (!s) return null;
  const p = s.patients.find((x) => x.id === active);
  const [x, , z] = p.hidden ? [0, 0, -1.3] : currentSpot(s, p);
  return (
    <>
      <Bed at={[0, 0, -1.1]} back={back} />
      {s.acls && <CodeTimer />}
      {place === "resus" ? <MonitorScreen at={[-0.95, 1.5, -2.7]} rot={[0, 0.35, 0]} /> : place !== "drugroom" && <MonitorScreen at={[x - 1.15, 1.34, z - 1.15]} rot={[0, 0.5, 0]} />}
      {pads && !p.hidden ? <Defib at={onBed(p) ? [2.25, 0.91, -3.85] : [x - 0.72, 0, z - 0.45]} rot={[0, 0.5, 0]} /> : <Defib at={[2.4, 0.91, -3.9]} />}
    </>
  );
}

// ------------------------------------------------------------------- player
function targets(s) {
  const list = s.patients.filter((p) => !p.hidden).map((p) => { const [x, , z] = currentSpot(s, p); return { kind: "patient", id: p.id, at: [x, isUpright(p) ? 1.1 : onBed(p) ? 0.9 : 0.2, z], label: `Examine ${p.name}`, reach: 2.9 }; });
  for (const [id, pos] of Object.entries(teamPos)) if (s.team[id]) list.push({ kind: "team", id, at: [pos[0], 1.35, pos[1]], label: `Talk to ${s.team[id].name}`, reach: 2.6 });
  list.push({ kind: "drug", at: DRUG_TROLLEY, label: "Open the drug trolley", reach: 2.2 }, { kind: "drug", at: DRUG_SHELF, label: "Open the drug room", reach: 2.6 });
  if (s.scenario.tasksOnly) list.push({ kind: "task", at: [10.4, 1.1, 0], label: "Open the stock check", reach: 3 });
  return list;
}
const eye = new THREE.Vector3();
const dir = new THREE.Vector3();
function Player() {
  const { camera, size } = useThree();
  const me = useRef({ yaw: 0, pitch: 0, for: null, bob: 0 });
  const hands = useRef();
  useFrame((_, rawDt) => {
    const g = game();
    const s = g.sim;
    if (!s) return;
    const dt = Math.min(rawDt, 0.05);
    const m = me.current;
    if (m.for !== s) {
      const [x, z, yaw] = SPOTS[s.scenario.place].start;
      camera.position.set(x, 1.62, z);
      m.yaw = yaw; m.pitch = s.scenario.place === "deck" ? -0.12 : -0.3; m.for = s;
    }
    const free = inPlay(g) && !g.panel && !g.paused;
    const active = s.patients.find((p) => p.id === s.active);
    const watching = inPlay(g) && g.panel && !active.hidden && g.panel !== "task";
    if (free) {
      m.yaw -= look.dx * 0.0023;
      m.pitch = THREE.MathUtils.clamp(m.pitch - look.dy * 0.0023, -1.35, 1.1);
      const f = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
      const r = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
      if (f || r) {
        const v = (3.1 * dt) / Math.hypot(f, r);
        const dx = (-Math.sin(m.yaw) * f + Math.cos(m.yaw) * r) * v;
        const dz = (-Math.cos(m.yaw) * f - Math.sin(m.yaw) * r) * v;
        if (!blocked(camera.position.x + dx, camera.position.z)) camera.position.x += dx;
        if (!blocked(camera.position.x, camera.position.z + dz)) camera.position.z += dz;
        m.bob += dt * 9;
      }
    }
    look.dx = look.dy = 0;
    const cprMe = s.cpr?.by === "you";
    if (watching || cprMe || goTo.patient) {
      // Step up to the patient and frame them beside (or above) the open panel.
      const [x, , z] = currentSpot(s, active);
      const wide = size.width > 860;
      const side = isUpright(active) ? 0.75 : 0.5;
      const stand = [x + (isUpright(active) ? 0.4 : 0.62), z + (side + 0.55) * (facesBack(active) ? -1 : 1)];
      camera.position.x += (stand[0] - camera.position.x) * Math.min(1, dt * 3);
      camera.position.z += (stand[1] - camera.position.z) * Math.min(1, dt * 3);
      const lookY = isUpright(active) ? 1.05 : onBed(active) ? 0.85 : 0.2;
      const yaw = Math.atan2(-(x - camera.position.x), -(z - camera.position.z)) + (wide && watching ? 0.24 : 0);
      const pitch = Math.atan2(lookY - 1.62, Math.hypot(x - camera.position.x, z - camera.position.z)) - (wide || !watching ? 0 : 0.42);
      m.yaw += Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw)) * Math.min(1, dt * 4);
      m.pitch += (pitch - m.pitch) * Math.min(1, dt * 4);
      if (Math.hypot(stand[0] - camera.position.x, stand[1] - camera.position.z) < 0.15 || keys.size) goTo.patient = false;
    }
    camera.position.y = 1.62 + Math.sin(m.bob) * 0.018 - (cprMe ? 0.5 - Math.sin(performance.now() / 85) * 0.03 : 0);
    camera.rotation.set(m.pitch, m.yaw, 0, "YXZ");

    hands.current.position.copy(camera.position);
    hands.current.quaternion.copy(camera.quaternion);
    hands.current.visible = !g.panel;
    let near = null;
    if (free) {
      camera.getWorldDirection(dir);
      let best = 0.8;
      for (const t of targets(s)) {
        eye.set(...t.at).sub(camera.position);
        const d = eye.length();
        const facing = eye.normalize().dot(dir);
        if (d < t.reach && facing > best) { best = facing; near = t; }
      }
    }
    if (goTo.tap) {
      // Use whatever is nearest to the finger, at any sensible distance.
      const [tx, ty] = goTo.tap;
      goTo.tap = null;
      if (free) {
        let hit = null;
        let best = 95;
        for (const t of targets(s)) {
          eye.set(...t.at);
          if (eye.distanceTo(camera.position) > (t.kind === "drug" ? 6 : 14)) continue;
          eye.project(camera);
          if (eye.z > 1) continue;
          const d = Math.hypot(((eye.x + 1) / 2) * size.width - tx, ((1 - eye.y) / 2) * size.height - ty);
          if (d < best) { best = d; hit = t; }
        }
        if (hit) { use(hit); return; }
      }
    }
    if (near?.label !== g.near?.label) useGame.setState({ near });
  });
  return <group ref={hands}><PlayerHands name={TEAM_CAST.ngozi} simple={<Hands />} /></group>;
}
function Hands() {
  const glove = <meshStandardMaterial color="#2f86d6" roughness={0.45} />;
  const hand = (s) => (
    <group key={s} position={[s * 0.19, -0.25, -0.46]} rotation={[0.45, s * 0.28, s * -0.12]}>
      <mesh scale={[1, 0.42, 1.12]}><sphereGeometry args={[0.046, 20, 14]} />{glove}</mesh>
      {[-0.03, -0.01, 0.011, 0.031].map((x, i) => <group key={x} position={[x * 1.05, 0.004, -0.04]} rotation={[-0.12, -x * 5, 0]}>
        <mesh position={[0, 0, -0.022]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.0098, 0.036, 5, 12]} />{glove}</mesh>
        <mesh position={[0, -0.005, -0.057 - (i === 1 || i === 2 ? 0.006 : 0)]} rotation={[Math.PI / 2 - 0.35, 0, 0]}><capsuleGeometry args={[0.009, 0.026, 5, 12]} />{glove}</mesh>
      </group>)}
      <mesh position={[s * -0.047, 0.002, -0.016]} rotation={[Math.PI / 2, 0, s * -0.75]}><capsuleGeometry args={[0.0115, 0.04, 5, 12]} />{glove}</mesh>
      <mesh position={[0, -0.002, 0.055]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.034, 0.031, 0.05, 20]} />{glove}</mesh>
      <mesh position={[0, -0.004, 0.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.044, 0.033, 0.25, 20]} /><meshStandardMaterial color="#17404a" roughness={0.9} /></mesh>
    </group>
  );
  return <>{hand(-1)}{hand(1)}</>;
}

function Lights() {
  const { gl, scene } = useThree();
  useEffect(() => {
    // Soft light from every side, so skin, cloth and steel catch it properly.
    const make = new THREE.PMREMGenerator(gl);
    const env = make.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.26;
    make.dispose();
    return () => { scene.environment = null; env.dispose(); };
  }, [gl, scene]);
  const sun = useRef();
  useEffect(() => { sun.current.target.position.set(0, 0, 6); sun.current.target.updateMatrixWorld(); }, []);
  return (
    <>
      <hemisphereLight args={["#f4fbff", "#8d8574", 0.55]} />
      <directionalLight ref={sun} position={[7, 16, 14]} intensity={2.3} color="#fff0d6" castShadow shadow-mapSize={touch() ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}>
        <orthographicCamera attach="shadow-camera" args={[-17, 17, 17, -17, 1, 45]} />
      </directionalLight>
      {[-8, 0, 7.5].map((x) => <pointLight key={x} position={[x, 2.7, -0.6]} intensity={4.2} distance={9} color="#f3faff" />)}
    </>
  );
}

export default function World() {
  const sim = useGame((g) => g.sim);
  if (!sim) return null;
  return (
    <Canvas shadows dpr={touch() ? [1, 1.5] : [1, 1.75]} camera={{ fov: 68, near: 0.05, far: 220 }} fallback={<p className="nogl">3D is not available on this device. The buttons still work.</p>}>
      <color attach="background" args={["#bcd9e4"]} />
      <fog attach="fog" args={["#bcd9e4", 40, 170]} />
      <Lights />
      <Room place={sim.scenario.place} />
      <Kit />
      {sim.patients.filter((p) => !p.hidden).map((p, i) => <Patient key={`${sim.scenario.id}${p.id}`} id={p.id} index={i} />)}
      {Object.keys(sim.team).map((id, i) => <Mate key={id} id={id} seed={2 + i * 2} />)}
      <Player />
    </Canvas>
  );
}
