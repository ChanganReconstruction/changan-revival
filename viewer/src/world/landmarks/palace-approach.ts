import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LandmarkKit } from './landmark-kit';
import { boxGeometry } from '../architecture/core.ts';
import { damingContact, damingPaving, damingPlinth, damingWall } from './daming-surfaces.ts';
import { placePalaceBay } from '../architecture/components/palace-modules.ts';
import { placePalaceGallery, placePalaceGalleryElbow } from './palace-gallery.ts';
import { hanyuanWing, HANYUAN_JOINERY_BAY, HANYUAN_LAYOUT } from '../architecture/prototypes/royal.ts';

export const HANYUAN_ORIGIN = { x: 520, z: -860 };
export const HANYUAN_STAIR_WIDTH = 5;
// 模型新增的通行便阶，不作为唐代宫城道路复原。
export const DAMING_SIDE_STEPS = { x: 166, front: 72, rear: 52, width: 9, top: 10.25 };
// 展示布局：朝院给含元殿台基留出可通行的横巷。
export const DAMING_COURTS = [
  { z: -939, width: 132, depth: 47, hallWidth: 72, hallDepth: 27, baseWidth: 77, baseDepth: 33, main: true },
  { z: -1004, width: 116, depth: 52, hallWidth: 54, hallDepth: 20, baseWidth: 61, baseDepth: 24, main: false },
] as const;
export const DAMING_COURT_EXIT = { zOffset: 14, width: 10, laneX: 79, axialGate: 12 };
export const DAMING_SHORE_TURN_Z = -1032;

export function createDamingCourtWalls(kit: LandmarkKit, z: number, w: number, d: number) {
  const x = HANYUAN_ORIGIN.x, exit = DAMING_COURT_EXIT;
  const segment = (cx: number, cz: number, width: number, depth: number) => {
    damingWall(kit, cx, cz, width, depth, 10.3, 4, 'court');
  };
  segment(x - w / 2, z, 1, d);
  const edges = [-d / 2, exit.zOffset - exit.width / 2, exit.zOffset + exit.width / 2, d / 2];
  for (const i of [0, 2]) segment(x + w / 2, z + (edges[i] + edges[i + 1]) / 2, 1, edges[i + 1] - edges[i]);
  segment(x, z - d / 2, w, 1);
  for (const sign of [-1, 1]) {
    const length = (w - exit.axialGate) / 2;
    segment(x + sign * (exit.axialGate + length) / 2, z + d / 2, length, 1);
  }
}

// 按两侧盘上关系压缩成折道；具体折数、尺度不是遗址实测复原。
export const HANYUAN_APPROACH = [
  [104, 77, -9.85],
  [104, 62, 0.4], [88, 62, 1.2], [88, 50, 2.2], [80, 50, 3.2],
  [80, 36, 4.2], [72, 36, 5.2], [72, 16, 6.25], [58, 16, 6.25],
] as const;

// 正面石栏避开两侧折道，后侧不照此假定完整围栏。坐标与步行边界共享。
export const HANYUAN_TERRACE_RAILS = [
  { x: 76, z: 51.3, y: 12 }, { x: 72, z: 45.3, y: 14 }, { x: 64, z: 39.3, y: 16 },
] as const;
const unit = boxGeometry(0, 0, 0, 1, 1, 1);
type RailPoint = readonly [x: number, z: number, y: number];

function stairMasonry(x: number, y: number, z: number, w: number, h: number, d: number) {
  const step = boxGeometry(x, y, z, w, h, d);
  const uv = step.getAttribute('uv'), p = step.getAttribute('position'), n = step.getAttribute('normal');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i)) / 3.2,
      (Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)) / 3.2);
  }
  return step;
}

