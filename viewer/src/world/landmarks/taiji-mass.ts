import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import { roofGeometry } from '../architecture/core.ts';
import type { LandmarkKit } from './landmark-kit';
import { random, SEED } from '../layout/layout.ts';
import { TAIJI } from '../layout/northern-layout.ts';
import { terrainHeight } from '../landscape/terrain.ts';

// 造型样板：沿用城内的宫门、主殿定位与分区，以下殿院体量不作复原结论。
function massRoof(kind: 'hip' | 'hipgable') {
  const geometry = roofGeometry(kind).scale(1 / 20, 1 / 3.5, 1 / 13);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    // 同一折坡边界共用坐标；将中腰压低，放缓檐坡而保留陡一些的上坡。
    if (y > 0 && y < 0.8) positions.setY(i, 0.39);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const roofs = { hip: massRoof('hip'), hipgable: massRoof('hipgable') };
// 下檐只做一圈实坡；上缘收入屋身，不把两座完整屋顶相叠。
const lowerEave = (() => {
  const outer = [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]] as const;
  const inner = outer.map(([x, , z]) => [x * (0.73 / 1.06), 1, z * 0.58]);
  const positions: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    positions.push(...outer[i]!, ...inner[i]!, ...outer[j]!, ...outer[j]!, ...inner[i]!, ...inner[j]!);
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(positions, 3));
  mesh.computeVertexNormals();
  return mesh;
})();
const crown = new IcosahedronGeometry(1, 1);
const CLAY = '#965c49', DARK_CLAY = '#795244', SHADE = '#58504b';
const roofTints = {
  main: ['#b4aa94', '#58646b'], gate: ['#a79b87', '#5b6568'], inner: ['#a69e8b', '#61696a'],
  hall: ['#8f8a7c', '#666a67'], gallery: ['#817e71', '#5c625f'],
  lodge: ['#9b9180', '#686e6c'], annex: ['#847d6d', '#646760'],
} as const;
const blockRoofs = {
  main: '#6a777c', gate: '#686d69', inner: '#6c7069', hall: '#72756b',
  gallery: '#656b60', lodge: '#72766c', annex: '#6e7367',
} as const;
const STONE = '#c6bbab', COURT = '#9c9da1';
const MAIN_HALL = { w: 116, d: 57, eave: 14.6, rise: 15, roof: 'hip' } as const;
const MAIN_ACCENT = '#975842';

export type TaijiBlocks = 'court' | 'palette' | 'both' | 'accent';

type Roof = keyof typeof roofs;
type Hall = {
  x: number; z: number; w: number; d: number;
  platform: number; eave: number; rise: number; roof: Roof;
  tile?: keyof typeof roofTints; wall?: string; turn?: boolean; base?: number; open?: boolean;
  columns?: number; verandah?: boolean; doubleEaves?: boolean;
};
type RoofPart = {
  y: number; width: number; height: number; depth: number; tint: string; geometry?: BufferGeometry;
};

function doubleEaveParts({ w, d, eave, rise, roof }: Pick<Hall, 'w' | 'd' | 'eave' | 'rise' | 'roof'>,
  roofTint: string, wall: string): RoofPart[] {
  const lower = eave - 2, upper = eave + 6;
  const lowerW = w * 1.06, upperW = w * 0.85, upperD = d * 0.72, upperRise = rise - 2.5;
  const band = upper - lower;
  const parts: RoofPart[] = [
    { y: lower - 0.33, width: lowerW * 0.985, height: 0.66, depth: d * 0.98, tint: SHADE },
    { y: lower, width: lowerW, height: 4.2, depth: d, tint: roofTint, geometry: lowerEave },
    { y: lower + band / 2, width: w * 0.74, height: band, depth: d * 0.59, tint: wall },
    { y: upper - 0.33, width: upperW * 0.985, height: 0.66, depth: upperD * 0.98, tint: SHADE },
    { y: upper, width: upperW, height: upperRise, depth: upperD, tint: roofTint, geometry: roofs[roof] },
  ];
  if (rise >= 7) parts.push({ y: upper + upperRise, width: upperW * (roof === 'hip' ? 0.54 : 0.77),
    height: 0.44, depth: 0.54, tint: roofTint });
  return parts;
}

export function taijiMainDoubleEaves() {
  const { w, d, eave } = MAIN_HALL;
  return {
    width: w * 1.06,
    eaveY: eave - 2,
    body: { width: w * 0.79, depth: d * 0.62, top: eave - 2 - 0.65 },
    parts: doubleEaveParts(MAIN_HALL, roofTints.main[1], MAIN_ACCENT),
  };
}

