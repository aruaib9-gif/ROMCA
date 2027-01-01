import { useRef } from "react";
import { goTo, look, use } from "../controls.js";
import { useGame } from "../store.js";
import { unlockSound } from "../sound.js";

/** Looking around and tapping things, shared by every screen with the 3D room. */
export function useLook() {
  const stage = useRef();
  // Look: pointer lock where it exists, dragging everywhere else.
  const drag = useRef(null);
  const press = useRef(null); // a touch that has not moved is a tap on something
  const onUp = (e) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 14) goTo.tap = [e.clientX, e.clientY];
    drag.current = press.current = null;
  };
  const onDown = (e) => {
    unlockSound();
    if (document.pointerLockElement) { use(useGame.getState().near); return; }
    drag.current = [e.clientX, e.clientY];
    press.current = e.pointerType === "mouse" ? null : [e.clientX, e.clientY];
    if (e.pointerType === "mouse") { try { stage.current.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still works */ } }
  };
  const onMove = (e) => {
    if (document.pointerLockElement) { look.dx += e.movementX; look.dy += e.movementY; return; }
    if (!drag.current) return;
    look.dx -= (e.clientX - drag.current[0]) * 1.8;
    look.dy -= (e.clientY - drag.current[1]) * 1.8;
    drag.current = [e.clientX, e.clientY];
  };
  return { stage, handlers: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: () => { drag.current = press.current = null; }, onPointerLeave: () => { drag.current = null; } } };
}
