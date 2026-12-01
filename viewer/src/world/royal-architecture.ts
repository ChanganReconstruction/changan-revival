import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roofGeometry, type PrototypePart } from './architecture.ts';
import { columnFoot, columnHead, timberBeam } from './palace-modules.ts';

type Box = [number, number, number, number, number, number];
type Point = [number, number, number];

type PalaceForm = 'state-hall' | 'east-hall' | 'gate';
const palaceForms = new Map<PalaceForm, PrototypePart[]>();

type PaintedForm = 'audience' | 'residence' | 'side';
const paintedForms = new Map<PaintedForm, PrototypePart[]>();

export function paintedPalacePrototype(form: PaintedForm): PrototypePart[] {
  const cached = paintedForms.get(form);
  if (cached) return cached;
  const audience = form === 'audience';
  const side = form === 'side';
  const floor = audience ? 1.55 : 0.95;
  const eave = audience ? 5.38 : side ? 4.65 : 4.22;
  const floorParts: Box[] = [
    [0, floor / 2, 0, 16.7, floor, 9.3], [0, floor, 0, 17.15, 0.14, 9.55],
  ];
  for (let i = 0; i < 4; i++) {
    const h = floor * (i + 1) / 4;
    floorParts.push([0, h / 2, 5.5 - i * 0.23, audience ? 4.5 : 3.6, h, 0.25]);
  }
  const walls = new THREE.BoxGeometry(side ? 12.7 : 15.2, eave - floor, 7.65)
    .translate(0, (eave + floor) / 2, 0);
  const uv = walls.getAttribute('uv');
  const normals = walls.getAttribute('normal');
  for (let i = 0; i < uv.count; i++) {
    const bays = Math.abs(normals.getZ(i)) > 0.5 ? (audience ? 7 : side ? 3 : 5) : 3;
    uv.setX(i, uv.getX(i) * bays);
  }
  // 屋顶轮廓和台基保留体积；墙面细节只用共享纹理，不提交额外构件。
  const roof = roofGeometry(audience ? 'hipgable' : side ? 'pyramid' : 'hip')
    .scale(side ? 0.80 : 0.87, side ? 1.55 : audience ? 1.12 : 0.76, 0.85)
    .translate(0, eave, 0);
  const parts: PrototypePart[] = [
    { geometry: boxes(floorParts), material: 'stone' },
    { geometry: walls, material: 'palaceFacade' },
    { geometry: roof, material: 'roof', tint: audience ? '#aab4ad' : '#b5b5a9' },
  ];
  paintedForms.set(form, parts);
  return parts;
}

