import { BoxGeometry, IcosahedronGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialKey } from '../../render/materials';
import type { LandmarkKit } from './landmark-kit';
import { gardenWalk } from './palace-gardens.ts';
import { boxGeometry, roofGeometry, type PrototypePart } from '../architecture/core.ts';

// 沿现有西岸园路接入蓬莱山。栈桥与岛阶为现代展示通行假设，不是唐代位置考证。
export const PENGLAI_WALK = {
  z: -1092, width: 5.6, shore: 538, landing: 616, temple: 625,
  end: 633.9, terrace: 16.55, terraceHalfWidth: 2.38,
} as const;
const bridgeProfile = [[538, 10.4], [556, 11.7], [591, 12.15], [609, 12.48], [616, 13.45]] as const;
const stairCount = 10;
const pillars = [-7, 7] as const;
const pillarRows = [-4, 4] as const;

export function fourPostPenglai(): PrototypePart[] {
  const cuts = new Map<MaterialKey, BufferGeometry[]>();
  function box(m: MaterialKey, x: number, y: number, z: number, w: number, h: number, d: number) {
    const group = cuts.get(m) ?? [];
    group.push(boxGeometry(x, y, z, w, h, d));
    cuts.set(m, group);
  }
  for (const x of pillars) for (const z of pillarRows) {
    box('stone', x, 0.18, z, 1.16, 0.36, 1.16);
    box('vermilion', x, 2.59, z, 0.57, 4.6, 0.57);
    box('wood', x, 4.66, z, 1.25, 0.44, 1.13);
    box('vermilion', x, 4.93, z, 1.8, 0.22, 1.5);
  }
  for (const z of pillarRows) {
    box('vermilion', 0, 5.02, z, 15.1, 0.45, 0.48);
    box('wood', 0, 1.24, z, 13.6, 0.18, 0.2);
    for (let x = -6; x <= 6; x += 1.2) box('wood', x, 0.66, z, 0.13, 1.12, 0.14);
  }
  for (const x of pillars) box('vermilion', x, 5.02, 0, 0.47, 0.45, 8.35);
  box('wood', 7, 1.24, 0, 0.2, 0.18, 7.6);
  for (let z = -3; z <= 3; z++) box('wood', 7, 0.66, z, 0.14, 1.12, 0.14);
  const parts: PrototypePart[] = [
    { geometry: roofGeometry('hip').scale(1.03, 0.78, 0.96).translate(0, 5.16, 0), material: 'roof' },
  ];
  for (const [material, shapes] of cuts) {
    parts.push({ geometry: mergeGeometries(shapes)!, material });
    for (const shape of shapes) shape.dispose();
  }
  return parts;
}

export function penglaiHeight(x: number, z: number): number | undefined {
  const p = PENGLAI_WALK, offset = Math.abs(z - p.z);
  if (x >= p.temple && x <= p.end && offset <= p.terraceHalfWidth) return p.terrace;
  if (x < p.shore || x > p.temple || offset > p.width / 2 - 0.4) return;
  if (x >= p.landing) return 13.45 + (p.terrace - 13.45) * (x - p.landing) / (p.temple - p.landing);
  for (let i = 1; i < bridgeProfile.length; i++) {
    const [ax, ay] = bridgeProfile[i - 1], [bx, by] = bridgeProfile[i];
    if (x <= bx) return ay + (by - ay) * (x - ax) / (bx - ax);
  }
}

