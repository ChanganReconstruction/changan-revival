import { functionalPrototype } from '../architecture/prototypes/functional';
import type { LandmarkKit } from '../landmarks/landmark-kit';
import type { Ward } from '../layout/layout';
import { PINGKANG_SITES, planPingkang, type PingkangCourt, type PingkangLook } from './pingkang-plan';

export function buildPingkang(kit: LandmarkKit, ward: Ward, y: number, look: PingkangLook,
  tree: LandmarkKit['tree']) {
  const ground = (x: number, z: number, w: number, d: number, base: number, tint: string) =>
    kit.block('yard', ward.x + x, y + base, ward.z + z, w, 0.05, d, 0, tint);
  const wall = (x: number, z: number, w: number, d: number, h: number, tint: string) => {
    kit.block('earth', ward.x + x, y + h / 2, ward.z + z, w, h, d, 0, tint);
  };
  const stone = (x: number, z: number, w: number, d: number) =>
    kit.block('stone', ward.x + x, y + 0.092, ward.z + z, w, 0.08, d, 0, '#c6bba8');
  const plant = (x: number, z: number, size: number) => tree(ward.x + x, ward.z + z, size, y);
  const hall = (roof: keyof LandmarkKit['prototypes'], x: number, z: number,
    w: number, d: number, h: number, tint: string, rotation = 0) => {
    // 原型带出檐；传入的 w/d 是檐口占地，而非柱网。
    kit.batches.hall(kit.prototypes[roof], ward.x + x, ward.z + z,
      w * 0.9, d * 0.83, h, rotation, y + 0.06, tint);
  };
  const passage = (x: number, z: number, w: number, d: number, h: number, rotation = 0) =>
    kit.batches.hall(functionalPrototype('passage'), ward.x + x, ward.z + z,
      w / 1.068, d / 0.996, h, rotation, y);
  const plan = planPingkang(look);
  for (const { x, z, width, depth } of plan.roads) {
    ground(x, z, width, depth, 0.102, width === 6 || depth === 6 ? '#d1c3aa' : '#bbac96');
  }
  // 四门与十字街仅为试绘方案；四个门洞都保持净空。
  for (const side of [-1, 1]) {
    for (const along of [-1, 1]) {
      const cx = (ward.width / 2 + 3) / 2;
      const cz = (ward.depth / 2 + 3) / 2;
      wall(along * cx, side * ward.depth / 2, ward.width / 2 - 3, 1, 3.15, '#d0bc9e');
      wall(side * ward.width / 2, along * cz, 1, ward.depth / 2 - 3, 3.15, '#d0bc9e');
      kit.block('roof', ward.x + along * cx, y + 3.16, ward.z + side * ward.depth / 2,
        ward.width / 2 - 3, 0.19, 1.3, 0, '#9c9a91');
      kit.block('roof', ward.x + side * ward.width / 2, y + 3.16, ward.z + along * cz,
        1.3, 0.19, ward.depth / 2 - 3, 0, '#9c9a91');
    }
    for (const turn of [false, true]) {
      passage(turn ? side * ward.width / 2 : 0, turn ? 0 : side * ward.depth / 2,
        8.54, 4.48, side > 0 && !turn ? 0.88 : 0.72, turn ? Math.PI / 2 : 0);
    }
  }
  const tones = ['#aea99e', '#c0b5a3', '#aaa397', '#bab9af'];
  const buildCourt = ({ x, z, width: w, depth: d, variant, sample, form }: PingkangCourt) => {
    ground(x, z, w, d, 0.067, variant % 2 ? '#cbbba3' : '#d7c8ad');
    const north = z - d / 2;
    const south = z + d / 2;
    const wing = variant % 2 ? 1 : -1;
    const enclosed = form === 'enclosed';
    const garden = form === 'garden';
    const offset = (garden ? w * 0.19 : form === 'small' ? w * 0.075 : 0) * wing;
    const hallDepth = enclosed ? 3.45 : 2.6 + variant * 0.18;
    hall('gable', x + offset, north + 0.19 + hallDepth / 2,
      w * (garden ? 0.58 : enclosed ? 0.94 : form === 'small' ? 0.76 : 0.9),
      hallDepth, enclosed ? 0.44 : 0.30 + variant * 0.024, tones[variant]);
    const wingStart = north + hallDepth + 0.36;
    const wingEnd = south - (form === 'small' ? 1.45 : 0.54);
    const wings = enclosed ? [-1, 1] : [wing];
    for (const side of wingEnd - wingStart > 1 ? wings : []) {
      hall('gable', x + side * (w / 2 - 1.06), (wingStart + wingEnd) / 2,
        wingEnd - wingStart, enclosed ? 2 : 1.72, 0.235 + variant * 0.015,
        tones[variant], side * Math.PI / 2);
    }
    if (garden) {
      plant(x - wing * w * 0.28, north + 1.55, sample ? 0.52 : 0.46);
      plant(x - wing * w * 0.32, z + 0.65, 0.32);
    } else if (enclosed && w > 10) {
      plant(x + 1.9, z + 0.5, 0.31);
    }
    if (sample || enclosed) {
      const gate = x - (enclosed ? 0 : wing * 0.58);
      const opening = enclosed ? 1.9 : 1.6;
      const west = gate - opening / 2 - (x - w / 2);
      const east = x + w / 2 - (gate + opening / 2);
      wall(x - w / 2 + west / 2, south - 0.12, west, 0.24, 1.18, '#d3c2a8');
      wall(x + w / 2 - east / 2, south - 0.12, east, 0.24, 1.18, '#d3c2a8');
      if (!enclosed) wall(x - wing * (w / 2 - 0.15), z + 0.45, 0.23, d - 1.15, 1.05, '#d3c2a8');
      stone(gate, south - 0.95, 1.3, 1.9);
      if (enclosed) passage(gate, south - 0.53, 2.4, 1.05, 0.34);
    }
  };
  plan.courts.forEach(buildCourt);

  const { temple, manor, abbey } = PINGKANG_SITES;
  for (const site of [temple, manor, abbey]) {
    const { x, z, width: w, depth: d } = site;
    ground(x, z, w, d, 0.067, '#cfbea3');
    stone(x, z - 4.5, 1.65, d - 9);
    for (const side of [-1, 1]) {
      wall(x + side * (w / 2 - 0.18), z, 0.35, d, 1.6, '#cfbca0');
      wall(x + side * (w / 4 + 0.55), z - d / 2, w / 2 - 1.1, 0.35, 1.6, '#cfbca0');
    }
    wall(x, z + d / 2, w, 0.35, 1.6, '#cfbca0');
  }
  hall('hipgable', temple.x, temple.z + 6, 11, 6, 0.77, '#a5a09a', Math.PI);
  hall('pavilion', temple.x - 5.1, temple.z - 4, 4, 4, 0.83, '#a3a09a'); // 西侧钟楼
  hall('gable', temple.x + 5, temple.z - 2, 4.8, 2.8, 0.35, '#aca79c', Math.PI / 2);
  passage(temple.x, temple.z - 9.8, 4.1, 2.4, 0.53);
  for (const side of [-1, 1]) {
    passage(temple.x + side * 6.5, temple.z + 1.35, 4.5, 1.55, 0.34, Math.PI / 2);
  }
  plant(temple.x - 3.85, temple.z + 0.55, 0.44);
  plant(temple.x + 3.65, temple.z - 0.45, 0.39);
  hall('hip', manor.x, manor.z + 0.9, 11.5, 5.3, 0.62, '#afa798', Math.PI);
  hall('gable', manor.x, manor.z + 8, 9, 4, 0.43, '#b0a798', Math.PI); // 只表达后堂关系
  for (const side of [-1, 1]) {
    hall('gable', manor.x + side * 5.4, manor.z - 4.2, 4.7, 2.5, 0.39, '#b4aa9b', side * Math.PI / 2);
    hall('gable', manor.x + side * 6.85, manor.z + 5.35, 5.3, 1.95, 0.32, '#b4aa9b', side * Math.PI / 2);
  }
  passage(manor.x, manor.z - 9.9, 3.5, 2.2, 0.45);
  hall('hipgable', abbey.x, abbey.z + 5, 9.5, 5.5, 0.59, '#a9a093', Math.PI);
  hall('gable', abbey.x + 5.4, abbey.z - 1, 6, 3, 0.39, '#b8ae9c', Math.PI / 2);
  hall('gable', abbey.x - 5.5, abbey.z + 0.7, 4, 2.2, 0.32, '#b8ae9c', -Math.PI / 2);
  passage(abbey.x, abbey.z - 9.7, 3.3, 2.25, 0.43);
  plant(abbey.x - 4.8, abbey.z - 3, 0.63);
  plant(abbey.x - 6, abbey.z - 5.45, 0.42);
  for (const [x, z, size] of [[-55, -27, 0.55], [-54, -25, 0.46], [55.5, -15, 0.56],
    [56.5, -18, 0.43], [-35, 40.8, 0.52], [-32.7, 41.3, 0.42], [55, 10.7, 0.43]]) {
    plant(x, z, size);
  }
}
