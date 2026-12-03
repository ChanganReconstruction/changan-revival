import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Quaternion, Shape, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialKey } from '../../../render/materials';
import { boxGeometry, type PrototypePart } from '../core.ts';
import type { LandmarkKit } from '../../landmarks/landmark-kit';

export type PalaceBay = 'lattice' | 'shutter' | 'doors' | 'balustrade' | 'joinery';
type Box = [number, number, number, number, number, number];
const modules = new Map<PalaceBay, PrototypePart[]>();

// 曲面下皮把挑臂、承斗和上两道檩分开；廊庑、翼阁和主殿可以各自选出挑尺度。
export function timberArm(reach: number, thickness: number, height: number) {
  const outline = new Shape();
  outline.moveTo(-thickness, 0);
  outline.lineTo(thickness * 1.15, 0);
  outline.quadraticCurveTo(reach * .58, height * .12, reach * .82, height * .58);
  outline.lineTo(reach, height * .70);
  outline.lineTo(reach, height);
  outline.lineTo(-thickness, height);
  outline.closePath();
  const bevel = Math.min(thickness, height) * .10;
  return new ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: true,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 })
    .translate(0, 0, -thickness / 2);
}

export function timberBeam(a: Vector3, b: Vector3, height: number, depth: number) {
  const vector = b.clone().sub(a), mid = a.clone().lerp(b, .5);
  return new BoxGeometry(vector.length(), height, depth)
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), vector.normalize()))
    .translate(mid.x, mid.y, mid.z);
}

export function columnHead(reach: number, rise: number, angle: number, tiers: 1 | 2) {
  const arms = [timberArm(reach, .18, .32).rotateY(-Math.PI / 2).translate(0, .42, 0)];
  for (const side of [-1, 1]) {
    arms.push(timberArm(.50, .20, .31).rotateY(side === 1 ? 0 : Math.PI).translate(0, .19, 0));
  }
  const blocks: Box[] = [
    [0, .13, 0, .42, .26, .40],
    [-.44, .49, 0, .22, .17, .27], [.44, .49, 0, .22, .17, .27],
    [0, .80, reach * .78, .25, .18, .23],
  ];
  if (tiers === 2) {
    arms.push(timberArm(reach * .61, .16, .21).rotateY(Math.PI / 2).translate(0, .39, 0));
    arms.push(timberArm(reach * .52, .145, .22).rotateY(-Math.PI / 2)
      .translate(0, .73, reach * .48));
    blocks.push([0, .99, reach * .92, .25, .15, .22], [0, .73, -reach * .52, .21, .15, .20]);
  }
  const transform = (g: ReturnType<typeof boxGeometry>) => g.scale(1, rise, 1).rotateY(angle);
  return {
    arms: arms.map(transform),
    blocks: blocks.map((box) => transform(boxGeometry(...box))),
  };
}

export function columnFoot(radius: number, height: number) {
  return [
    boxGeometry(0, height * .22, 0, radius * 2.16, height * .44, radius * 2.16),
    new CylinderGeometry(radius * .75, radius, height * .56, 12).translate(0, height * .72, 0),
  ];
}

function combine(boxes: Box[], grain = false) {
  const pieces = boxes.map((item, index) => {
    const g = boxGeometry(...item);
    if (!grain) return g;
    const [, , , w, h] = item;
    const uv = g.getAttribute('uv');
    const pos = g.getAttribute('position');
    const horizontal = w > h;
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      uv.setXY(i, (horizontal ? y : x) * 4 + index * .381,
        (horizontal ? x : y) * 2 + index * .618);
    }
    return g;
  });
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  if (!merged) throw new Error('宫殿开间构件合并失败');
  return merged;
}

// 一个开间以宽、高各 1 为基准，正面为 +z；窗洞在框内，没有整块立面贴窗。
export function palaceBay(kind: PalaceBay): PrototypePart[] {
  const cached = modules.get(kind);
  if (cached) return cached;
  const parts: PrototypePart[] = [];
  const sample = kind === 'joinery';
  const add = (material: MaterialKey, boxes: Box[], tint: string, detail = false) =>
    parts.push({ material, geometry: combine(boxes, sample && material === 'damingTimber'), tint, detail });
  if (kind === 'balustrade') {
    add('damingTimber', [[0, .12, 0, 1, .16, .31], [0, .88, 0, 1, .18, .39]], '#d1a288');
    // 两道水平压带和竖档；档间真正留空。
    add('damingTimber', [-.36, -.18, 0, .18, .36].map((x) => [x, .5, 0, .042, .64, .23]),
      '#a48168', true);
  } else {
    const door = kind === 'doors', lattice = kind === 'lattice' || sample;
    const frame: Box[] = [[-.474, .5, .34, .052, 1, .38], [.474, .5, .34, .052, 1, .38],
      [0, .95, .34, .93, .1, .38], [0, .075, .34, .93, .15, .43]];
    add('damingTimber', frame, sample ? '#b68c76' : '#bd8c72');
    add('stone', [[0, -.015, .33, 1.06, .057, .66]], '#d9c7ad');
    if (lattice) {
      // 槛墙、内收底板和格棂分别建模，保证斜视时仍有进深。
      add('wood', [[0, .56, -.43, .942, .84, .07]], '#9f8b77');
      if (sample) {
        // 深底板只从细缝可见。板条略内收，压条与横档在前，斜视也读得出层次。
        add('damingTimber', [[0, .25, .025, .9, .205, .055]], '#8b6250');
        add('damingTimber', Array.from({ length: 6 }, (_, i) =>
          [(i - 2.5) * .149, .251, .076 + (i % 3) * .007, .145, .194, .09]), '#d3b09a');
        add('damingTimber', [[0, .166, .14, .9, .027, .18], [0, .36, .15, .9, .041, .22],
          [0, .403, .078, .893, .025, .17], [-.443, .258, .14, .028, .204, .155],
          [.443, .258, .14, .028, .204, .155]], '#bd957d');
      } else {
        add('damingTimber', [[0, .259, .085, .894, .224, .13], [0, .375, .15, .9, .04, .22],
          [0, .41, .06, .894, .028, .16]], '#b3886a');
      }
      const bars: Box[] = [];
      for (let i = -5; i <= 5; i++) bars.push([i * .081, .646, .08, .021, .5, .13]);
      for (const y of [.53, .67, .81]) bars.push([0, y, .11, .9, .026, .11]);
      add('damingTimber', bars, '#bc9677', true);
    } else {
      const panels: Box[] = [];
      for (const side of [-1, 1]) {
        panels.push([side * .232, .544, -.05, .449, .797, door ? .12 : .071]);
        for (const y of [.26, .58, .82]) panels.push([side * .232, y, .044, .41, .027, .09]);
      }
      add('damingTimber', panels, door ? '#846551' : '#a07f62');
      if (door) add('wood', [[-.059, .48, .088, .052, .073, .13], [.059, .48, .088, .052, .073, .13]],
        '#dbb77f', true);
    }
  }
  modules.set(kind, parts);
  return parts;
}

export function placePalaceBay(kit: LandmarkKit, kind: PalaceBay, x: number, y: number, z: number,
  width: number, height: number, depth: number, angle = 0,
  paint: 'damingTimber' | 'hanyuanPaint' = 'damingTimber') {
  for (const part of palaceBay(kind)) kit.batches.add(part.geometry,
    part.material === 'damingTimber' ? paint : part.material, x, y, z,
    width, height, depth, angle, part.tint, part.detail);
}
