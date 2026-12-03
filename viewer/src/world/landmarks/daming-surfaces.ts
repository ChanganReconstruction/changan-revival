import { BufferGeometry, Float32BufferAttribute, PlaneGeometry } from 'three';
import { boxGeometry, type PrototypePart } from '../architecture/core.ts';
import type { LandmarkKit } from './landmark-kit';
import type { MaterialKey } from '../../render/materials';

const replacements: Partial<Record<MaterialKey, MaterialKey>> = {
  roof: 'damingRoof', vermilion: 'damingTimber', facade: 'damingFacade', palaceFacade: 'damingFacade',
};
const cached = new WeakMap<PrototypePart[], PrototypePart[]>();

export function damingFinish(parts: PrototypePart[], screens = false): PrototypePart[] {
  const previous = !screens && cached.get(parts);
  if (previous) return previous;
  const finish = parts.map((part) => {
    const material = screens && part.material === 'dark' ? 'damingScreen'
      : replacements[part.material] ?? part.material;
    let geometry = part.geometry;
    if (part.material === 'facade') {
      geometry = geometry.clone();
      const uv = geometry.getAttribute('uv');
      // 正背面七间、山面三间；图集不被整面大殿横向拉伸。
      const normal = geometry.getAttribute('normal');
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (Math.abs(normal.getX(i)) > 0.5 ? 3 : 7));
    }
    return { ...part, material, geometry };
  });
  if (!screens) cached.set(parts, finish);
  return finish;
}

export function damingPaving(kit: LandmarkKit,
  material: 'damingFlagstone' | 'damingBrick' | 'damingGround' | 'hanyuanSlabs',
  x: number, z: number, w: number, d: number, y: number, tint = '#ffffff') {
  const geometry = new PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const uv = geometry.getAttribute('uv'), position = geometry.getAttribute('position');
  // 世界单位铺贴，连续院路共用接缝；院面放大时砖块不随之拉长。
  const repeat = material === 'damingGround' ? 23 : material === 'hanyuanSlabs' ? 6.4 : 3.2;
  const depthRepeat = material === 'hanyuanSlabs' ? 7.2 : repeat;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + position.getX(i)) / repeat, (z + position.getZ(i)) / depthRepeat);
  }
  kit.batches.add(geometry, material, x, y, z, 1, 1, 1, 0, tint);
}

export function damingPlinth(kit: LandmarkKit, x: number, z: number, w: number,
  d: number, y: number, h: number, tint = '#e5e2d5') {
  damingMasonry(kit, 'damingBrick', x, z, w, d, y, h, tint);
}

export function damingContact(kit: LandmarkKit, x: number, z: number, w: number, d: number,
  y: number, spread: number, opacity = 0.31) {
  const position: number[] = [], color: number[] = [];
  const rings = [[-.06, opacity], [spread * .25, opacity * .55], [spread, 0]];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [distance, alpha] of rings) for (const [sx, sz] of corners) {
    position.push(sx * (w / 2 + distance), 0, sz * (d / 2 + distance));
    color.push(1, 1, 1, alpha);
  }
  const indices: number[] = [];
  for (let row = 0; row < rings.length - 1; row++) for (let i = 0; i < 4; i++) {
    const a = row * 4 + i, b = row * 4 + (i + 1) % 4;
    indices.push(a, b, b + 4, a, b + 4, a + 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  kit.batches.add(geometry, 'damingContact', x, y, z);
}

export function damingMasonry(kit: LandmarkKit, material: 'damingBrick' | 'damingPlaster',
  x: number, z: number, w: number, d: number, y: number, h: number, tint: string) {
  const geometry = boxGeometry(0, 0, 0, w, h, d);
  const uv = geometry.getAttribute('uv'), pos = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const repeat = material === 'damingPlaster' ? 19 : 3.2;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, Math.abs(normal.getX(i)) > 0.5 ? (z + pos.getZ(i)) / repeat : (x + pos.getX(i)) / repeat,
      Math.abs(normal.getY(i)) > 0.5 ? (z + pos.getZ(i)) / repeat
        : material === 'damingPlaster' ? (0.997 - 0.994 * (0.5 - pos.getY(i) / h)) : (y + pos.getY(i)) / repeat);
  }
  kit.batches.add(geometry, material, x, y, z, 1, 1, 1, 0, tint);
}

// 薄坡瓦帽有清楚的滴水边和脊线，不用一块平板压在墙上。
function coping(length: number, span: number, rise: number) {
  const l = length / 2, s = span / 2;
  const p: number[] = [], uv: number[] = [];
  const emit = (vertices: [number, number, number][]) => {
    for (const [x, y, z] of vertices) {
      p.push(x, y, z);
      uv.push(x / 15, Math.abs(z) / span + 0.5);
    }
  };
  for (const sign of [-1, 1]) {
    const a: [number, number, number] = [-l, 0, sign * s], b: [number, number, number] = [l, 0, sign * s];
    const c: [number, number, number] = [-l, rise, 0], d: [number, number, number] = [l, rise, 0];
    emit(sign > 0 ? [a, b, d, a, d, c] : [b, a, c, b, c, d]);
    for (const end of [-l, l]) emit([[end, 0, sign * s], [end, 0, 0], [end, rise, 0]]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(p, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function damingWall(kit: LandmarkKit, x: number, z: number, w: number, d: number,
  floor: number, height: number, kind: 'outer' | 'court') {
  const outer = kind === 'outer', tallFoot = outer ? 1.9 : 0.58;
  const alongX = w > d, plaster = height - tallFoot - 0.21;
  const wx = alongX ? 0 : 0.14, dz = alongX ? 0.14 : 0;
  damingPlinth(kit, x, z, w + wx, d + dz, floor + tallFoot / 2, tallFoot,
    outer ? '#bab2a3' : '#d0c9b8');
  damingMasonry(kit, 'damingPlaster', x, z, w, d, floor + tallFoot + plaster / 2,
    plaster, outer ? '#d8c1a3' : '#f2eae0');
  kit.block('wood', x, floor + height - 0.105, z, w + wx, 0.21, d + dz, 0,
    outer ? '#827366' : '#756454');
  const geometry = coping(alongX ? w : d, (alongX ? d : w) + (outer ? 0.76 : 0.52),
    outer ? 0.35 : 0.24);
  kit.batches.add(geometry, 'damingRoof', x, floor + height, z, 1, 1, 1,
    alongX ? 0 : Math.PI / 2);
}

export function createDamingOuterWalls(kit: LandmarkKit, x: number, z: number,
  width: number, depth: number, frontGate: number, rearGate: number) {
  for (const side of [-1, 1]) {
    damingWall(kit, x + side * width / 2, z, 1, depth, 0, 16, 'outer');
    for (const end of [-1, 1]) {
      const gap = end > 0 ? frontGate : rearGate, length = (width - gap) / 2;
      damingWall(kit, x + side * (gap + length) / 2, z + end * depth / 2,
        length, 1, 0, 16, 'outer');
    }
  }
}