/** 展示用宫殿形制，开间与台高均不是遗址实测。 */
export function palacePrototype(form: PalaceForm): PrototypePart[] {
  const cached = palaceForms.get(form);
  if (cached) return cached;
  const gate = form === 'gate';
  const state = form === 'state-hall';
  const floor = gate ? 0 : state ? 1.7 : 1.1;
  const eave = gate ? 5.3 : state ? 5.8 : 4.95;
  const stone: Box[] = [];
  const frames: Box[] = [];
  const walls: Box[] = [];
  const shadow: Box[] = [];
  const capitals: Box[] = [];
  const columns: Point[] = [];
  const bay = state ? 2.13 : 2.67;
  const span = state ? 4 : 3;
  if (gate) {
    // 中部真实通行，基座和门墩只在两侧。
    for (const side of [-1, 1]) {
      stone.push([side * 6, 0.38, 0, 7, 0.76, 8.6]);
      walls.push([side * 6, 2.05, 0, 6.7, 2.6, 6.4]);
    }
  } else {
    stone.push([0, floor * 0.24, 0, 18.6, floor * 0.48, 9.7],
      [0, floor * 0.74, 0, 17.8, floor * 0.52, 9.1],
      [0, floor, 0, 18, 0.12, 9.4]);
    for (const x of state ? [-5.6, 0, 5.6] : [0]) {
      for (let i = 0; i < 6; i++) {
        const height = (i + 1) * floor / 6;
        stone.push([x, height / 2, 5.03 + (5 - i) * 0.24, state ? 3.3 : 5, height, 0.26]);
      }
    }
  }
  for (const z of [-3.8, 3.8]) {
    for (let i = -span; i <= span; i++) {
      if (gate && i === 0) continue;
      const x = i * bay;
      columns.push([x, eave - 0.69, z]);
      stone.push([x, floor + 0.06, z, 0.6, 0.12, 0.64]);
      capitals.push([x, eave - 0.61, z, 0.74, 0.23, 0.82],
        [x, eave - 0.39, z, 1.02, 0.20, 1.18]);
    }
    frames.push([0, eave - 0.16, z, 17.9, 0.3, 0.58]);
  }
  for (const x of [-span * bay, span * bay]) {
    columns.push([x, eave - 0.69, 0]);
    frames.push([x, eave - 0.16, 0, 0.56, 0.3, 7.8]);
  }
  if (!gate) {
    const height = eave - floor - 0.48;
    const mid = floor + height / 2;
    walls.push([0, mid, -3.05, 15, height, 0.28]);
    for (const side of [-1, 1]) {
      walls.push([side * 7.45, mid, -0.55, 0.28, height, 5.2],
        [side * 4.56, mid, 2.08, 5.8, height, 0.25]);
      frames.push([side * 1.62, mid, 2.17, 0.22, height, 0.32]);
      for (const x of [3.1, 5.7]) {
        shadow.push([x * side, mid + 0.32, 2.22, 1.53, 1.13, 0.08]);
        for (const dx of [-0.48, 0, 0.48]) {
          frames.push([x * side + dx, mid + 0.32, 2.29, 0.07, 1.15, 0.10]);
        }
      }
    }
    shadow.push([0, mid, -1.8, 3.4, height, 0.2]);
  }
  const rise = state ? 1.38 : gate ? 0.95 : 1.02;
  const roof = roofGeometry(state ? 'hip' : 'hipgable').scale(1, rise, 1)
    .translate(0, eave, 0);
  const parts: PrototypePart[] = [
    { geometry: boxes(stone), material: 'stone' },
    { geometry: merge([posts(columns, state ? 0.22 : 0.20, floor + 0.12), boxes(frames)]),
      material: 'vermilion', tint: '#dfbd9f' },
    { geometry: boxes(walls), material: gate ? 'earth' : 'wall' },
    { geometry: boxes(capitals), material: 'wood' },
    { geometry: merge([roof, boxes([[0, eave + 3.5 * rise, 0,
      state ? 11 : 15.5, 0.24, 0.35]])]), material: 'roof', tint: '#a9b4ac' },
  ];
  if (shadow.length) parts.push({ geometry: boxes(shadow), material: 'dark' });
  // 批次宽深约定为 18×11；将设计坐标的 20×13 屋盖归一后再实例化。
  for (const { geometry } of parts) {
    geometry.scale(18 / 20, 1, 11 / 13);
    geometry.computeBoundingSphere();
  }
  palaceForms.set(form, parts);
  return parts;
}

// 依据复原论述区分主体十一间与周匝副阶；归一化尺寸不是遗址测绘坐标。
export const HANYUAN_LAYOUT = {
  coreBays: 11, depthBays: 4, outerBays: 13, outerDepthBays: 6,
  coreX: Array.from({ length: 12 }, (_, i) => -7.7 + i * 1.4),
  // 进深四间减去中央一排柱，不能据此改写为三间进深。
  coreZ: [-2.56, -1.28, 1.28, 2.56],
  outerX: [-9.1, ...Array.from({ length: 12 }, (_, i) => -7.7 + i * 1.4), 9.1],
  outerZ: [-3.76, -2.56, -1.28, 0, 1.28, 2.56, 3.76],
  floor: 0.45, coreColumnTop: 2.25, outerColumnTop: 1.7,
  lowerEave: 1.95, upperEave: 2.65,
} as const;

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((part) => part.index ? part.toNonIndexed() : part);
  const result = mergeGeometries(normalized, false);
  for (const part of new Set([...parts, ...normalized])) part.dispose();
  if (!result) throw new Error('宫殿构件合并失败');
  result.computeBoundingSphere();
  return result;
}

