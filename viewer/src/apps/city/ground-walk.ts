import type { PerspectiveCamera } from 'three';
import { courtWalkGuide, PENGLAI_STOPS, stepOnWalkway, walkArea, walkHeight, WALK_ENTRIES,
  WALK_ORIGIN, WALK_SPAWN, WALK_STOPS } from '../../world/landmarks/hanyuan-walk';

const EYE_HEIGHT = 1.68;
const SPEED = 10;
const WALK_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE',
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
]);

export function createGroundWalk(
  canvas: HTMLCanvasElement, camera: PerspectiveCamera, panel: HTMLElement,
  invalidate: () => void, onExit: () => void,
) {
  const stick = panel.querySelector<HTMLElement>('#walk-stick')!;
  const arrow = panel.querySelector<HTMLElement>('#walk-arrow')!;
  const direction = panel.querySelector<HTMLElement>('#walk-direction')!;
  const exit = panel.querySelector<HTMLButtonElement>('#walk-exit')!;
  const keys = new Set<string>();
  let active = false;
  let foot = WALK_SPAWN;
  let yaw = 0, pitch = 0, stop = 0;
  let lookPointer: { id: number; x: number; y: number } | undefined;
  let stickPointer: number | undefined;
  let side = 0, forward = 0;

  function updateCamera() {
    const x = WALK_ORIGIN.x + foot.x, z = WALK_ORIGIN.z + foot.z;
    const y = walkHeight(foot)! + EYE_HEIGHT;
    camera.position.set(x, y, z);
    camera.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch),
      z - Math.cos(yaw) * Math.cos(pitch));
    const goal = WALK_STOPS[stop];
    if (goal && Math.hypot(goal.x - foot.x, goal.z - foot.z) < 1.8) stop++;
    const area = walkArea(foot);
    const courtGuide = courtWalkGuide(foot);
    const nearBridge = foot.z > -261 && foot.z < -205 && foot.x > -35 && foot.x < 116;
    const bridgeStop = foot.x >= PENGLAI_STOPS[0].x - 1.5 && Math.abs(foot.z - PENGLAI_STOPS[0].z) < 2.1 ? 1 : 0;
    const next = courtGuide?.point ?? (foot.z >= -10 ? WALK_STOPS[stop]
      : nearBridge && area !== '蓬莱亭' ? PENGLAI_STOPS[bridgeStop] : undefined);
    arrow.hidden = !next;
    if (next) arrow.style.rotate = `${Math.atan2(next.x - foot.x, foot.z - next.z) - yaw}rad`;
    const hint = courtGuide?.hint ?? (!next ? area : nearBridge ? area === '太液池与后苑' ? `${area} · 可步行登岛` : area
      : stop === 0 ? `${area} · 向北入宫`
        : stop === 1 ? `${area} · 东侧龙尾道`
          : stop < WALK_STOPS.length - 2 ? `${area} · 随折道登台` : '含元殿 · 沿殿前向中轴走');
    if (direction.textContent !== hint) direction.textContent = hint;
    invalidate();
  }

  function clearInputs() {
    keys.clear();
    const look = lookPointer?.id, move = stickPointer;
    lookPointer = undefined;
    stickPointer = undefined;
    side = forward = 0;
    stick.style.removeProperty('--stick-x');
    stick.style.removeProperty('--stick-y');
    if (look !== undefined && canvas.hasPointerCapture(look)) canvas.releasePointerCapture(look);
    if (move !== undefined && stick.hasPointerCapture(move)) stick.releasePointerCapture(move);
  }

  exit.addEventListener('click', onExit);
  addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });
  addEventListener('keydown', (event) => {
    if (!active || event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onExit();
    } else if (WALK_KEYS.has(event.code) && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      keys.add(event.code);
    }
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  canvas.addEventListener('pointerdown', (event) => {
    if (!active || event.button !== 0 || lookPointer) return;
    lookPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!active || lookPointer?.id !== event.pointerId) return;
    yaw += (event.clientX - lookPointer.x) * 0.006;
    pitch = Math.max(-1.2, Math.min(1.2, pitch - (event.clientY - lookPointer.y) * 0.006));
    lookPointer.x = event.clientX;
    lookPointer.y = event.clientY;
    updateCamera();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(type, (event) => {
      if (lookPointer?.id === event.pointerId) lookPointer = undefined;
    });
    stick.addEventListener(type, (event) => {
      if (stickPointer !== event.pointerId) return;
      stickPointer = undefined;
      side = forward = 0;
      stick.style.removeProperty('--stick-x');
      stick.style.removeProperty('--stick-y');
    });
  }
  function steer(event: PointerEvent) {
    const bounds = stick.getBoundingClientRect();
    const radius = bounds.width * 0.32;
    const x = (event.clientX - bounds.left - bounds.width / 2) / radius;
    const y = (event.clientY - bounds.top - bounds.height / 2) / radius;
    const length = Math.hypot(x, y);
    side = length < 0.12 ? 0 : x / Math.max(1, length);
    forward = length < 0.12 ? 0 : -y / Math.max(1, length);
    stick.style.setProperty('--stick-x', `${side * radius}px`);
    stick.style.setProperty('--stick-y', `${-forward * radius}px`);
  }
  stick.addEventListener('pointerdown', (event) => {
    if (!active || event.button !== 0 || stickPointer !== undefined) return;
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    steer(event);
  });
  stick.addEventListener('pointermove', (event) => {
    if (stickPointer === event.pointerId) steer(event);
  });

  return {
    get active() { return active; },
    start(entry: string) {
      active = true;
      foot = WALK_ENTRIES[entry] ?? WALK_SPAWN;
      yaw = entry === 'taiye' ? Math.PI / 2 : 0;
      pitch = 0.07;
      stop = entry === 'hanyuanTop' ? 1 : 0;
      panel.hidden = false;
      exit.focus({ preventScroll: true });
      updateCamera();
    },
    stop() {
      active = false;
      clearInputs();
      panel.hidden = true;
    },
    update(delta: number) {
      if (!active) return;
      const pressed = (...codes: string[]) => Number(codes.some((code) => keys.has(code)));
      const turn = pressed('KeyE') - pressed('KeyQ');
      const s = side + pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
      const f = forward + pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown');
      if (!s && !f && !turn) return;
      yaw += turn * delta * 1.7;
      const distance = SPEED * delta / Math.max(1, Math.hypot(s, f));
      const next = stepOnWalkway(foot, (Math.cos(yaw) * s + Math.sin(yaw) * f) * distance,
        (Math.sin(yaw) * s - Math.cos(yaw) * f) * distance);
      if (next.x !== foot.x || next.z !== foot.z || turn) {
        foot = next;
        updateCamera();
      }
    },
  };
}
