import { DAMING_SHIFT_Z } from '../layout/layout.ts';
import { DAMING_COURTS, DAMING_COURT_EXIT, DAMING_SHORE_TURN_Z, DAMING_SIDE_STEPS, HANYUAN_APPROACH, HANYUAN_ORIGIN,
  HANYUAN_STAIR_WIDTH, HANYUAN_TERRACE_RAILS } from './palace-approach.ts';
import { DANFENG_LAYOUT } from './danfeng-gate.ts';
import { LINDE_ENTRY } from './linde-complex.ts';
import { sampleOutline, TAIYE_ORIGIN, TAIYE_OUTER } from '../water/waterscape.ts';
import { PENGLAI_WALK, penglaiHeight } from './taiye-walk.ts';
import { DAMING_SIDE_HALLS } from './daming-court-design.ts';

export type FootPoint = { x: number; z: number };

export const WALK_ORIGIN = { x: HANYUAN_ORIGIN.x, z: HANYUAN_ORIGIN.z + DAMING_SHIFT_Z };
export const WALK_SPAWN = { x: 0, z: 154 };
export const WALK_ENTRIES: Record<string, FootPoint> = {
  palace: WALK_SPAWN, hanyuanTop: { x: 100, z: 84 }, taiye: { x: 17, z: -232 },
};
export const PENGLAI_STOPS = [
  { x: PENGLAI_WALK.shore - HANYUAN_ORIGIN.x - 1.5, z: PENGLAI_WALK.z - HANYUAN_ORIGIN.z },
  { x: PENGLAI_WALK.temple - HANYUAN_ORIGIN.x + 3, z: PENGLAI_WALK.z - HANYUAN_ORIGIN.z },
] as const;
export const WALK_STOPS: readonly FootPoint[] = [
  { x: 0, z: 84 }, { x: 104, z: 84 },
  ...HANYUAN_APPROACH.map(([x, z]) => ({ x, z })), { x: 58, z: 35 }, { x: 0, z: 35 },
];

const pond = sampleOutline(TAIYE_OUTER.map(([x, z]) => [x * 1.012, z * 1.012]));
function insidePond(x: number, z: number) {
  x -= TAIYE_ORIGIN.x - HANYUAN_ORIGIN.x;
  z -= TAIYE_ORIGIN.z - HANYUAN_ORIGIN.z;
  let inside = false;
  for (let i = 0, j = pond.length - 1; i < pond.length; j = i++) {
    const [ax, az] = pond[i], [bx, bz] = pond[j];
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) inside = !inside;
  }
  return inside;
}