function boxes(items: Box[]): THREE.BufferGeometry {
  return merge(items.map(([x, y, z, w, h, d]) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
}

function posts(
  points: readonly Point[], radius: number, floor: number = HANYUAN_LAYOUT.floor,
): THREE.BufferGeometry {
  // 同规格八棱梭柱只复制变换，汇为一件常驻柱网，不逐柱创建 Mesh。
  const prototype = new THREE.CylinderGeometry(radius * 0.88, radius, 1, 8);
  const parts = points.map(([x, top, z]) => prototype.clone()
    .scale(1, top - floor, 1)
    .translate(x, (top + floor) / 2, z));
  prototype.dispose();
  return merge(parts);
}

const HANYUAN_EAVE = [
  { x: 10.08, z: 5.03, y: 1.95 },
  { x: 9.0, z: 4.0, y: 2.21 },
  { x: 8.1, z: 3.1, y: 2.55 },
];
function lowerEave(): THREE.BufferGeometry {
  const rings = HANYUAN_EAVE;
  const corners = ({ x, y, z }: typeof rings[number]): Point[] =>
    [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  const positions: number[] = [], uvs: number[] = [];
  for (let ring = 0; ring < rings.length - 1; ring++) {
    const outer = corners(rings[ring]), inner = corners(rings[ring + 1]);
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      const [a, b, c, d] = [outer[side], outer[next], inner[next], inner[side]];
      for (const p of [a, c, b, a, d, c]) {
        positions.push(...p);
        const end = side % 2 === 1;
        uvs.push(end ? p[2] / 4.2 : p[0] / 7, (end ? Math.abs(p[0]) : Math.abs(p[2])) / 3.8);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// 屋面只承担轮廓和瓦纹；封檐、檐底、飞椽和瓦当各有实际厚度。
function eaveFrame(w: number, d: number, base: number, curl: number, pitch: number,
  inset: number, climb: number, size: number) {
  const fascia: THREE.BufferGeometry[] = [], soffit: THREE.BufferGeometry[] = [], rafters: THREE.BufferGeometry[] = [];
  const tiles: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) for (const end of [false, true]) {
    const span = end ? d : w, reach = end ? w : d;
    const at = (t: number, h: number, dist: number) =>
      new THREE.Vector3(end ? side * dist : t * span, h, end ? t * span : side * dist);
    const lift = (t: number) => curl * (end ? 1 : t ** 4);
    const lip = (t: number) => at(t, base + lift(t) - .095 * size, reach - .025 * size);
    const sections = curl && !end ? 8 : 1;
    for (let i = 0; i < sections; i++) {
      const start = i * 2 / sections - 1, finish = (i + 1) * 2 / sections - 1;
      fascia.push(timberBeam(lip(start), lip(finish), .18 * size, .14 * size));
      const under = (t: number) => at(t, base + lift(t) - .052 * size, reach - .30 * size);
      soffit.push(timberBeam(under(start), under(finish), .09 * size, .55 * size));
    }
    const count = Math.round(2 * span / pitch);
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count * 2 - 1;
      const tip = at(t, base + lift(t) - .115 * size, reach - .12 * size);
      const root = at(t * (1 - inset / reach * .48),
        base + lift(t) * .6 + climb - .12 * size, reach - inset);
      rafters.push(timberBeam(root, tip, .108 * size, .093 * size));
      const tile = at(t, base + lift(t) + .035 * size, reach - .006 * size);
      tiles.push(new THREE.CylinderGeometry(.072 * size, .066 * size, .095 * size, 6)
        .rotateX(Math.PI / 2).rotateY(end ? Math.PI / 2 : 0)
        .translate(tile.x, tile.y, tile.z));
    }
  }
  return [
    { geometry: merge(fascia), material: 'damingTimber', tint: '#b4a091' },
    { geometry: merge([...soffit, ...rafters]), material: 'wood', tint: '#b79c82', detail: true },
    { geometry: merge(tiles), material: 'damingRoof', tint: '#b4b2a2', detail: true },
  ] satisfies PrototypePart[];
}

function ridgeEnds(x: number, y: number, size: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(.73, 0);
  shape.quadraticCurveTo(.83, .30, .76, .69);
  shape.quadraticCurveTo(.60, .97, .47, .97);
  shape.quadraticCurveTo(.59, .59, .26, .31);
  shape.lineTo(0, .18);
  shape.closePath();
  const profile = new THREE.ExtrudeGeometry(shape, {
    depth: .28, bevelEnabled: true, bevelSize: .04, bevelThickness: .04,
    bevelSegments: 1, curveSegments: 5,
  }).translate(0, 0, -.14).scale(size, size, size);
  const ends = [-1, 1].map((side) => profile.clone().rotateY(side > 0 ? 0 : Math.PI)
    .translate(side * x, y, 0));
  profile.dispose();
  return ends;
}

const HIP_RINGS = [[1, 1, 0, .055], [.87, .72, .17, .045], [.71, .41, .49, .028], [.55, 0, 1, 0]];

function hipRidges(w: number, d: number, rise: number, base: number, size: number) {
  const joints = [1, -1].flatMap((sx) => [1, -1].flatMap((sz) => {
    const points = HIP_RINGS.map(([x, z, y, curl]) =>
      new THREE.Vector3(sx * x * w, base + (y + curl) * rise + .036 * size, sz * z * d));
    return points.slice(1).map((tip, i) => timberBeam(points[i], tip, .072 * size, .112 * size));
  }));
  return joints;
}

// 展示用屋面：挑檐在角部抬升、上段更陡；山面瓦纹沿坡而非横跨两面。
export function palaceHipRoof(w: number, d: number, height: number, base: number, openCenter = false): THREE.BufferGeometry {
  const rings = openCenter ? [[1, 1, 0, .055], [.86, .76, .23, .045], [.69, .51, .71, 0]]
    : HIP_RINGS;
  const p: number[] = [], uv: number[] = [];
  const emit = (a: Point, b: Point, c: Point, end: boolean) => {
    const y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (Math.abs(y) < 0.00001) return;
    for (const point of y > 0 ? [a, b, c] : [a, c, b]) {
      p.push(...point);
      uv.push(end ? point[2] / 13 : point[0] / 20,
        (point[1] - base) / (height * 1.6) + (end ? Math.abs(point[0]) / w : Math.abs(point[2]) / d) / 4);
    }
  };
  for (const sign of [-1, 1]) for (let r = 1; r < rings.length; r++) {
    const face = ([x, z, y, curl]: number[], t: number): Point =>
      [w * x * t, base + height * (y + curl * t ** 4), sign * d * z];
    for (let i = 0; i < 8; i++) {
      const t = i / 4 - 1, u = t + .25;
      const a = face(rings[r - 1], t), b = face(rings[r - 1], u);
      const c = face(rings[r], u), e = face(rings[r], t);
      emit(a, b, c, false); emit(a, c, e, false);
    }
    const end = ([x, z, y, curl]: number[], t: number): Point =>
      [sign * w * x, base + height * (y + curl), d * z * t];
    const a = end(rings[r - 1], -1), b = end(rings[r - 1], 1);
    const c = end(rings[r], 1), e = end(rings[r], -1);
    emit(a, b, c, true); emit(a, c, e, true);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

let hanyuan: PrototypePart[] | undefined;
export function hanyuanPrototype(): PrototypePart[] {
  if (hanyuan) return hanyuan;
  const plan = HANYUAN_LAYOUT;
  const mainPosts: Point[] = plan.coreX.flatMap((x) =>
    plan.coreZ.map((z) => [x, plan.coreColumnTop, z] as Point));
  const porchPosts: Point[] = [];
  for (const x of plan.outerX) {
    for (const z of [-3.76, 3.76]) porchPosts.push([x, plan.outerColumnTop, z]);
  }
  for (const x of [-9.1, 9.1]) {
    for (const z of plan.outerZ.slice(1, -1)) porchPosts.push([x, plan.outerColumnTop, z]);
  }
  const beams: Box[] = [];
  for (const z of [-2.56, 2.56]) beams.push([0, 2.39, z, 15.7, 0.28, 0.18]);
  for (const x of [-7.7, 7.7]) beams.push([x, 2.39, 0, 0.18, 0.28, 5.3]);
  for (const z of [-3.76, 3.76]) beams.push([0, 1.8, z, 18.5, 0.2, 0.18]);
  for (const x of [-9.1, 9.1]) beams.push([x, 1.8, 0, 0.18, 0.2, 7.7]);

  // 北墙保留简面，正面和山面由 palace-modules 实体开间组装。
  const walls: Box[] = [
    [0, 1.45, -2.62, 15.6, 2, 0.18],
    [-7.43, 1.45, 0, 0.13, 2, 5.1], [7.43, 1.45, 0, 0.13, 2, 5.1],
  ];
  const openings: Box[] = [];
  for (let bay = 0; bay < 11; bay++) {
    const x = -7 + bay * 1.4;
    openings.push([x, 1.35, -2.72, 0.8, 1.35, 0.035]);
  }
  const platforms: Box[] = [
    [0, 0.18, 0, 19.2, 0.36, 8.3],
    [0, 0.405, 0, 15.9, 0.09, 5.5],
  ];
  // 两处木阶上副阶，中央保持通透；细石栏与鸱尾是复原层，不冒充出土原貌。
  for (const x of [-4.2, 4.2]) {
    for (let step = 0; step < 3; step++) {
      platforms.push([x, 0.06 * (step + 1), 4.6 - step * 0.22,
        1.35, 0.12 * (step + 1), 0.24]);
    }
  }
  const arms: THREE.BufferGeometry[] = [], blocks: THREE.BufferGeometry[] = [];
  for (const [x, top, z] of porchPosts) {
    // 副阶柱头的出跳到达下檐檩；角柱的挑臂沿对角伸出，不叠放两套承斗。
    const corner = Math.abs(x) > 9 && Math.abs(z) > 3.7;
    const angle = corner ? Math.atan2(x, z * 2) : Math.abs(z) > 3.7
      ? (z > 0 ? 0 : Math.PI) : Math.sign(x) * Math.PI / 2;
    const head = columnHead(corner ? 1.15 : Math.abs(Math.sin(angle)) > .7 ? .75 : .91, .32, angle, 2);
    arms.push(...head.arms.map((g) => g.translate(x, top - .006, z)));
    blocks.push(...head.blocks.map((g) => g.translate(x, top - .006, z)));
  }
  const feet = porchPosts.flatMap(([x, , z]) => columnFoot(.145, .105)
    .map((g) => g.translate(x, .36, z)));
  const ridge: Box[] = [[0, 4.01, 0, 9.75, 0.11, 0.16], [0, 3.959, 0, 9.81, .055, .22]];
  // 只在局部脊饰用低饱和绿，主屋瓦仍沿用青灰共享材质。
  const upper = palaceHipRoof(8.8, 4.16, 1.31, 2.65);
  const roofUV = upper.getAttribute('uv');
  for (let i = 0; i < roofUV.count; i++) roofUV.setXY(i, roofUV.getX(i) * 2.8, roofUV.getY(i) * 2.35);
  return hanyuan = [
    { geometry: boxes(platforms), material: 'stone' },
    { geometry: merge([posts(mainPosts, 0.106), posts(porchPosts, 0.092, 0.41), boxes(beams)]),
      material: 'vermilion', tint: '#dfbc9e' },
    { geometry: boxes(walls), material: 'wall' },
    { geometry: boxes(openings), material: 'dark' },
    { geometry: lowerEave(), material: 'roof' },
    { geometry: upper, material: 'roof' },
    { geometry: merge([boxes(ridge), ...hipRidges(8.8, 4.16, 1.31, 2.65, .88), ...ridgeEnds(4.52, 4.045, .65)]),
      material: 'roof', tint: '#95a996' },
    { geometry: merge(arms), material: 'damingTimber', tint: '#cea383', detail: true },
    { geometry: merge(blocks), material: 'damingTimber', tint: '#b9987b', detail: true },
    { geometry: merge(feet), material: 'stone', detail: true },
    ...eaveFrame(HANYUAN_EAVE[0].x, HANYUAN_EAVE[0].z, HANYUAN_EAVE[0].y,
      0, .32, 1.25, .31, .66),
    ...eaveFrame(8.8, 4.16, 2.65, .055 * 1.31, .32, .75, .10, .42),
  ];
}

type WingForm = 'pavilion' | 'corner';
const wings = new Map<WingForm, PrototypePart[]>();

export function hanyuanWing(form: WingForm): PrototypePart[] {
  const saved = wings.get(form);
  if (saved) return saved;
  const corner = form === 'corner';
  const deck = .55, eave = 4.55;
  const span = corner ? 3 : 5;
  const stone: Box[] = [[0, .11, 0, 18.04, .22, 9.76], [0, .33, 0, 17.64, .28, 9.45],
    [0, .505, 0, 17.93, .14, 9.65]];
  const timber: Box[] = [], columns: Point[] = [];
  const arms: THREE.BufferGeometry[] = [], blocks: THREE.BufferGeometry[] = [];
  const feet: THREE.BufferGeometry[] = [];
  const support = (x: number, z: number, angle: number, atCorner = false) => {
    columns.push([x, eave - .43, z]);
    feet.push(...columnFoot(.284, .24).map((g) => g.translate(x, deck, z)));
    const head = columnHead(atCorner ? 1.29 : corner ? .84 : 1.09, .51, angle, 1);
    arms.push(...head.arms.map((g) => g.translate(x, eave - .445, z)));
    blocks.push(...head.blocks.map((g) => g.translate(x, eave - .445, z)));
  };
  for (let i = 0; i <= span; i++) {
    const x = 7.65 * (2 * i / span - 1);
    for (const side of [-1, 1]) {
      const z = side * 3.86;
      const face = side > 0 ? 0 : Math.PI;
      const atCorner = i === 0 || i === span;
      support(x, z, atCorner ? Math.atan2(x, z * 2) : face, atCorner);
      timber.push([x * .83, eave + .99, side * 2.79, .24, 1.58, .25]);
    }
  }
  for (const sign of [-1, 1]) {
    timber.push([0, eave - .47, sign * 3.86, 16.15, .24, .26],
      [0, eave + .015, sign * 4.76, 17.25, .14, .22]);
    timber.push([sign * 7.65, eave - .47, 0, .27, .24, 7.8],
      [sign * 8.45, eave + .015, 0, .22, .14, 9.15]);
    for (const z of [-2.35, 0, 2.35]) support(sign * 7.65, z, sign * Math.PI / 2);
  }
  timber.push([0, eave + 0.15, 0, 13, 0.32, 5.9],
    [0, eave + 1.69, 0, 13.4, 0.24, 6.15]);
  const roof = palaceHipRoof(9.25, 5.45, 1.7, eave, true);
  const height = corner ? 1.54 : 2.3;
  const upper = palaceHipRoof(7.88, 4.16, height, eave + 1.8);
  for (const surface of [roof, upper]) {
    const uv = surface.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 2.25);
  }
  const ridge = eave + 1.8 + height;
  const parts: PrototypePart[] = [
    { geometry: boxes(stone), material: 'stone', tint: '#e1d4b9' },
    { geometry: merge([posts(columns, .19, deck + .18), boxes(timber)]),
      material: 'damingTimber', tint: '#d9b396' },
    { geometry: merge(feet), material: 'stone', tint: '#dfccb4', detail: true },
    { geometry: merge(arms), material: 'damingTimber', tint: '#c8a284', detail: true },
    { geometry: merge(blocks), material: 'damingTimber', tint: '#bca28a', detail: true },
    { geometry: roof, material: 'roof', tint: '#a0aaa0' },
    { geometry: upper, material: 'roof', tint: '#9da99d' },
    { geometry: boxes([[0, eave + 1.02, 0, 11.4, 1.39, 4.65]]), material: 'wood', tint: '#9d8677' },
    { geometry: merge([boxes([[0, ridge, 0, 8.75, .12, .19]]), ...hipRidges(7.88, 4.16, height, eave + 1.8, 1),
      ...ridgeEnds(4.02, ridge, corner ? .44 : .56)]), material: 'roof', tint: '#89998d' },
    ...eaveFrame(9.25, 5.45, eave, .055 * 1.7, .37, 1.2, .20, .90),
    ...eaveFrame(7.88, 4.16, eave + 1.8, .055 * height, .37, .76, .12, .75),
  ];
  wings.set(form, parts);
  return parts;
}
