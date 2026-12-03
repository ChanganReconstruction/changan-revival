import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxGeometry, roofGeometry } from '../architecture/core.ts';
import type { LandmarkKit } from './landmark-kit';
import { placePalaceBay, timberArm as arm } from '../architecture/components/palace-modules.ts';

function join(pieces: BufferGeometry[]) {
  const flat = pieces.map((part) => part.index ? part.toNonIndexed() : part);
  const result = mergeGeometries(flat);
  for (const part of new Set([...pieces, ...flat])) part.dispose();
  if (!result) throw new Error('廊庑构件合并失败');
  return result;
}

let shared: ReturnType<typeof makeParts> | undefined;
function makeParts() {
  const upright = new CylinderGeometry(.136, .169, 3.30, 12).translate(0, 2.05, 0);
  const foot = join([
    boxGeometry(0, .31, 0, .55, .16, .55),
    new CylinderGeometry(.23, .29, .125, 12).translate(0, .412, 0),
  ]);
  const bracket = join([
    boxGeometry(0, 3.73, 0, .45, .19, .46),
    ...[-1, 1].map((side) => arm(.64, .18, .23)
      .rotateY(side > 0 ? 0 : Math.PI).translate(0, 3.78, 0)),
    arm(.93, .20, .26).rotateY(-Math.PI / 2).translate(0, 3.93, 0),
    arm(.55, .18, .21).rotateY(Math.PI / 2).translate(0, 3.93, 0),
  ]);
  const saddles = join([
    ...[-1, 1].map((side) => boxGeometry(side * .58, 4.0, 0, .26, .15, .27)),
    boxGeometry(0, 4.2, .82, .32, .17, .29),
  ]);
  const rafter = boxGeometry(0, 0, 0, .09, .125, 2.02).rotateX(.225);
  const tie = boxGeometry(0, 0, 0, .24, .23, 1);
  const tileEnd = new CylinderGeometry(.113, .102, .14, 8).rotateX(Math.PI / 2);
  return { upright, foot, bracket, saddles, rafter, tie, tileEnd };
}

export function galleryGrid(length: number) {
  const span = length - 1.65;
  const count = Math.max(2, Math.round(span / 3.65));
  const pitch = span / count;
  return { pitch, posts: Array.from({ length: count + 1 }, (_, i) => (i - count / 2) * pitch) };
}

const shells = new Map<string, { deck: BufferGeometry; stones: BufferGeometry; roof: BufferGeometry; beams: BufferGeometry }>();
const ROOF_BASE = 4.32, ROOF_SCALE = .43;
function paving(length: number, depth: number) {
  const geometry = new PlaneGeometry(length, depth).rotateX(-Math.PI / 2);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length / 3.2, uv.getY(i) * depth / 3.2);
  return geometry;
}

function galleryShell(length: number, depth: number) {
  const key = `${length}:${depth}`;
  const cached = shells.get(key);
  if (cached) return cached;
  const edge = depth / 2, column = edge - 1.49;
  const roof = roofGeometry('gable').scale(length / 20, ROOF_SCALE, depth / 13).translate(0, ROOF_BASE, 0);
  const uv = roof.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * length / 5.1, uv.getY(i) * depth / 4.8);
  const result = {
    deck: boxGeometry(0, .11, 0, length - .25, .22, depth - 1.6),
    stones: paving(length - .25, depth - 1.6),
    roof,
    beams: join([-1, 1].flatMap((side) => [
      boxGeometry(0, 3.67, side * column, length - .8, .19, .21),
      boxGeometry(0, 4.22, side * (edge - .68), length - .25, .19, .17),
      boxGeometry(0, 4.25, side * (edge - .045), length, .16, .105),
      boxGeometry(0, .22, side * (edge - .85), length - .29, .15, .17),
    ])),
  };
  shells.set(key, result);
  return result;
}

type Point = [number, number, number];
const ROOF_BREAKS = [[0, 3.5], [.5, 1.9], [1, 0]] as const;

// The west and +z faces join the two straight roofs at their complete gable sections.
// The diagonal from the inner corner drains a valley; the opposite diagonal forms a hip.
export function galleryElbowRoof(depth: number, mirror: number): BufferGeometry {
  const a = depth / 2;
  const p: number[] = [], uv: number[] = [];
  const ring = ([t, h]: readonly [number, number]): Point[] => {
    const u = t * a, y = ROOF_BASE + ROOF_SCALE * h;
    return [[-a, y, -u], [u, y, -u], [u, y, a], [-u, y, a], [-u, y, u], [-a, y, u]];
  };
  const emit = (A: Point, B: Point, C: Point, slopeAlongX: boolean) => {
    const normalY = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
    if (Math.abs(normalY) < 1e-8) return;
    for (const [x, y, z] of normalY * mirror > 0 ? [A, B, C] : [A, C, B]) {
      p.push(x * mirror, y, z);
      uv.push((slopeAlongX ? z : x) / 5.1, (slopeAlongX ? x : z) / 4.8);
    }
  };
  for (let i = 1; i < ROOF_BREAKS.length; i++) {
    const inner = ring(ROOF_BREAKS[i - 1]), outer = ring(ROOF_BREAKS[i]);
    for (const edge of [0, 1, 3, 4]) {
      const t = edge + 1, slopeAlongX = edge === 1 || edge === 3;
      emit(inner[edge], outer[edge], outer[t], slopeAlongX);
      emit(inner[edge], outer[t], inner[t], slopeAlongX);
    }
  }
  const result = new BufferGeometry();
  result.setAttribute('position', new Float32BufferAttribute(p, 3));
  result.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  result.computeVertexNormals();
  return result;
}

