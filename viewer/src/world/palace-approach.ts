import type { LandmarkKit } from './landmark-kit';
import { damingPlinth, damingWall } from './daming-surfaces.ts';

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

export function createHanyuanApproach(kit: LandmarkKit): void {
  const { block, batches, prototypes } = kit;
  const { x: centerX, z: centerZ } = HANYUAN_ORIGIN;
  // 两阙向外展开，给内侧盘道留出空间，不再把坡道埋在阁台里。
  for (const side of [-1, 1]) {
    const x = centerX + side * 122;
    damingPlinth(kit, x, -828, 48, 40, 13, 6, '#c5bcaa');
    batches.hall(prototypes.tower, x, -828, 34, 27, 1.18, 0, 16);
    // 向北折回的廊庑连接角部朵楼，再接主殿侧面；廊身落在连续基座上。
    block('stone', x, 13, -853, 9, 6, 50);
    batches.hall(prototypes.gable, x, -853, 36, 7, 0.52, Math.PI / 2, 16);
    const galleryX = centerX + side * 89;
    block('stone', galleryX, 13, -872, 66, 6, 9);
    batches.hall(prototypes.gable, galleryX, -872, 57, 6, 0.52, 0, 16);
    batches.hall(prototypes.tower, centerX + side * 100, -872,
      20, 15, 0.92, 0, 16);

    for (let i = 0; i < HANYUAN_APPROACH.length - 1; i++) {
      const [ax, az, ah] = HANYUAN_APPROACH[i];
      const [bx, bz, bh] = HANYUAN_APPROACH[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      const count = Math.ceil(length / 1.4);
      const alongX = az === bz;
      for (let step = 0; step < count; step++) {
        const t = (step + 0.5) / count;
        const h = ah + (bh - ah) * ((step + 1) / count);
        const px = centerX + side * (ax + (bx - ax) * t);
        const pz = centerZ + az + (bz - az) * t;
        // 前半从低庭起步，台阶落地，进入台地后才改由台地承托。
        const base = pz <= -811 ? 10 : 0;
        const top = 10 + h;
        block('stone', px, (top + base) / 2, pz,
          alongX ? length / count + 0.02 : HANYUAN_STAIR_WIDTH,
          top - base, alongX ? HANYUAN_STAIR_WIDTH : length / count + 0.02);
      }
      // 折点外侧少量栏柱表明边界，不沿每级台阶堆高精石雕。
      block('stone', centerX + side * ax, 10 + ah + 0.55, centerZ + az + 2.7,
        0.45, 1.1, 0.45);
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