export function createTaiyeWalk(kit: LandmarkKit) {
  const p = PENGLAI_WALK;
  const batches = new Map<string, { material: MaterialKey; color: string; detail: boolean; shapes: BoxGeometry[] }>();
  function part(m: MaterialKey, color: string, x: number, y: number, z: number,
    w: number, h: number, d: number, detail = false, pitch = 0) {
    const key = `${m}:${color}:${detail}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { material: m, color, detail, shapes: [] };
      batches.set(key, batch);
    }
    batch.shapes.push(new BoxGeometry(w, h, d).rotateZ(pitch).translate(x - p.shore, y, z - p.z));
  }
  const deck = (x: number) => penglaiHeight(x, p.z)!;
  for (let i = 1; i < bridgeProfile.length; i++) {
    const [ax, ay] = bridgeProfile[i - 1], [bx, by] = bridgeProfile[i];
    const y = (ay + by) / 2, x = (ax + bx) / 2;
    const angle = Math.atan2(by - ay, bx - ax);
    const length = Math.hypot(bx - ax, by - ay);
    part('wood', '#cbae90', x, y - 0.16, p.z, length + 0.08, 0.29, p.width, false, angle);
    for (const side of [-1, 1]) {
      const z = p.z + side * 2.67;
      part('wood', '#b7a08b', x, y - 0.31, z, length + 0.12, 0.42, 0.36, false, angle);
      part('vermilion', '#c9a086', x, y + 0.96, z, length + 0.12, 0.14, 0.17, false, angle);
      part('wood', '#c9a086', x, y + 0.38, z, length + 0.12, 0.11, 0.12, true, angle);
    }
  }
  for (let x = p.shore + 0.45; x < p.landing; x += 0.68) {
    // 近处才显示板缝，远景只保留桥身和扶栏轮廓。
    part('dark', '#b2a796', x, deck(x) + 0.011, p.z, 0.026, 0.014, 5.05, true);
  }
  for (let x = p.shore + 0.5; x < p.landing; x += 2.9) {
    for (const side of [-1, 1]) {
      const z = p.z + side * 2.67;
      part('vermilion', '#c9a086', x, deck(x) + 0.51, z, 0.18, 1.17, 0.18);
      part('wood', '#dfc3a6', x, deck(x) + 1.125, z, 0.24, 0.12, 0.24, true);
    }
  }
  for (const x of [549, 564, 580, 596, 611]) {
    part('wood', '#b6a089', x, deck(x) - 0.42, p.z, 0.52, 0.35, 6.15);
    for (const side of [-1, 1]) part('wood', '#b6a089', x, (deck(x) + 9.3) / 2 - 0.16,
      p.z + side * 2.2, 0.52, deck(x) - 9.3, 0.52);
  }
  const tread = (p.temple - p.landing) / stairCount;
  for (let i = 0; i < stairCount; i++) {
    const x = p.landing + (i + 0.5) * tread;
    const y = deck(p.landing + (i + 1) * tread);
    part('stone', i % 3 === 0 ? '#c7bdab' : '#d5cebd', x, y - 0.43, p.z, tread + 0.035, 0.86, p.width);
    for (const side of [-1, 1]) {
      part('stone', '#b8ae9c', x, y - 0.3, p.z + side * 2.69, tread + 0.035, 1.03, 0.27);
      if (i % 3 === 0) part('stone', '#dcd0ba', x, y + 0.46, p.z + side * 2.69, 0.24, 0.92, 0.24);
    }
  }
  for (const side of [-1, 1]) {
    part('wood', '#cfb89f', (p.landing + p.temple) / 2, 15.88,
      p.z + side * 2.69, Math.hypot(p.temple - p.landing, 3.1), 0.17, 0.17, false, Math.atan2(3.1, 9));
    // 台缘压边和桥头石墩，分出木桥、登山石阶与亭前露台。
    part('stone', '#e1cfb6', 629.6, p.terrace - 0.1, p.z + side * 3.8, 10.1, 0.26, 0.3, true);
    part('stone', '#cfc2a9', p.shore + 0.25, 10.97, p.z + side * 3.1, 0.58, 1.35, 0.58);
  }
  for (const { material, color, detail, shapes } of batches.values()) {
    const geometry = mergeGeometries(shapes)!;
    geometry.userData.pengLai = true;
    for (const shape of shapes) shape.dispose();
    kit.batches.add(geometry, material, p.shore, 0, p.z, 1, 1, 1, 0, color, detail);
  }
}

export function createTaiyeShoreDetails(kit: LandmarkKit) {
  const { block, batches } = kit;
  gardenWalk(kit, [[517, -1088], [528, -1091], [539, -1092]], 4.2, 10.39);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = 523 + i * 2.32, z = -1091 + side * (2.68 + (5 - i) * 0.14);
      block('stone', x, 10.34, z, 2.25, 0.17, 0.38, -side * 0.04, '#bcb09a');
    }
    for (let i = 0; i < 5; i++) {
      const z = -1092 + side * (5.8 + i * 2.9), x = 540 - i * 0.23;
      block('stone', x, 10.65, z, 0.4, 0.81, 0.4, 0, '#cabfac');
      if (i) block('wood', x + 0.12, 10.93, z - side * 1.46, 0.12, 0.14, 2.9,
        -side * 0.08, '#ae9881');
    }
  }
  // 大块与扁石错落布置在岸外高地，不缩窄主路，也不铺满两岸。
  const rock = new IcosahedronGeometry(0.72, 0).rotateY(0.33);
  for (const [x, z, w, h, d] of [
    [530, -1102, 2.6, 0.64, 1.5], [533, -1104, 1.4, 0.37, 1.2],
    [533, -1080, 2.8, 0.72, 1.5], [529, -1078, 1.45, 0.46, 1.1],
    [508, -1104, 2.5, 0.73, 1.65], [548, -1115, 2.2, 0.6, 1.5],
    [615, -1098, 2.4, 0.8, 1.5], [619, -1086, 1.7, 0.61, 1.26],
  ]) batches.add(rock, 'stone', x, x > 610 ? 12.2 : 10.35 + h / 2, z, w, h, d, x, '#aca892', true);
}
