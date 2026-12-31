import { Component, Suspense, useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Person, POSES } from "./Person.jsx";
import { personUrl } from "./cast.js";

// Realistic people. The files use centimetres, stand in an A-pose, face +z and
// have their left side at +x. Every joint angle below is a turn about those
// axes, so the same pose table drives any character.
const setup = (l) => l.setMeshoptDecoder(MeshoptDecoder);
export const preload = (name) => useLoader.preload(GLTFLoader, personUrl(name), setup);

const V = (...a) => new THREE.Vector3(...a);
const X = V(1, 0, 0);
const DOWN = V(0, -1, 0);
const rx = (a) => new THREE.Quaternion().setFromAxisAngle(X, a);
const between = (a, b) => new THREE.Quaternion().setFromUnitVectors(a, b);
const inv = (q) => q.clone().invert();

// ------------------------------------------------------- wounds, pads, gloves
const textures = {};
function texture(name) {
  if (textures[name]) return textures[name];
  const c = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
  const x = c.getContext("2d");
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const blob = (cx, cy, r, color) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.6, `rgba(${color},.85)`); g.addColorStop(1, `rgba(${color},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  if (name === "blood") {
    blob(128, 128, 82, "70,4,6");
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.28; const d = 40 + rnd() * 62; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 9 + rnd() * 20, "82,6,8"); }
    blob(128, 118, 26, "30,1,2");
  } else if (name === "soot") {
    x.globalAlpha = 0.62;
    for (let i = 0; i < 22; i++) { const a = rnd() * 6.28; const d = rnd() * 62; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.8, 16 + rnd() * 26, "14,11,10"); }
  } else if (name === "rash") {
    x.globalAlpha = 0.3;
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.28; const d = Math.sqrt(rnd()) * 100; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 7 + rnd() * 15, "150,52,42"); }
  } else if (name === "pad") {
    x.fillStyle = "#e9eef0"; x.beginPath(); x.roundRect(44, 24, 168, 208, 34); x.fill();
    x.strokeStyle = "#8fa3ab"; x.lineWidth = 5; x.stroke(); x.fillStyle = "#c33f1c"; x.fillRect(118, 92, 20, 72); x.fillRect(92, 118, 72, 20);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (textures[name] = t);
}

/** A second skin made from part of a mesh, so it bends with the body. */
function shell(mesh, keep, { lift = 0, uv, material, flip }) {
  const g = mesh.geometry;
  const { position: P, normal: N } = g.attributes;
  const v = V();
  const n = V();
  const ok = new Uint8Array(P.count);
  for (let i = 0; i < P.count; i++) ok[i] = keep(v.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i), i) ? 1 : 0;
  const ix = [];
  for (let i = 0; i < g.index.count; i += 3) { const [a, b, c] = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)]; if (flip ? ok[a] && ok[b] && ok[c] : ok[a] || ok[b] || ok[c]) ix.push(a, b, c); }
  if (!ix.length) return null;
  const out = new THREE.BufferGeometry();
  for (const k of ["normal", "skinIndex", "skinWeight"]) out.setAttribute(k, g.attributes[k]);
  const pos = new Float32Array(P.count * 3);
  const uvs = uv && new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    if (uv) uv(v).forEach((q, k) => { uvs[i * 2 + k] = q; });
    n.fromBufferAttribute(N, i).normalize();
    v.addScaledVector(n, lift).toArray(pos, i * 3);
  }
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("uv", uv ? new THREE.BufferAttribute(uvs, 2) : g.attributes.uv);
  out.setIndex(ix);
  const m = new THREE.SkinnedMesh(out, material);
  m.bind(mesh.skeleton, mesh.bindMatrix);
  m.frustumCulled = false;
  return m;
}
/** Projects a picture onto the front of the body at a point, r centimetres wide. */
function decal(mesh, name, at, r, rough = 0.6, angle = 0) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return shell(mesh, (p, n) => Math.hypot(p.x - at.x, p.y - at.y) < r * 1.1 && Math.abs(p.z - at.z) < r * 1.3 && n.z > 0.05, {
    lift: 0.12,
    uv: (p) => { const [dx, dy] = [(p.x - at.x) / (2 * r), (p.y - at.y) / (2 * r)]; return [0.5 + dx * c - dy * s, 0.5 + dx * s + dy * c]; },
    material: new THREE.MeshStandardMaterial({ map: texture(name), transparent: true, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  });
}

/** Keeps the parts of the body that follow the named bones. */
function part(mesh, test, options) {
  const { skinIndex: I, skinWeight: W } = mesh.geometry.attributes;
  const mine = mesh.skeleton.bones.map((b) => test.test(b.name));
  return shell(mesh, (p, n, i) => { let w = 0; for (let q = 0; q < 4; q++) if (mine[I.getComponent(i, q)]) w += W.getComponent(i, q); return w > 0.35; }, { flip: true, ...options });
}
const gloves = (body) => part(body, /Hand|Finger/, { lift: 0.18, material: new THREE.MeshStandardMaterial({ color: "#2b7fd0", roughness: 0.42, side: THREE.DoubleSide }) });

// -------------------------------------------------------------- the skeleton
const JOINTS = ["Spine", "Spine1", "Spine2", "Neck", "Head", ...["L", "R"].flatMap((s) => ["Thigh", "Calf", "Foot", "UpperArm", "Forearm", "Hand"].map((b) => `${s}_${b}`))];
function buildRig(source) {
  const root = clone(source);
  root.updateMatrixWorld(true);
  const bones = {};
  const meshes = {};
  root.traverse((o) => {
    if (o.isBone && o.name.startsWith("Bip01_")) bones[o.name.slice(6)] = o;
    if (o.isSkinnedMesh) {
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
      const kind = o.material.name;
      o.material = o.material.clone();
      o.material.roughness = { head: 0.58, helmet: 0.35, opacity: 0.75 }[kind] ?? 0.88;
      if (kind === "opacity") { o.material.side = THREE.DoubleSide; o.material.alphaToCoverage = true; }
      if (o.material.normalMap) o.material.normalMap.anisotropy = 4;
      if (o.material.map) o.material.map.anisotropy = 8;
      meshes[kind] = o;
    }
  });
  const rest = {};
  const at = (name) => rest[name].at;
  for (const [name, b] of Object.entries(bones)) {
    const parent = new THREE.Quaternion();
    b.parent.getWorldQuaternion(parent);
    rest[name] = { local: b.quaternion.clone(), parent, unparent: inv(parent), at: b.getWorldPosition(V()), matrix: b.matrixWorld.clone() };
  }
  const dir = (a, b) => at(b).clone().sub(at(a)).normalize();
  const hang = {};
  for (const s of ["L", "R"]) hang[s] = { upper: between(dir(`${s}_UpperArm`, `${s}_Forearm`), DOWN), fore: between(dir(`${s}_Forearm`, `${s}_Hand`), DOWN), hand: between(dir(`${s}_Hand`, `${s}_Finger2`), DOWN) };
  const hip = at("L_Thigh").clone().add(at("R_Thigh")).multiplyScalar(0.5);
  const base = root.position.clone();
  const len = { upper: at("L_UpperArm").distanceTo(at("L_Forearm")), fore: at("L_Forearm").distanceTo(at("L_Hand")) };
  return { root, bones, meshes, rest, at, hang, hip, base, len };
}
const tmp = new THREE.Quaternion();
/** Turns a joint by `turn`, given about the model's own axes. */
function turnJoint(rig, name, turn) {
  const r = rig.rest[name];
  rig.bones[name].quaternion.copy(r.unparent).multiply(tmp.copy(turn).multiply(r.parent)).multiply(r.local);
}
// Palms down, fingers forward: the hands of someone pressing on a chest.
const PALM = Object.fromEntries([["L", -1], ["R", 1]].map(([s, m]) => {
  const from = new THREE.Matrix4().makeBasis(V(m, 0, 0), DOWN.clone(), V(m, 0, 0).cross(DOWN));
  const to = new THREE.Matrix4().makeBasis(DOWN.clone(), V(0, 0, 1), DOWN.clone().cross(V(0, 0, 1)));
  return [s, new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()))];
}));

/** Upper arm and forearm directions that put the wrist on a point. */
function reachFor({ upper: a, fore: b }, shoulder, wrist, m) {
  const line = wrist.clone().sub(shoulder);
  const d = Math.min(line.length(), a + b - 0.3);
  line.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const pole = V(m * 0.8, -0.35, -0.5).projectOnPlane(line).normalize();
  const elbow = line.clone().multiplyScalar(along).addScaledVector(pole, out);
  return [between(DOWN, elbow.clone().normalize()), between(DOWN, line.multiplyScalar(d).sub(elbow).normalize())];
}

/** Things fixed to a bone, placed in standing coordinates (centimetres). */
function On({ rig, bone, children }) {
  const holder = useMemo(() => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    g.matrix.copy(rig.rest[bone].matrix).invert();
    return g;
  }, [rig, bone]);
  useEffect(() => { const b = rig.bones[bone]; b.add(holder); return () => { b.remove(holder); }; }, [rig, bone, holder]);
  return createPortal(children, holder);
}
/** Centre and half-widths of a limb at a point part of the way along it. */
function girth(rig, bone, from, to, k) {
  const c = rig.at(from).clone().lerp(rig.at(to), k);
  const box = new THREE.Box3();
  const { position: P, skinIndex: I, skinWeight: W } = rig.meshes.body.geometry.attributes;
  const id = rig.meshes.body.skeleton.bones.indexOf(rig.bones[bone]);
  const v = V();
  for (let i = 0; i < P.count; i++) {
    if (Math.abs(P.getY(i) - c.y) > 3.5) continue;
    let w = 0;
    for (let q = 0; q < 4; q++) if (I.getComponent(i, q) === id) w += W.getComponent(i, q);
    if (w > 0.5) box.expandByPoint(v.fromBufferAttribute(P, i));
  }
  if (box.isEmpty()) return { c, a: 8, b: 9 };
  const m = box.getCenter(V());
  const s = box.getSize(V());
  return { c: V(m.x, c.y, m.z), a: s.x / 2 + 0.7, b: s.z / 2 + 0.7 };
}
function Band({ rig, bone, from, to, k, color, h = 4 }) {
  const { c, a, b } = useMemo(() => girth(rig, bone, from, to, k), [rig, bone, from, to, k]);
  return <On rig={rig} bone={bone}><mesh position={c} scale={[a * 0.93, 1, b * 0.95]} castShadow><cylinderGeometry args={[1, 1, h, 28, 1, true]} /><meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.7} /></mesh></On>;
}
function Splint({ rig }) {
  const { c, a } = useMemo(() => girth(rig, "L_Calf", "L_Calf", "L_Foot", 0.4), [rig]);
  return (
    <>
      <On rig={rig} bone="L_Calf">{[-1, 1].map((s) => <mesh key={s} position={[c.x + s * (a + 1), c.y, c.z]} castShadow><boxGeometry args={[1.6, 44, 9]} /><meshStandardMaterial color="#e39a2d" roughness={0.8} /></mesh>)}</On>
      {[0.12, 0.72].map((k) => <Band key={k} rig={rig} bone="L_Calf" from="L_Calf" to="L_Foot" k={k} color="#22303a" />)}
    </>
  );
}
function Mask({ rig }) {
  const at = rig.at("MUpperLip");
  return (
    <On rig={rig} bone="Head">
      <group position={[0, at.y + 0.6, at.z + 0.4]} rotation={[0.12, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[4, 5.4, 5]}><sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#d8f2f4" transparent opacity={0.38} roughness={0.15} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh position={[0, -1.4, 5.2]} rotation={[0.9, 0, 0]}><cylinderGeometry args={[1, 1, 3, 14]} /><meshStandardMaterial color="#4cae7f" roughness={0.5} /></mesh>
        <mesh position={[0, -8, 6]} scale={[4, 6.5, 1.6]}><sphereGeometry args={[1, 18, 14]} /><meshPhysicalMaterial color="#e6f4f5" transparent opacity={0.45} roughness={0.2} depthWrite={false} /></mesh>
      </group>
    </On>
  );
}

const FOOT = { kneel: 1.05, cpr: 1.05, lie: 0.5, legs: 0.4, halfsit: 0.4, sitfloor: 0.25 };
function Real({ name, look = {}, seed = 0, getPose, eyesClosed, pads, mask, tourniquet }) {
  const file = useLoader(GLTFLoader, personUrl(name), setup);
  const rig = useMemo(() => buildRig(file.scene), [file]);
  const outer = useRef();
  const now = useRef(null);

  useEffect(() => {
    const { meshes, at } = rig;
    if (meshes.tools) meshes.tools.visible = false;
    if (meshes.helmet) meshes.helmet.visible = Boolean(look.helmet);
    const wet = Boolean(look.wet);
    for (const k of ["body", "head", "opacity"]) if (meshes[k]) { meshes[k].material.color.set(wet && k !== "head" ? "#8d959a" : "#ffffff"); if (wet) meshes[k].material.roughness = 0.32; }
    const extra = [];
    if (look.gloves) extra.push(gloves(meshes.body));
    if (look.blood) { const a = at("L_Thigh").clone().lerp(at("L_Calf"), 0.55); extra.push(decal(meshes.body, "blood", a, 15, 0.25)); }
    if (look.soot) extra.push(decal(meshes.head, "soot", V(0, at("MUpperLip").y + 1.5, at("MUpperLip").z), 7.5, 0.9));
    if (look.rash) {
      extra.push(decal(meshes.head, "rash", V(0, at("MUpperLip").y - 3, 2), 13, 0.6));
      for (const s of ["L", "R"]) extra.push(decal(meshes.body, "rash", at(`${s}_Forearm`).clone().lerp(at(`${s}_Hand`), 0.45), 12, 0.6));
    }
    if (pads) extra.push(decal(meshes.body, "pad", V(-9, at("Spine2").y + 5, 6), 8.5, 0.5, 0.25), decal(meshes.body, "pad", V(11.5, at("Spine2").y - 9, 6), 8.5, 0.5, -0.3));
    const made = extra.filter(Boolean);
    for (const m of made) rig.root.add(m);
    return () => { for (const m of made) { rig.root.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  }, [rig, look, pads]);

  useFrame(({ clock }, dt) => {
    const { pose = "stand", walking, breathing = 14, gasping, reach, pain, limp } = getPose?.() || {};
    const target = POSES[pose] || POSES.stand;
    const foot = FOOT[pose];
    if (!now.current) now.current = { ...target, armL: [...target.armL], armR: [...target.armR], foot: foot ?? 0, flat: foot === undefined ? 1 : 0, reach: 0, blink: 0 };
    const n = now.current;
    const k = 1 - Math.exp(-dt * 7);
    for (const key of ["hips", "lean", "head", "elbow", "leg", "knee"]) n[key] += (target[key] - n[key]) * k;
    for (const key of ["armL", "armR"]) for (const i of [0, 1]) n[key][i] += (target[key][i] - n[key][i]) * k;
    n.foot += ((foot ?? 0) - n.foot) * k;
    n.flat += ((foot === undefined ? 1 : 0) - n.flat) * k;
    n.reach += ((reach ? 1 : 0) - n.reach) * k;
    if (reach) n.point = reach;
    const t = clock.elapsedTime + seed * 3.1;
    const cpr = pose.startsWith("cpr");
    const press = cpr ? (Math.sin(t * 11.7) + 1) * 0.5 : 0;
    const stride = walking ? Math.sin(t * 7.6) * 0.5 : 0;
    const swell = breathing ? Math.sin((t * breathing * Math.PI * 2) / 60) * (gasping ? 0.045 : 0.018) : 0;
    const idle = pose === "stand" && !walking ? Math.sin(t * 0.7) * 0.012 : 0;

    const spine = rx(n.lean * 0.7 + press * 0.05 + idle);
    const upper = rx(n.lean * 0.15 + press * 0.02 - swell);
    turnJoint(rig, "Spine", spine);
    turnJoint(rig, "Spine1", upper);
    turnJoint(rig, "Spine2", upper);
    turnJoint(rig, "Neck", rx(n.head * 0.45 + swell * 2));
    const glance = pose === "stand" && !limp ? Math.sin(t * 0.43) * 0.12 : 0;
    turnJoint(rig, "Head", rx(n.head * 0.55).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), limp ? 0.32 : glance)));
    const chest = spine.clone().multiply(upper).multiply(upper);
    const unspine = inv(spine);
    for (const s of ["L", "R"]) {
      const step = s === "L" ? stride : -stride;
      const bend = n.knee + (walking ? Math.max(0, -step) * 1.2 : 0);
      turnJoint(rig, `${s}_Thigh`, unspine.clone().multiply(rx(n.leg + step)));
      turnJoint(rig, `${s}_Calf`, rx(bend));
      turnJoint(rig, `${s}_Foot`, rx(n.foot - (walking ? 0 : (n.leg + bend) * n.flat)));
    }
    // Turning at the waist moves the hips, so put them back where they belong.
    const waist = rig.at("Spine");
    const moved = rig.hip.clone().sub(waist).applyQuaternion(spine).add(waist);
    const lift = (n.hips / 0.95 - 1) * rig.hip.y + (walking ? Math.abs(Math.cos(t * 7.6)) * 2 - 2 : 0);
    rig.root.position.copy(rig.base).add(rig.hip).sub(moved);
    rig.root.position.y += lift;

    let goal = null;
    if (n.reach > 0.02 && n.point && outer.current) { outer.current.updateWorldMatrix(true, false); goal = outer.current.worldToLocal(V(...n.point)); if (cpr) goal.y += 3 - press * 5; }
    for (const [s, m] of [["L", 1], ["R", -1]]) {
      const h = rig.hang[s];
      const [ax, az] = n[`arm${s}`];
      const swing = (s === "L" ? -stride : stride) * 0.7;
      let up = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax + swing, 0, az * (n.flat < 0.5 ? 0.62 : 1) + m * 0.07));
      up.premultiply(chest);
      let fore = up.clone().multiply(rx(n.elbow));
      let hand = fore.clone();
      if (goal) {
        rig.root.updateWorldMatrix(false, true);
        const shoulder = outer.current.worldToLocal(rig.bones[`${s}_UpperArm`].getWorldPosition(V()));
        const wrist = goal.clone().add(V(cpr ? m * 1.5 : m * 9, cpr ? 7 + (s === "R" ? 3 : 0) : 9, cpr ? -5 : -8));
        const [q1, q2] = reachFor(rig.len, shoulder, wrist, m);
        up = up.slerp(q1, n.reach);
        fore = fore.slerp(q2, n.reach);
        hand = hand.slerp(PALM[s], n.reach);
      }
      const wUp = up.multiply(h.upper);
      const wFore = fore.multiply(h.fore);
      const wHand = hand.multiply(h.hand);
      turnJoint(rig, `${s}_UpperArm`, inv(chest).multiply(wUp));
      turnJoint(rig, `${s}_Forearm`, inv(wUp).multiply(wFore));
      turnJoint(rig, `${s}_Hand`, inv(wFore).multiply(wHand));
    }
    const beat = (t * 0.27 + seed * 0.37) % 1;
    const shut = eyesClosed ? 1 : beat > 0.965 ? 1 : 0;
    n.blink += (shut - n.blink) * (1 - Math.exp(-dt * 26));
    for (const kind of ["head", "opacity"]) {
      const o = rig.meshes[kind];
      if (!o?.morphTargetInfluences) continue;
      o.morphTargetInfluences[0] = n.blink;
      o.morphTargetInfluences[1] = pain ? 0.8 : 0;
      o.morphTargetInfluences[2] = limp ? 0.22 : gasping ? 0.16 : 0;
    }
  });

  return (
    <group ref={outer} scale={0.01}>
      <primitive object={rig.root} />
      {mask && <Mask rig={rig} />}
      {tourniquet && <><Band rig={rig} bone="L_Thigh" from="L_Thigh" to="L_Calf" k={0.27} color="#e8571a" /><Band rig={rig} bone="L_Thigh" from="L_Thigh" to="L_Calf" k={0.27} color="#14181b" h={1.4} /></>}
      {look.splint && <Splint rig={rig} />}
    </group>
  );
}

// The simple figure stands in while a character loads, or if one cannot.
class Backup extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.simple : this.props.children; }
}
export function Human(props) {
  const simple = <Person {...props} />;
  return <Backup simple={simple}><Suspense fallback={simple}><Real {...props} /></Suspense></Backup>;
}

/** The player's own gloved hands, held out in front of the camera. */
function RealHands({ name }) {
  const file = useLoader(GLTFLoader, personUrl(name), setup);
  const root = useMemo(() => {
    const rig = buildRig(file.scene);
    const body = rig.meshes.body;
    for (const m of Object.values(rig.meshes)) m.visible = false;
    rig.root.add(part(body, /Hand|Finger|Forearm|UpperArm/, { material: body.material }), gloves(body));
    for (const [s, m] of [["L", 1], ["R", -1]]) {
      const [up, fore] = reachFor(rig.len, rig.at(`${s}_UpperArm`), V(m * 14.5, 136, 45), m);
      const h = rig.hang[s];
      const wUp = up.multiply(h.upper);
      const wFore = fore.multiply(h.fore);
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.28, m * -0.2, m * 0.35));
      const wHand = tilt.multiply(PALM[s]).multiply(h.hand);
      turnJoint(rig, `${s}_UpperArm`, wUp);
      turnJoint(rig, `${s}_Forearm`, inv(wUp).multiply(wFore));
      turnJoint(rig, `${s}_Hand`, inv(wFore).multiply(wHand));
    }
    return rig.root;
  }, [file]);
  return <group position={[0, -1.6, 0.1]} rotation={[0, Math.PI, 0]} scale={0.01}><primitive object={root} /></group>;
}
export const PlayerHands = ({ name, simple }) => <Backup simple={simple}><Suspense fallback={simple}><RealHands name={name} /></Suspense></Backup>;