type Footprint = { x: number; z: number; w: number; d: number };
const overlaps = (a: Footprint, b: Footprint, gap = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;

export function buildTaijiMass(kit: LandmarkKit, mode: 'mass' | 'dense' | 'mosaic', grayRoofs = false,
  preview?: TaijiBlocks, doubleEaves = false) {
  const { block, batches, tree } = kit;
  const grade = 0.14;
  const mosaic = mode === 'mosaic';
  const clearCourt = mosaic && !doubleEaves && (preview === 'court' || preview === 'both');
  const blockPalette = mosaic && !doubleEaves && (preview === 'palette' || preview === 'both');
  const accentMain = mosaic && preview === 'accent';
  const clay = blockPalette ? '#886554' : CLAY;
  const darkClay = blockPalette ? '#785e50' : DARK_CLAY;
  const tileColor = (tile: keyof typeof roofTints) =>
    blockPalette ? blockRoofs[tile] : roofTints[tile][grayRoofs ? 1 : 0];
  const built: Footprint[] = [];
  const plants: Footprint[] = [];
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number,
    tint: string, rotation = 0) => block('taijiMass', x, y, z, w, h, d, rotation, tint);
  const ground = (x: number, z: number, w: number, d: number, tint: string, y = 0.21) =>
    block('taijiMassGround', x, y, z, w, 0.06, d, 0, tint);
  const stairs = (x: number, z: number, w: number, height: number, depth: number) => {
    for (let i = 1; i <= 5; i++) {
      const h = height * i / 5;
      solid(x, grade + h / 2, z + (5 - i) * depth / 5, w, h, depth / 5, STONE);
    }
  };

  const hall = ({ x, z, w, d, platform, eave, rise, roof, tile = 'hall', wall = clay,
    turn = false, base = grade, open = false, columns = 0, verandah = false, doubleEaves = false }: Hall) => {
    const roofTint = tileColor(tile);
    if (mosaic) built.push({ x, z, w: turn ? d : w, d: turn ? w : d });
    const angle = turn ? Math.PI / 2 : 0;
    const put = (dx: number, y: number, dz: number, width: number, h: number, depth: number,
      tint: string) => solid(x + (turn ? dz : dx), y, z + (turn ? -dx : dz), width, h, depth, tint, angle);
    const floor = base + platform;
    const lower = doubleEaves ? eave - 2 : eave;
    const wallH = lower - 0.65;
    if (platform > 0) put(0, base + platform / 2, 0, w * 0.91, platform, d * 0.88, STONE);
    if (!open) put(0, floor + wallH / 2, 0, w * (verandah ? 0.79 : 0.87), wallH,
      d * (verandah ? 0.62 : 0.73), wall);
    if (columns > 1) {
      const width = Math.min(1.15, w / (columns * 4));
      for (let i = 0; i < columns; i++) {
        const dx = w * 0.425 * (2 * i / (columns - 1) - 1);
        for (const side of [-1, 1]) put(dx, floor + wallH / 2, side * d * 0.38,
          width, wallH, width, tile === 'main' && accentMain ? wall : clay);
      }
    }
    if (doubleEaves) {
      // 拉开两层檐口，让下檐坡面和中间整段墙身在远观时都能读出。
      for (const { geometry, y, width, height, depth, tint } of doubleEaveParts({ w, d, eave, rise, roof }, roofTint, wall)) {
        if (geometry) batches.add(geometry, 'taijiMass', x, floor + y, z, width, height, depth, angle, tint);
        else put(0, floor + y, 0, width, height, depth, tint);
      }
      return;
    }
    put(0, floor + eave - 0.33, 0, w * 0.985, 0.66, d * 0.98, SHADE);
    batches.add(roofs[roof], 'taijiMass', x, floor + eave, z, w, rise, d, angle, roofTint);
    if (rise >= 7) put(0, floor + eave + rise, 0, w * (roof === 'hip' ? 0.54 : 0.77),
      0.44, 0.54, roofTint);
  };

  const wing = (x: number, z: number, length: number, turn = true, open = true) =>
    hall({ x, z, w: length, d: 9.6, platform: 0.68, eave: 4.7, rise: 2.65, roof: 'hipgable',
      turn, open, columns: open ? Math.max(3, Math.round(length / 8)) : 0,
      tile: 'gallery', wall: darkClay });
  const sideWing = (x: number, z: number, length: number, turn = true, open = true) => {
    if (!mosaic) return wing(x, z, length, turn, open);
    // 两翼的长条实量改成三段，留出横穿院组的巷口。
    for (const [shift, span] of [[-0.36, 0.28], [-0.025, 0.31], [0.345, 0.31]]) {
      wing(x + (turn ? 0 : shift * length), z + (turn ? shift * length : 0),
        span * length, turn, open);
    }
  };
  const subsidiary = (x: number, z: number, w: number, d: number, h = 7.5, turn = false) =>
    hall({ x, z, w, d, platform: 1.05, eave: h, rise: 4.8, roof: 'hipgable', turn,
      columns: 5, verandah: true });

  ground(0, -625, 152, 96, COURT);
  if (clearCourt) {
    // 同高的两块面在门后相接；浅院面延至台基脚，低廊收住左右边界。
    ground(0, -606, 144, 42, '#c6bfb0', 0.28);
    ground(0, -578, 15, 14, '#c6bfb0', 0.28);
  } else ground(0, -605, 20, 66, '#b4ac9b', 0.28);
  ground(0, -742, 145, 116, '#9c9994');

  // 承天门横向展开，厚门台保留贯通的中央开口；门数与屋制均不作史实。
  const gateZ = TAIJI.south;
  for (const side of [-1, 1]) {
    solid(side * 23, grade + 4.3, gateZ, 30, 8.6, 22, darkClay);
    solid(side * 23, grade + 0.34, gateZ, 30.6, 0.68, 22.6, STONE);
    subsidiary(side * 44, gateZ, 22, 21, 6.2);
  }
  solid(0, grade + 8.5, gateZ, 76, 1.6, 22, STONE);
  hall({ x: 0, z: gateZ, w: 70, d: 27, base: grade + 9.3, platform: 0,
    eave: 8, rise: 7.2, roof: 'hipgable', tile: 'gate', columns: 7, verandah: true });

  // 主殿是全组最大实量：宽坡面、内退墙身、三层收分台基。
  for (const [w, d, h, bottom] of [[107, 51, 2.1, 0], [102, 48, 2.0, 2.1], [97, 45.5, 1.6, 4.1]]) {
    solid(0, grade + bottom + h / 2, -650, w, h, d, STONE);
  }
  for (const x of [-28, 0, 28]) stairs(x, -626.05, x === 0 ? 15 : 10, 5.7, 12);
  hall({ ...MAIN_HALL, x: 0, z: -650, base: grade + 5.7, platform: 0, tile: 'main',
    wall: accentMain ? MAIN_ACCENT : blockPalette ? '#9c6451' : '#88604f',
    columns: 9, verandah: true, doubleEaves: mosaic && doubleEaves });
  for (const side of [-1, 1]) {
    wing(side * 76, -618, 65);
    subsidiary(side * 76, -583, 24, 18, 6.6);
    subsidiary(side * 76, -654, 25, 18, 7.5);
    wing(side * 61, -668, 28, false);
  }

  // 后殿与寝院比前庭紧凑；廊庑与横向偏殿合出层次，而非重复独栋。
  hall({ x: 0, z: -696, w: 40, d: 16, platform: 1.1, eave: 6.3,
    rise: 4.9, roof: 'hipgable', open: true, columns: 5 });
  hall({ x: 0, z: -731, w: 78, d: 34, platform: 2.8, eave: 9.1,
    rise: 9, roof: 'hipgable', columns: 7, verandah: true, tile: 'inner' });
  subsidiary(0, -790, 57, 23, 8);
  for (const side of [-1, 1]) {
    wing(side * 47, -695, 44, false);
    wing(side * 48, -726, 53);
    wing(side * 37, -777, 38);
    wing(side * 61, -804, 23, false, false);
  }
  subsidiary(-75, -778, 31, 17);
  subsidiary(78, -756, 40, 20);
  wing(95, -787, 36);
  wing(-93, -734, 34);

  // 东宫和掖庭用更低、更密的院组作两翼；中部仍可辨出各自庭院。
  for (const side of [-1, 1]) {
    const x = side * 177;
    ground(x, -638, 99, 101, blockPalette ? '#a39e90' : '#98978f');
    ground(x, -746, 100, 97, blockPalette ? '#9d998c' : '#92928a');
    subsidiary(x, -596, side === 1 ? 43 : 36, 17, 6.2);
    subsidiary(x, -662, side === 1 ? 68 : 54, 29, side === 1 ? 10.3 : 7.2);
    for (const offset of [-43, 43]) {
      sideWing(x + offset, -629, 45, true, offset === -side * 43);
      sideWing(x + offset, -732, 48, true, false);
      subsidiary(x + offset * 0.65, -775, 24, 15, 5.7);
    }
    sideWing(x, -698, 78, false);
    subsidiary(x - side * 14, -740, 38, 19, 7.3);
    sideWing(x, -793, 72, false);
  }
  const clusters = [
    [-93, -610, 11, 15, 7], [94, -613, 10, 16, 7], [-96, -680, 11, 12, 8],
    [94, -697, 13, 17, 11], [-77, -743, 9, 13, 8], [70, -785, 13, 12, 9],
    [-195, -606, 9, 10, 7], [-193, -725, 10, 15, 8], [-204, -805, 13, 8, 9],
    [199, -716, 10, 12, 7], [207, -805, 13, 8, 10],
  ] as const;
  const rng = random(SEED ^ 0x5441494a);
  const foliage = ['#5e6d4b', '#788259', '#8d8b5e', '#7a794d', '#6a7956'];
  const innerFoliage = blockPalette ? ['#596d52', '#6e7e61', '#7b8262', '#697557', '#657760']
    : foliage;
  const plant = (x: number, z: number, size: number, h: number, angle: number,
    tint: string, base = grade) => {
    if (mosaic) plants.push({ x, z, w: size * 2, d: size * 2 });
    solid(x, base + size * 0.7, z, 0.36, size * 1.4, 0.36, '#6e5645');
    batches.add(crown, 'taijiMass', x, base + size * 1.65, z, size, h, size * 0.88, angle, tint);
  };
  const grove = (x: number, z: number, rx: number, rz: number, count: number) => {
    ground(x, z, rx * 1.7, rz * 1.7, '#73765e', 0.24);
    for (let i = 0; i < count; i++) {
      const a = (i + rng() * 0.8) * Math.PI * 2 / count;
      const reach = 0.48 + rng() * 0.52;
      const cx = x + Math.cos(a) * rx * reach;
      const cz = z + Math.sin(a) * rz * reach;
      const size = 1.9 + rng() * 2.65;
      plant(cx, cz, size, size * (0.9 + rng() * 0.52), a, innerFoliage[i % innerFoliage.length]!);
    }
  };
  for (const [x, z, rx, rz, count] of clusters) {
    // 每丛保留一株共享植被实例：各版均调用 11 次，后续场景沿用同一随机序列。
    tree(x, z, 1.8, grade);
    if (mosaic) plants.push({ x, z, w: 9, d: 9 });
    grove(x, z, rx, rz, count);
  }
  if (mode === 'mass') return;

  // 加密方式是补齐夹院、通廊和短排房，不在朝会前庭中摆零散物件。
  const annex = (x: number, z: number, w: number, d: number, turn = false, lodge = false) =>
    hall({ x, z, w, d, turn, platform: 0.48, eave: lodge ? 5.6 : 3.8, rise: lodge ? 4.5 : 2.5,
      roof: lodge ? 'hip' : 'hipgable', tile: lodge ? 'lodge' : 'annex',
      wall: lodge ? clay : darkClay, columns: lodge ? 3 : 0, verandah: lodge });
  const screen = (x: number, z: number, w: number, d: number) => {
    if (mosaic) built.push({ x, z, w, d });
    solid(x, 1.26, z, w, 2.45, d, '#a18d76');
    solid(x, 2.55, z, w + 0.35, 0.2, d + 0.35, blockPalette ? blockRoofs.gallery : roofTints.gallery[0]);
  };
  const threshold = (x: number, z: number, w: number, d: number) =>
    ground(x, z, w, d, '#b0a799', 0.27);
  for (const side of [-1, 1]) {
    annex(side * 97, -639, 18, 13, true, true);
    annex(side * 96, -662, 11, 10);
    annex(side * 155, -686, 19, 11);
    annex(side * 194, -686, 23, 11);
    annex(side * 123, -652, 26, 9, true);
    annex(side * 123, -760, 23, 9, true);
    annex(side * 235, -609, 36, 13, true);
    annex(side * 235, -651, 31, 13, true);
    annex(side * 235, -712, 29, 13, true, true);
    annex(side * 235, -764, 34, 12, true);
    wing(side * 98, -582, 13, false);
    threshold(side * 233, -678, 20, 16);
    screen(side * 234, -675, 17, 0.8);
    screen(side * 238, -738, 15, 0.8);
    threshold(side * 177, -615, 5, 28);
    threshold(side * 177, -684, 5, 19);
    threshold(side * 177, -763, 5, 25);
  }
  // 侧院一边多排屋，一边多园亭；仍留可辨认的院心与通道。
  annex(-175, -633, 39, 11);
  annex(-204, -638, 12, 9, true, true);
  annex(193, -634, 20, 13, false, true);
  annex(155, -618, 17, 10);
  annex(-74, -715, 19, 13, false, true);
  annex(78, -715, 20, 13, false, true);
  annex(0, -761, 31, 11);
  wing(0, -811, 41, false, false);
  annex(-96, -787, 18, 11, true);
  annex(104, -754, 14, 9, true);
  threshold(0, -762, 6, 24);
  for (const [x, z, rx, rz, count] of [
    [-100, -630, 6, 7, 6], [98, -669, 6, 7, 6], [-96, -709, 7, 9, 8],
    [92, -731, 9, 7, 8], [-84, -800, 7, 8, 7], [88, -807, 8, 6, 7],
    [-204, -619, 6, 11, 7], [-198, -759, 7, 7, 7], [-151, -797, 9, 7, 7],
    [205, -616, 7, 10, 8], [205, -754, 7, 10, 8], [155, -799, 8, 7, 8],
  ] as const) grove(x, z, rx, rz, count);
  if (!mosaic) return;

  // 沿侧巷成组插入三面围合的小院，而不是在空地随机摆单栋。
  const courts: Footprint[] = [];
  for (const [minX, maxX, minZ, maxZ, limit] of [
    [125, 235, -808, -583, 8], [-237, -122, -808, -583, 8],
    [70, 95, -805, -692, 3], [-93, -68, -805, -692, 3],
  ] as const) {
    let count = 0;
    for (let z: number = minZ; z <= maxZ && count < limit; z += 6) {
      for (let x: number = minX; x <= maxX && count < limit; x += 5) {
        const court = { x, z, w: 22, d: 19 };
        if (z - court.d / 2 < TAIJI.north + 3 || z + court.d / 2 > TAIJI.south - 3
          || [TAIJI.westPartition, TAIJI.eastPartition].some((edge) => Math.abs(x - edge) < 13)
          || built.some((part) => overlaps(court, part, 1.2))
          || courts.some((part) => overlaps(court, part, 4))
          || plants.some((part) => overlaps(court, part))) continue;
        courts.push(court);
        const facing = x > 0 ? 1 : -1;
        annex(x, z - 6, 21, 6.5, false, count % 3 === 0);
        annex(x - 7.5, z + 3, 11, 5, true);
        annex(x + 7.5, z + 3, 10, 5, true, count % 3 === 1);
        threshold(x, z + 3, 10, 13);
        threshold(x + facing * 5, z + 11.5, 14, 4);
        count++;
      }
    }
  }

  // 后苑/北墙外只表现林带，不补历史建筑定位。先占林心，再让林缘离开屋顶和院路。
  for (const [cx, cz, rx, rz, count, exterior] of [
    [-111, -792, 89, 25, 45, false], [100, -802, 103, 16, 42, false],
    [-185, -848, 60, 20, 49, true], [-82, -875, 67, 44, 62, true],
    [48, -849, 69, 23, 45, true], [159, -875, 79, 48, 69, true],
  ] as const) {
    let placed = 0;
    for (let i = 0; i < count * 12 && placed < count; i++) {
      const angle = rng() * Math.PI * 2;
      const r = Math.sqrt(rng());
      const x = cx + Math.cos(angle) * rx * r, z = cz + Math.sin(angle) * rz * r;
      const size = (exterior ? 3.0 : 2.0) + rng() * 2.7;
      const space = { x, z, w: size * 1.6, d: size * 1.6 };
      if ((exterior ? z + size > TAIJI.north - 2 : z - size < TAIJI.north + 2)
        || Math.abs(x) + size > 247
        || (!exterior && [TAIJI.westPartition, TAIJI.eastPartition].some((edge) => Math.abs(x - edge) < size))
        || built.some((part) => overlaps(space, part, 1))
        || courts.some((part) => overlaps(space, part, 0.6))
        || plants.some((part) => Math.hypot(part.x - x, part.z - z) < (part.w / 2 + size) * 0.68)) continue;
      const tints = exterior ? foliage : innerFoliage;
      plant(x, z, size, size * (0.85 + rng() * 0.5), angle, tints[placed % tints.length]!,
        exterior ? terrainHeight(x, z) - 0.25 : grade);
      placed++;
    }
  }
}