function stoneRail(kit: LandmarkKit, [ax, az, ay]: RailPoint, [bx, bz, by]: RailPoint) {
  const dx = bx - ax, dz = bz - az, dy = by - ay;
  const run = Math.hypot(dx, dz);
  const yaw = -Math.atan2(dz, dx);
  const count = Math.ceil(run / 2.4);
  const centerX = HANYUAN_ORIGIN.x + (ax + bx) / 2, centerZ = HANYUAN_ORIGIN.z + (az + bz) / 2;
  const height = (ay + by) / 2;
  // 石望柱、压顶和下枋保留轮廓；短棂和柱脚只在走近时显示。
  for (let i = 0; i <= count; i++) {
    const t = i / count, y = ay + dy * t;
    const x = HANYUAN_ORIGIN.x + ax + dx * t, z = HANYUAN_ORIGIN.z + az + dz * t;
    kit.batches.add(unit, 'stone', x, y + .45, z, .19, .9, .19, yaw, '#e9dfcb');
    kit.batches.add(unit, 'stone', x, y + .92, z, .27, .11, .27, yaw, '#e9dfcb');
    kit.batches.add(unit, 'stone', x, y + .06, z, .28, .12, .28, yaw, '#e9dfcb', true);
    if (i === count) continue;
    for (const fraction of [.28, .5, .72]) {
      const u = (i + fraction) / count;
      kit.batches.add(unit, 'stone', HANYUAN_ORIGIN.x + ax + dx * u, ay + dy * u + .46,
        HANYUAN_ORIGIN.z + az + dz * u, .095, .49, .105, yaw, '#ded2b8', true);
    }
  }
  for (const [rise, thickness] of [[.21, .11], [.76, .12]]) {
    const rail = dy === 0 ? unit : boxGeometry(0, 0, 0, Math.hypot(run, dy), thickness, .19)
      .rotateZ(Math.atan2(dy, run));
    kit.batches.add(rail, 'stone', centerX, height + rise, centerZ,
      dy === 0 ? run : 1, dy === 0 ? thickness : 1, dy === 0 ? .19 : 1, yaw, '#e6dac1');
  }
}

export function createHanyuanTerraces(kit: LandmarkKit) {
  const { x, z } = HANYUAN_ORIGIN;
  for (let tier = 0; tier < 3; tier++) {
    const y = 11 + tier * 2, w = 166 - tier * 16, d = 104 - tier * 12;
    damingPlinth(kit, x, z, w, d, y, 2, tier === 1 ? '#af8e77' : '#b9a38c');
    damingContact(kit, x, z, w, d, tier === 0 ? 10.367 : y - .988, tier === 0 ? 2.6 : 1.5);
    kit.block('stone', x, y + .89, z, w, .19, d, 0, '#e0d8c6');
    // 收边与砖台身分开；上口不超出台面轮廓，也不在折道上形成新门槛。
    for (const side of [-1, 1]) {
      kit.block('stone', x, y - .82, z + side * (d / 2 - .065), w, .28, .13, 0, '#c5b496');
      kit.block('stone', x + side * (w / 2 - .065), y - .82, z, .13, .28, d, 0, '#c5b496');
    }
    const rail = HANYUAN_TERRACE_RAILS[tier];
    stoneRail(kit, [-rail.x, rail.z, rail.y], [rail.x, rail.z, rail.y]);
  }
}

export function createHanyuanBays(kit: LandmarkKit) {
  const { x, z } = HANYUAN_ORIGIN;
  for (let i = 0; i < HANYUAN_LAYOUT.coreBays; i++) {
    const kind = i === HANYUAN_JOINERY_BAY ? 'joinery'
      : i === 5 ? 'doors' : i === 0 || i === 10 ? 'shutter' : 'lattice';
    placePalaceBay(kit, kind, x + (i - 5) * 7, 18.25, z + 13.1, 6.63, 8.4, .99, 0, 'hanyuanPaint');
  }
  for (const side of [-1, 1]) for (let i = -1; i <= 1; i++) {
    placePalaceBay(kit, i === 0 ? 'lattice' : 'shutter',
      x + side * 38.75, 18.25, z + i * 8.58, 8.34, 8.4, .9, side * Math.PI / 2, 'hanyuanPaint');
  }
}