const elbows = new Map<string, {
  floor: BufferGeometry; stones: BufferGeometry; roof: BufferGeometry; frame: BufferGeometry; seams: BufferGeometry;
}>();
function elbowShell(depth: number, mirror: number) {
  const key = `${depth}:${mirror}`, cached = elbows.get(key);
  if (cached) return cached;
  const a = depth / 2, c = a - 1.49;
  const seams: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let i = 1; i < ROOF_BREAKS.length; i++) {
      const point = ([t, h]: readonly [number, number]) =>
        new Vector3(side * mirror * a * t, ROOF_BASE + ROOF_SCALE * h + .046, -side * a * t);
      const start = point(ROOF_BREAKS[i - 1]), end = point(ROOF_BREAKS[i]);
      const run = end.clone().sub(start), mid = start.clone().lerp(end, .5);
      // The outer hip stands proud; the valley reads as a wider, lower flashing line.
      seams.push(boxGeometry(0, 0, 0, run.length() + .055, side > 0 ? .10 : .045, side > 0 ? .17 : .22)
        .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), run.normalize()))
        .translate(mid.x, mid.y - (side < 0 ? .027 : 0), mid.z));
    }
  }
  const result = {
    floor: boxGeometry(mirror * -.45, .11, .45, depth - .6, .22, depth - .6),
    stones: paving(depth - .6, depth - .6).translate(mirror * -.45, 0, .45),
    roof: galleryElbowRoof(depth, mirror),
    frame: join([
      boxGeometry(0, 4.25, -a + .045, depth, .16, .105),
      boxGeometry(mirror * (a - .045), 4.25, 0, .105, .16, depth),
      boxGeometry(mirror * (c - a) / 2, 3.67, -c, a + c, .19, .21),
      boxGeometry(mirror * c, 3.67, (a - c) / 2, .21, .19, a + c),
      boxGeometry(mirror * -c, 3.67, (a + c) / 2, .21, .19, a - c),
      boxGeometry(-mirror * (a + c) / 2, 3.67, c, a - c, .19, .21),
      boxGeometry(0, 3.68, 0, 2 * Math.SQRT2 * c, .25, .22).rotateY(mirror * Math.PI / 4),
      boxGeometry(mirror * -.32, 4.22, -a + .68, depth - .64, .19, .17),
      boxGeometry(mirror * (a - .68), 4.22, .32, .17, .19, depth - .64),
    ]),
    seams: join(seams),
  };
  elbows.set(key, result);
  return result;
}