// 地面、主殿和围墙通行界按展示坐标取，殿内不进入；有门的朝院可从南面中门进出。
export function walkHeight({ x, z }: FootPoint): number | undefined {
  const island = penglaiHeight(x + HANYUAN_ORIGIN.x, z + HANYUAN_ORIGIN.z);
  if (island !== undefined) return island;
  const halfWidth = HANYUAN_STAIR_WIDTH / 2 - 0.45;
  const a = Math.abs(x);
  const box = (cx: number, cz: number, w: number, d: number) =>
    Math.abs(x - cx) < w / 2 + 0.4 && Math.abs(z - cz) < d / 2 + 0.4;
  if (a > 188 || z < -318 || z > 164) return;
  const gateZ = DANFENG_LAYOUT.z - WALK_ORIGIN.z;
  if (z > gateZ && a > 53.5) return;
  if (Math.abs(z - gateZ) <= DANFENG_LAYOUT.depth / 2 + 0.4 &&
    DANFENG_LAYOUT.pierCenters.some((pier) => Math.abs(pier - x) <= DANFENG_LAYOUT.pierWidth / 2 + 0.4)) return;
  if (Math.abs(z - gateZ) < 1.5 && a > 53.5) return;

  const side = DAMING_SIDE_STEPS;
  if (Math.abs(a - side.x) <= side.width / 2 - 0.45 && z >= side.rear && z <= side.front) {
    return 0.075 + (side.top - 0.075) * (side.front - z) / (side.front - side.rear);
  }

  // 按折道中心线连续升降、两侧都可步行；阶边与台基高差由步进检查挡住。
  const [entryX, entryZ] = HANYUAN_APPROACH[0];
  if (z >= entryZ && Math.abs(a - entryX) <= halfWidth) return Math.abs(z - entryZ) < 0.2 ? 0.15 : 0.075;

  let height: number | undefined;
  let closest = Infinity;
  for (let i = 1; i < HANYUAN_APPROACH.length; i++) {
    const [ax, az, ay] = HANYUAN_APPROACH[i - 1];
    const [bx, bz, by] = HANYUAN_APPROACH[i];
    if (a < Math.min(ax, bx) - halfWidth || a > Math.max(ax, bx) + halfWidth
      || z < Math.min(az, bz) - halfWidth || z > Math.max(az, bz) + halfWidth) continue;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((a - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const distance = (a - ax - t * dx) ** 2 + (z - az - t * dz) ** 2;
    if (distance >= closest) continue;
    closest = distance;
    height = 10 + ay + t * (by - ay);
  }
  if (height !== undefined) return height;
  if (HANYUAN_TERRACE_RAILS.some((rail) => a <= rail.x + .2 && Math.abs(z - rail.z) < .42)) return;
  if (z > 52) {
    if ([374, 666].some((cx) => [-765, -781, -797].some((cz) =>
      box(cx - HANYUAN_ORIGIN.x, cz - HANYUAN_ORIGIN.z, 1.5, 1.5)))) return;
    return a <= 27 && z < gateZ ? 0.14 : 0.075;
  }
  if (z <= -166 && insidePond(x, z)) return;
  // 临桥护栏外缘；中央岸路保持开敞。
  if (Math.abs(x - 19) < 1.6 && Math.abs(z + 232) > 4.9 && Math.abs(z + 232) < 18) return;
  if (box(0, 0, 92, 49) || (a > 97.5 && a < 146.5 && z > 11.5 && z < 52.5)
    || (a > 117 && a < 127 && z > -18.5 && z < 32.5)
    || (a > 49 && a < 127 && z > -17 && z < -7)
    || box(Math.sign(x) * 93, -12, 17, 14.4)) return;
  for (const { z: courtZ, width: w, depth: d, baseWidth, baseDepth, main } of DAMING_COURTS) {
    const cz = courtZ - HANYUAN_ORIGIN.z;
    const offset = z - cz;
    const { zOffset, width, axialGate } = DAMING_COURT_EXIT;
    const sideGap = x > 0 && Math.abs(offset - zOffset) < width / 2 - 0.9;
    if ((Math.abs(offset) < d / 2 + 0.7 && Math.abs(a - w / 2) < 0.95 && !sideGap)
      || (a < w / 2 + 0.7 && (Math.abs(offset + d / 2) < 0.95
        || (a > axialGate / 2 - 0.7 && Math.abs(offset - d / 2) < 0.95)))
      || box(0, cz - 8, baseWidth, baseDepth)) return;
    if (Math.abs(offset) < d / 2 && a < w / 2) {
      if (main && (box(-51, cz + 4, 8.4, 35) || box(51, cz - 7, 8.4, 21))) return;
      return 10.38;
    }
  }
  if (box(-118, -152, 95, 30) || box(-118, -110, 95, 37) || box(-118, -64, 56, 28)
    || box(-56, -277, 23, 17)) return;
  if (DAMING_SIDE_HALLS.some(({ x: cx, z: cz, w, d }) =>
    box(cx - HANYUAN_ORIGIN.x, cz - HANYUAN_ORIGIN.z, w, d))) return;

  if (a <= 63 && Math.abs(z) <= 36) return 16.2;
  if (a <= 67 && Math.abs(z) <= 40) return 16;
  if (a <= 75 && Math.abs(z) <= 46) return 14;
  if (a <= 83 && Math.abs(z) <= 52) return 12;
  const lindeZ = z + 110;
  if (Math.abs(x + 118) < LINDE_ENTRY.width / 2 - 0.4 && lindeZ >= LINDE_ENTRY.rear && lindeZ <= LINDE_ENTRY.front) {
    return 10.25 + LINDE_ENTRY.rise * (LINDE_ENTRY.front - lindeZ) / (LINDE_ENTRY.front - LINDE_ENTRY.rear);
  }
  if (Math.abs(x + 118) <= 51.5 && Math.abs(lindeZ) <= 62) return 11.36;
  return 10.25;
}

export function courtWalkGuide({ x, z }: FootPoint): { point: FootPoint; hint: string } | undefined {
  const lane = DAMING_COURT_EXIT.laneX;
  const turn = DAMING_SHORE_TURN_Z - HANYUAN_ORIGIN.z;
  if (z <= turn + 0.65 && z > -205 && x >= 19 && x < 120) {
    return { point: { x: 17, z: turn }, hint: '太液池 · 沿南岸往西，走栈桥登岛' };
  }
  if (z <= turn + 0.65 && z > -205 && Math.abs(x - 17) < 12) {
    return { point: PENGLAI_STOPS[0], hint: '太液池 · 从西岸登岛' };
  }
  for (const { z: courtZ, width, depth, main } of DAMING_COURTS) {
    const cz = courtZ - HANYUAN_ORIGIN.z, gate = cz + DAMING_COURT_EXIT.zOffset;
    if (z < cz - depth / 2 - 4 || z > cz + depth / 2 + 5) continue;
    const name = main ? '宣政殿' : '紫宸殿';
    if (x >= width / 2 + 1 && x < 125) {
      return {
        hint: `${name} · 沿东侧石路往后苑`,
        point: { x: lane, z: Math.abs(x - lane) > 2.5 ? z : main ? cz - depth / 2 - 9 : turn },
      };
    }
    if (Math.abs(x) < width / 2 + 1 && z >= cz + 8.9 && z <= cz + depth / 2 - 1) {
      return {
        hint: `${name} · 从东侧门往后苑`,
        point: Math.abs(z - gate) > 2 ? { x, z: gate } : { x: lane, z: gate },
      };
    }
  }
}

export function walkArea(point: FootPoint) {
  if (penglaiHeight(point.x + HANYUAN_ORIGIN.x, point.z + HANYUAN_ORIGIN.z) !== undefined) {
    if (point.x >= PENGLAI_WALK.temple - HANYUAN_ORIGIN.x) return '蓬莱亭';
    if (point.x >= PENGLAI_WALK.landing - HANYUAN_ORIGIN.x) return '蓬莱山 · 登岛石阶';
    return '登岛栈桥（游览示意）';
  }
  if (point.z >= 93) return '丹凤门';
  if (point.z > 72) return '含元殿前庭';
  if (point.z > -19 && Math.abs(point.x) < 105) return '含元殿';
  if (point.x < -64 && point.z < -44 && point.z > -175) return '麟德殿';
  if (point.z < -178) return '太液池与后苑';
  return point.z < -103 ? '紫宸殿外院' : '宣政殿外院';
}

export function stepOnWalkway(from: FootPoint, dx: number, dz: number): FootPoint {
  let { x, z } = from;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
  const sx = dx / steps, sz = dz / steps;
  function canStep(nx: number, nz: number) {
    const from = walkHeight({ x, z }), to = walkHeight({ x: nx, z: nz });
    return from !== undefined && to !== undefined && Math.abs(from - to) <= 0.53;
  }
  for (let i = 0; i < steps; i++) {
    if (canStep(x + sx, z + sz)) {
      x += sx; z += sz;
    } else {
      if (canStep(x + sx, z)) x += sx;
      if (canStep(x, z + sz)) z += sz;
    }
  }
  return { x, z };
}