function wing(kit: LandmarkKit, form: 'pavilion' | 'corner', x: number, z: number,
  w: number, d: number, h: number, angle = 0) {
  kit.batches.hall(hanyuanWing(form), x, z, w, d, h, angle, 16);
  const sx = w / 18, sz = d / 11;
  const bay = (kind: Parameters<typeof placePalaceBay>[1], lx: number, lz: number, y: number,
    width: number, height: number, depth: number, turn: number) => {
    const px = x + lx * sx * Math.cos(angle) + lz * sz * Math.sin(angle);
    const pz = z - lx * sx * Math.sin(angle) + lz * sz * Math.cos(angle);
    placePalaceBay(kit, kind, px, 16 + y * h, pz, width, height * h, depth, angle + turn);
  };
  const n = form === 'pavilion' ? 5 : 3, pitch = 12.7 / n;
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      bay(i === 0 || i === n - 1 ? 'shutter' : 'lattice',
        -6.35 + (i + .5) * pitch, side * 2.76, 4.83, .95 * pitch * sx, 1.39, .57,
        side === 1 ? 0 : Math.PI);
    }
    for (const i of [-1, 0, 1]) {
      bay(i ? 'shutter' : 'lattice', side * 6.34, i * 1.82, 4.83,
        1.76 * sz, 1.39, .53, side * Math.PI / 2);
    }
  }
  // 翼阁下层仍开敞：正面中间与北侧接廊口不设栏，外两间有低栏和实际空格。
  for (let i = 0; i < n; i++) {
    if (i === (n - 1) / 2) continue;
    const lowerPitch = 15.3 / n;
    bay('balustrade', -7.65 + (i + .5) * lowerPitch, 3.86, .58,
      (lowerPitch - .4) * sx, .63, .63, 0);
  }
}

export function createHanyuanForecourtDetail(kit: LandmarkKit) {
  const { x, z } = HANYUAN_ORIGIN;
  for (const side of [-1, 1]) {
    // 以同一砖石构件组织仪道与两侧入折道的支路，门洞及上坡入口不动。
    damingPaving(kit, 'damingBrick', x + side * 64, z + 83.7, 80, 5.7, .102, '#c1a889');
    damingPaving(kit, 'damingFlagstone', x + side * 64, z + 86.21, 80, .62, .114, '#ded0b6');
    damingPaving(kit, 'damingFlagstone', x + side * 64, z + 81.17, 80, .62, .114, '#ded0b6');
    damingPaving(kit, 'damingFlagstone', x + side * 104, z + 81, 5.7, 7.9, .113, '#d3c6ae');
    // 两侧植地保留开敞视野；略高的石边只落在原有树带，不挡仪道。
    for (const pz of [63.5, 102.5]) {
      damingPaving(kit, 'damingBrick', x + side * 146, z + pz, 21, 2.65, .124, '#bda685');
      damingPaving(kit, 'damingFlagstone', x + side * 146, z + pz, 21, .64, .132, '#d0c0a0');
    }
    for (const offset of [18, 32, 46, 60]) {
      // 浅凹排水口的暗芯、侧框和挑石分件，限于台地下挡面，避开折道。
      const drainX = x + side * offset;
      const emit = (material: 'stone' | 'dark', dx: number, y: number, dz: number,
        w: number, h: number, d: number, tint: string) =>
        kit.batches.add(unit, material, drainX + dx, y, z + dz, w, h, d, 0, tint, true);
      emit('dark', 0, .77, 52.072, .43, .29, .045, '#bdb3a1');
      emit('stone', 0, .96, 52.21, .74, .13, .32, '#c1b09b');
      emit('stone', 0, .58, 52.25, .72, .11, .45, '#b7aa97');
      for (const dx of [-.29, .29]) emit('stone', dx, .76, 52.175, .14, .34, .27, '#c1b098');
    }
  }
}