export function placePalaceGalleryElbow(kit: LandmarkKit, x: number, z: number, depth: number,
  y: number, mirror: number) {
  const parts = shared ??= makeParts(), shell = elbowShell(depth, mirror);
  const add = (mesh: BufferGeometry, material: Parameters<LandmarkKit['batches']['add']>[1],
    u: number, h: number, v: number, turn: number, tint: string, detail = false) =>
    kit.batches.add(mesh, material, x + u * mirror, y + h, z + v, 1, 1, 1, turn, tint, detail);
  add(shell.floor, 'stone', 0, 0, 0, 0, '#d6c6a7');
  add(shell.stones, 'damingFlagstone', 0, .225, 0, 0, '#bfb7aa');
  add(shell.roof, 'damingRoof', 0, 0, 0, 0, '#a4ada6');
  add(shell.frame, 'damingTimber', 0, 0, 0, 0, '#bda18b');
  add(shell.seams, 'damingRoof', 0, 0, 0, 0, '#989b8d');
  const a = depth / 2, c = a - 1.49;
  for (const [u, v, turn] of [[c, -c, mirror * Math.PI * .75], [-c, c, -mirror * Math.PI * .25]]) {
    add(parts.foot, 'stone', u, -.07, v, turn, '#b9a88f');
    add(parts.upright, 'damingTimber', u, 0, v, turn, '#c49982');
    add(parts.bracket, 'damingTimber', u, 0, v, turn, '#c1997a', true);
    add(parts.saddles, 'damingTimber', u, 0, v, turn, '#ac8265', true);
  }
  const endCount = Math.floor((a - .32) / .35);
  for (let j = -endCount; j <= endCount; j++) {
    const t = j * .35;
    add(parts.tileEnd, 'damingRoof', t, 4.375, -a - .008, Math.PI, '#b7b8aa', true);
    add(parts.tileEnd, 'damingRoof', a + .008, 4.375, t, mirror * Math.PI / 2, '#b7b8aa', true);
    if (j % 2 === 0 && Math.abs(t + a) > 1.4) {
      const length = Math.min(1.68, (a - Math.abs(t)) * 1.8);
      for (const [u, v, angle] of [[t, -a + .72, Math.PI], [a - .72, t, mirror * Math.PI / 2]]) {
        kit.batches.add(parts.rafter, 'damingTimber', x + mirror * u, y + 4.4, z + v,
          1, 1, length / 2.02, angle, '#ad896d', true);
      }
    }
  }
  const rail = (u: number, v: number, angle: number) =>
    placePalaceBay(kit, 'balustrade', x + mirror * u, y + .205, z + v,
      c + a - .12, .78, .64, angle);
  rail((c - a) / 2, -c, Math.PI);
  rail(c, (a - c) / 2, mirror * Math.PI / 2);
  placePalaceBay(kit, 'balustrade', x - mirror * (a + c) / 2, y + .205, z + c,
    a - c - .12, .78, .64, 0);
  placePalaceBay(kit, 'balustrade', x - mirror * c, y + .205, z + (a + c) / 2,
    a - c - .12, .78, .64, -mirror * Math.PI / 2);
}

// 坐标先按廊的柱网定位，然后旋转整段；只改变开间数，不缩放母件。
export function placePalaceGallery(kit: LandmarkKit, x: number, z: number,
  length: number, depth: number, y: number, angle = 0, turnEnd = 0) {
  const parts = shared ??= makeParts();
  const shell = galleryShell(length, depth);
  const point = (u: number, v: number) => [x + u * Math.cos(angle) + v * Math.sin(angle),
    z - u * Math.sin(angle) + v * Math.cos(angle)] as const;
  const add = (mesh: BufferGeometry, material: Parameters<LandmarkKit['batches']['add']>[1],
    u: number, h: number, v: number, turn: number, tint: string, detail = false) => {
    const [px, pz] = point(u, v);
    kit.batches.add(mesh, material, px, y + h, pz, 1, 1, 1, angle + turn, tint, detail);
  };
  add(shell.deck, 'stone', 0, 0, 0, 0, '#d6c6a7');
  add(shell.stones, 'damingFlagstone', 0, .223, 0, 0, '#bfb7aa');
  add(shell.beams, 'damingTimber', 0, 0, 0, 0, '#bda18b');
  add(shell.roof, 'damingRoof', 0, 0, 0, 0, '#a4ada6');
  const { posts, pitch } = galleryGrid(length);
  for (const u of posts) {
    const [px, pz] = point(u, 0);
    kit.batches.add(parts.tie, 'damingTimber', px, y + 3.65, pz, 1, 1, depth - 2.74, angle, '#aa8b75');
  }
  for (const side of [-1, 1]) {
    const v = side * (depth / 2 - 1.49), turn = side > 0 ? 0 : Math.PI;
    for (const u of posts) {
      add(parts.upright, 'damingTimber', u, 0, v, turn, '#c49982');
      add(parts.foot, 'stone', u, -.07, v, turn, '#b9a88f');
      add(parts.bracket, 'damingTimber', u, 0, v, turn, '#c1997a', true);
      add(parts.saddles, 'damingTimber', u, 0, v, turn, '#ac8265', true);
    }
    const rail = (from: number, to: number, inset: number) => {
      const [px, pz] = point((from + to) / 2, v);
      placePalaceBay(kit, 'balustrade', px, y + .205, pz, to - from - inset, .78, .64, angle + turn);
    };
    for (let i = turnEnd < 0 ? 0 : 1; i < posts.length - (turnEnd > 0 ? 1 : 2); i++) {
      rail(posts[i], posts[i + 1], .24);
    }
    if (turnEnd < 0) rail(-length / 2, posts[0], .13);
    if (turnEnd > 0) rail(posts[posts.length - 1], length / 2, .13);
    const edge = depth / 2;
    // 只在檐口表现瓦当轮廓，不在整片屋面堆逐瓦模型。
    const count = Math.floor((length - .44) / .35);
    for (let i = 0; i <= count; i++) {
      const u = (i - count / 2) * .35;
      add(parts.tileEnd, 'damingRoof', u, 4.375, side * (edge + .008), turn, '#b7b8aa', true);
      if (i % 2 === 0) add(parts.rafter, 'damingTimber', u, 4.44, side * (edge - .88),
        turn, '#ad896d', true);
    }
  }
}
