import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxGeometry, type PrototypePart } from '../architecture/core.ts';
import { damingPaving } from './daming-surfaces.ts';
import type { LandmarkKit } from './landmark-kit';
import { placePalaceBay } from '../architecture/components/palace-modules.ts';
import { palaceHipRoof } from '../architecture/prototypes/royal.ts';
import { functionalPrototype } from '../architecture/prototypes/functional.ts';

// 低矮廊庑为展示补景；距东侧游线和中轴门道均有净距。
export const DAMING_SIDE_HALLS = [
  { x: 450, z: -907, w: 26, d: 9 },
  { x: 630, z: -897, w: 9, d: 27 },
  { x: 647, z: -926, w: 29, d: 9 },
  { x: 645, z: -1000, w: 26, d: 9 },
] as const;

export function createDamingSideHalls(kit: LandmarkKit) {
  const gallery = functionalPrototype('pavilion');
  for (const [i, { x, z, w, d }] of DAMING_SIDE_HALLS.entries()) {
    const transverse = w > d;
    damingPaving(kit, 'damingFlagstone', x, z, w + 3, d + 3, 10.389, '#b9b19c');
    kit.batches.hall(gallery, x, z, Math.max(w, d), Math.min(w, d), i === 2 ? .91 : .74,
      transverse ? 0 : Math.PI / 2, 10.32);
  }
}

type Box = [number, number, number, number, number, number];
const cache = new Map<boolean, PrototypePart[]>();

function courtHall(outer: boolean) {
  const previous = cache.get(outer);
  if (previous) return previous;
  const eave = outer ? 3.04 : 2.48;
  const wood: Box[] = [];
  const stone: Box[] = [[0, .1, 0, 17.5, .2, 9.65]];
  const count = outer ? 8 : 5;
  for (let i = 0; i <= count; i++) {
    const x = 15.8 * (i / count - .5);
    for (const side of [-1, 1]) {
      stone.push([x, .23, side * 3.75, .55, .18, .55]);
      wood.push([x, (eave + .35) / 2, side * 3.75, .21, eave - .35, .26],
        [x, eave - .18, side * 3.75, .55, .31, .73]);
    }
  }
  for (const side of [-1, 1]) {
    wood.push([0, eave - .25, side * 3.82, 16.4, .23, .29]);
    wood.push([side * 7.9, eave - .25, 0, .29, .23, 7.64]);
    for (const z of [-1.9, 0, 1.9]) wood.push([side * 7.9, eave / 2, z, .22, eave, .22]);
  }
  // 宣政宽挑檐、深柱廊；紫宸矮身、窄檐与板门，不是同一通用屋顶换比例。
  const roofWidth = outer ? 9.3 : 8.85;
  const roofDepth = outer ? 5.5 : 4.75;
  const rise = outer ? 2.13 : 1.42;
  const shape = palaceHipRoof(roofWidth, roofDepth, rise, eave);
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (outer ? 2.3 : 1.8), uv.getY(i) * 1.6);
  const pack = (pieces: Box[], material: PrototypePart['material'], tint: string): PrototypePart => {
    const boxes = pieces.map((box) => boxGeometry(...box));
    const geometry = mergeGeometries(boxes);
    for (const box of boxes) box.dispose();
    if (!geometry) throw new Error('朝殿几何合并失败');
    return { geometry, material, tint };
  };
  const parts = [
    { geometry: shape, material: 'roof', tint: outer ? '#a2aea6' : '#beb1a0' } as PrototypePart,
    pack([[0, eave + rise + .03, 0, roofWidth * 1.11, .12, .18]], 'damingRoof', '#9f9585'),
    pack(wood, 'vermilion', outer ? '#b79883' : '#9f8172'),
    pack(stone, 'stone', '#d5c5ad'),
    pack([[0, eave / 2, outer ? -1.85 : -1.62, 14.55, eave - .16, outer ? 2.1 : 3.02]],
      'damingPlaster', outer ? '#a49685' : '#bdad97'),
  ];
  cache.set(outer, parts);
  return parts;
}

export function createDamingCourtHall(kit: LandmarkKit, outer: boolean, x: number, z: number, w: number, d: number) {
  const y = 11.3, h = outer ? 2.15 : 1.82;
  kit.batches.hall(courtHall(outer), x, z, w, d, h, 0, y);
  const count = outer ? 7 : 5, pitch = w * .81 / count;
  for (let i = 0; i < count; i++) {
    const kind = i === (count - 1) / 2 ? 'doors' : outer && i > 0 && i < count - 1 ? 'lattice' : 'shutter';
    placePalaceBay(kit, kind, x + (i - (count - 1) / 2) * pitch, y + .21 * h,
      z + d * (outer ? .21 : .285), pitch * .985, (outer ? 2.43 : 1.93) * h, .54);
  }
  for (const side of [-1, 1]) {
    const spacing = outer ? d / 5.5 : d / 5;
    for (const i of [-1, 0, 1]) placePalaceBay(kit, outer && i === 0 ? 'lattice' : 'shutter',
      x + side * w * .415, y + .21 * h, z + i * spacing,
      spacing * .99, (outer ? 2.43 : 1.93) * h, .47, side * Math.PI / 2);
  }
  // 雨滴线及石脚周围略暗，与明亮的中央院面分开，不改变通行高度。
  const ground = outer ? '#afa895' : '#a99e89';
  damingPaving(kit, 'damingFlagstone', x, z, w * .962, d * .88, y + .012, ground);
}