export function createHanyuanApproach(kit: LandmarkKit): void {
  const { block, batches } = kit;
  const { x: centerX, z: centerZ } = HANYUAN_ORIGIN;
  // 两阙向外展开，给内侧盘道留出空间，不再把坡道埋在阁台里。
  for (const side of [-1, 1]) {
    const x = centerX + side * 122;
    damingPlinth(kit, x, -828, 48, 40, 13, 6, '#c5bcaa');
    block('stone', x, 15.91, -828, 47.95, .18, 39.95, 0, '#ddd1b8');
    damingPaving(kit, 'damingFlagstone', x, -828, 46.8, 38.8, 16.013, '#d0c3ab');
    wing(kit, 'pavilion', x, -828, 37, 30, 1.65);
    stoneRail(kit, [side * 100, 51.25, 16], [side * 144, 51.25, 16]);
    // 向北折回的廊庑连接角部朵楼，再接主殿侧面；廊身落在连续基座上。
    damingPlinth(kit, x, -853, 9, 50, 13, 6, '#bfac96');
    const bendZ = -872, galleryDepth = 8.4;
    const longEnd = bendZ + galleryDepth / 2, longStart = -835.5;
    placePalaceGallery(kit, x, (longEnd + longStart) / 2, longStart - longEnd,
      galleryDepth, 16, Math.PI / 2, 1);
    placePalaceGalleryElbow(kit, x, bendZ, galleryDepth, 16, side);
    const galleryX = centerX + side * 89;
    damingPlinth(kit, galleryX, -872, 66, 9, 13, 6, '#bfac96');
    placePalaceGallery(kit, galleryX - side * 21, bendZ, 38, 8.2, 16);
    const shortStart = 99.5, shortEnd = 122 - galleryDepth / 2;
    placePalaceGallery(kit, centerX + side * (shortStart + shortEnd) / 2, bendZ,
      shortEnd - shortStart, galleryDepth, 16, 0, side);
    const cornerX = centerX + side * 93;
    damingPlinth(kit, cornerX, -872, 17, 14.4, 13, 6, '#bfac96');
    wing(kit, 'corner', cornerX, -872, 18, 16, 1.31);

    for (let i = 0; i < HANYUAN_APPROACH.length - 1; i++) {
      const [ax, az, ah] = HANYUAN_APPROACH[i];
      const [bx, bz, bh] = HANYUAN_APPROACH[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      const count = Math.ceil(length / 1.4);
      const alongX = az === bz;
      const masonry: BufferGeometry[] = [];
      const runZ = centerZ + (az + bz) / 2;
      const runX = centerX + side * (ax + bx) / 2;
      for (let step = 0; step < count; step++) {
        const t = (step + 0.5) / count;
        const h = ah + (bh - ah) * ((step + 1) / count);
        const px = centerX + side * (ax + (bx - ax) * t);
        const pz = centerZ + az + (bz - az) * t;
        // 前半从低庭起步，台阶落地，进入台地后才改由台地承托。
        const base = pz <= -811 ? 10 : 0;
        const top = 10 + h;
        masonry.push(stairMasonry(px - runX, (top + base) / 2, pz - runZ,
          alongX ? length / count + 0.02 : HANYUAN_STAIR_WIDTH,
          top - base, alongX ? HANYUAN_STAIR_WIDTH : length / count + 0.02));
        batches.add(unit, 'stone', px, top - .045, pz,
          alongX ? length / count + .018 : HANYUAN_STAIR_WIDTH + .04,
          .095, alongX ? HANYUAN_STAIR_WIDTH + .04 : length / count + .018, 0, '#dfd0b3');
      }
      const steps = mergeGeometries(masonry);
      for (const geometry of masonry) geometry.dispose();
      if (!steps) throw new Error('龙尾道踏步合并失败');
      batches.add(steps, 'damingBrick', runX, 0, runZ, 1, 1, 1, 0, '#c0ad93');
      // 栏杆在直段外缘，折点留通宽；末段进殿台，不横挡出口。
      if (i < HANYUAN_APPROACH.length - 2) {
        const point = (t: number): RailPoint => [
          side * (ax + (bx - ax) * t + (alongX ? 0 : 2.55)),
          az + (bz - az) * t + (alongX ? 2.55 : 0),
          10 + ah + (bh - ah) * t + .04,
        ];
        stoneRail(kit, point(2.3 / length), point(1 - 2.3 / length));
      }
    }
  }
}

export function createDamingSideSteps(kit: LandmarkKit): void {
  const { x, front, rear, width, top } = DAMING_SIDE_STEPS;
  const count = 20, depth = (front - rear) / count;
  for (const side of [-1, 1]) for (let i = 0; i < count; i++) {
    const height = top * (i + 1) / count;
    kit.block('stone', HANYUAN_ORIGIN.x + side * x, height / 2,
      HANYUAN_ORIGIN.z + front - (i + 0.5) * depth, width, height, depth);
  }
}
