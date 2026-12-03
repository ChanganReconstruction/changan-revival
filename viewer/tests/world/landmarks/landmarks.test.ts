import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3, type BufferGeometry } from 'three';
import { createPalaces } from '../../../src/world/city/palaces.ts';
import type { LandmarkKit } from '../../../src/world/landmarks/landmark-kit.ts';
import { createLakeGeometry, createShoreGeometry, createIslandGeometry,
  TAIYE_OUTLINE, LONGCHI_OUTLINE, sampleOutline } from '../../../src/world/water/waterscape.ts';
import { hanyuanPrototype, hanyuanWing, HANYUAN_JOINERY_BAY, HANYUAN_LAYOUT } from '../../../src/world/architecture/prototypes/royal.ts';
import { HANYUAN_APPROACH } from '../../../src/world/landmarks/palace-approach.ts';
import { columnHead, palaceBay } from '../../../src/world/architecture/components/palace-modules.ts';
import { terrainHeight, ribbonGeometry } from '../../../src/world/landscape/terrain.ts';
import { CITY, DAMING_SHIFT_Z } from '../../../src/world/layout/layout.ts';
import { DANFENG_LAYOUT } from '../../../src/world/landmarks/danfeng-gate.ts';

function recordPalaces() {
  const blocks: Parameters<LandmarkKit['block']>[] = [];
  const halls: Parameters<LandmarkKit['batches']['hall']>[] = [];
  const geometry: Array<{ shape: BufferGeometry; material: string; x: number;
    y: number; z: number }> = [];
  const ponds: Parameters<LandmarkKit['pond']>[] = [];
  const perimeters: Parameters<LandmarkKit['perimeter']>[] = [];
  const trees: Parameters<LandmarkKit['tree']>[] = [];
  // 记录组合指令，不依赖 WebGL；曲岸几何也必须进入断言，不能跳过验证。
  const kit = {
    prototypes: { gable: [], hip: [], hipgable: [], pavilion: [], tower: [] },
    batches: { hall: (...args: Parameters<LandmarkKit['batches']['hall']>) => { halls.push(args); },
      add: (shape: BufferGeometry, material: string, x: number, y: number, z: number) =>
        geometry.push({ shape, material, x, y, z }) },
    block: (...args: Parameters<LandmarkKit['block']>) => { blocks.push(args); },
    pond: (...args: Parameters<LandmarkKit['pond']>) => { ponds.push(args); },
    tree: (...args: Parameters<LandmarkKit['tree']>) => trees.push(args),
    perimeter: (...args: Parameters<LandmarkKit['perimeter']>) => perimeters.push(args),
  } as unknown as LandmarkKit;
  createPalaces(kit);
  return { blocks, halls, ponds, geometry, perimeters, trees };
}

test('太液池后苑与龙池园路分处不同标高，路径与池岸树干不落入两池', () => {
  const { geometry, trees } = recordPalaces();
  const walks = geometry.filter(({ material }) => material === 'paving');
  assert.equal(walks.filter(({ z }) => z === DAMING_SHIFT_Z).length, 3);
  assert.equal(walks.filter(({ z }) => z === 0).length, 2);
  for (const [cx, cz, outline] of [
    [626, -1090 + DAMING_SHIFT_Z, TAIYE_OUTLINE],
    [750, -155, LONGCHI_OUTLINE],
  ] as const) {
    const ring = sampleOutline(outline);
    const inside = (worldX: number, worldZ: number) => {
      const x = worldX - cx;
      const z = worldZ - cz;
      return ring.reduce((hit, [ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
      }, false);
    };
    for (const { shape, x, z } of walks) {
      const points = shape.getAttribute('position');
      for (let i = 0; i < points.count; i++) {
        assert.ok(!inside(x + points.getX(i), z + points.getZ(i)), '园路进入池内');
      }
    }
    for (const [x, z] of trees) {
      // 蓬莱山是太液池中刻意留设的岛上植栽。
      if (cx === 626 && Math.abs(x - 628) <= 12 && Math.abs(z - cz) <= 12) continue;
      assert.ok(!inside(x, z), `树干 ${x},${z} 落入池内`);
    }
  }
});

test('两处宫苑用独立曲岸水面，池水不被完整地基盖住', () => {
  const { blocks, ponds, geometry } = recordPalaces();
  assert.equal(ponds.length, 0, '不得退回椭圆盘池塘');
  const allWater = geometry.filter((part) => ['water', 'taiyeWater'].includes(part.material));
  assert.equal(allWater.length, 3, '两池外新增一段龙首西支，不把水道当第三座池');
  const water = allWater.filter((part) => part.shape.userData.channel !== 'longshou');
  assert.equal(water.length, 2);
  assert.equal(geometry.filter((part) => part.material === 'earth').length, 4);
  for (const { x, y, z, shape } of water) {
    assert.ok(shape.getAttribute('position').count >= 100, '岸线需要曲线细分');
    const px = x > 700 ? x : x - 26;
    for (const [material, bx, by, bz, w, h, d] of blocks) {
      const covers = Math.abs(px - bx) < w / 2 && Math.abs(z - bz) < d / 2;
      if (covers) assert.ok(by + h / 2 < y, `${material} 地基挡住池面`);
    }
  }
  assert.ok(blocks.some(([material, x, y, z, w, h, d]) => material === 'earth'
    && Math.abs(600 - x) < w / 2 && Math.abs(-1147 + DAMING_SHIFT_Z - z) < d / 2 && y + h / 2 >= 10));
});

test('大明宫石砖图集沿世界尺度铺贴，两座朝院东墙均有实物通口', () => {
  const { geometry } = recordPalaces();
  for (const [courtZ, wallX] of [[-939, 586], [-1004, 578]]) {
    const gateZ = courtZ + 14 + DAMING_SHIFT_Z;
    for (const layer of ['damingPlaster', 'damingBrick']) {
      const eastWall = geometry.filter(({ material, x }) => material === layer && x === wallX);
      assert.equal(eastWall.length, 2);
      assert.ok(eastWall.every(({ shape, z }) => {
        shape.computeBoundingBox();
        return Math.abs(z - gateZ) >= shape.boundingBox!.max.z + 4.99;
      }));
    }
    assert.ok(geometry.some(({ material, x, z }) =>
      material === 'damingFlagstone' && x === 559.5 && z === gateZ));
  }
  for (const { shape } of geometry.filter(({ material }) => material === 'damingFlagstone' || material === 'damingBrick')) {
    const uv = shape.getAttribute('uv'), position = shape.getAttribute('position');
    const normal = shape.getAttribute('normal');
    const horizontal = Math.abs(normal.getX(0)) > 0.5 ? position.getZ.bind(position) : position.getX.bind(position);
    assert.ok(Math.abs((horizontal(1) - horizontal(0)) / 3.2 - (uv.getX(1) - uv.getX(0))) < 1e-4);
  }
});

test('丹凤门五条门道地面不被高台或实心门楼封堵', () => {
  const { blocks, geometry } = recordPalaces();
  assert.equal(DANFENG_LAYOUT.z, CITY.north);
  const south = geometry.filter(({ material, x, z }) =>
    material === 'damingPlaster' && z === CITY.north && Math.abs(x - DANFENG_LAYOUT.x) > 55);
  assert.equal(south.length, 2, '南宫墙与外郭北垣共线');
  for (const { shape, x } of south) {
    shape.computeBoundingBox();
    assert.equal(Math.abs(x - DANFENG_LAYOUT.x) - shape.boundingBox!.max.x, 54);
  }
  for (const px of [480, 500, 520, 540, 560]) {
    for (const [material, x, y, z, w, h, d] of blocks) {
      const inside = Math.abs(px - x) < w / 2 && Math.abs(DANFENG_LAYOUT.z - z) < d / 2
        && 3 > y - h / 2 && 3 < y + h / 2;
      assert.equal(inside, false, `${material} 封堵了 ${px} 门道`);
    }
  }
});

test('宫墙另有砌砖墙脚和有坡度的瓦帽，重复贴图不随长墙放大', () => {
  const { geometry } = recordPalaces();
  for (const x of [330, 710]) {
    const z = -962 + DAMING_SHIFT_Z;
    const foot = geometry.find((part) => part.material === 'damingBrick' && part.x === x && part.z === z);
    assert.equal(foot?.y, 0.95);
    const wall = geometry.find((part) => part.material === 'damingPlaster' && part.x === x && part.z === z)!;
    assert.ok(Math.max(...wall.shape.getAttribute('uv').array) - Math.min(...wall.shape.getAttribute('uv').array) > 20);
    const roof = geometry.find((part) => part.material === 'damingRoof' && part.x === x && part.z === z)!;
    roof.shape.computeBoundingBox();
    assert.ok(roof.shape.boundingBox!.max.y > 0.3);
  }
});

test('湖面与岸坡采用同向坐标、同密度采样，水面及岛顶法线朝上', () => {
  for (const outline of [TAIYE_OUTLINE, LONGCHI_OUTLINE]) {
    const lake = createLakeGeometry(outline).rotateX(-Math.PI / 2);
    const points = sampleOutline(outline);
    const outer = outline.map(([x, z]) => [x * 1.1, z * 1.1] as [number, number]);
    const shore = createShoreGeometry(outline, outer);
    assert.ok(shore.getAttribute('uv'));
    lake.computeBoundingBox();
    assert.ok(Math.abs(lake.boundingBox!.min.z - Math.min(...points.map((p) => p[1]))) < 0.01);
    const normals = lake.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) assert.ok(normals.getY(i) > 0.99);
  }
  const island = createIslandGeometry();
  const position = island.getAttribute('position'), normal = island.getAttribute('normal');
  let upward = 0;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getY(i) - 5.4) < 0.001 && normal.getY(i) > 0.99) upward++;
  }
  assert.ok(upward >= 14, '岛顶要有可见实体面');
});

test('含元主体十一间进深四间，与周匝十三间副阶分别构造', () => {
  assert.equal(HANYUAN_LAYOUT.coreX.length - 1, 11);
  assert.equal(HANYUAN_LAYOUT.depthBays, 4);
  assert.equal(HANYUAN_LAYOUT.outerX.length - 1, 13);
  assert.equal(HANYUAN_LAYOUT.outerZ.length - 1, 6);
  const parts = hanyuanPrototype();
  for (const key of ['dark', 'wall', 'hanyuanPaint']) {
    assert.ok(parts.some((part) => part.material === key && !part.detail));
  }
  const roofs = parts.filter((part) => part.material === 'hanyuanRoof');
  assert.equal(roofs.length, 2, '下檐是环形挑檐，不是第二座完整屋顶');
  for (const part of roofs) {
    const normals = part.geometry.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) assert.ok(normals.getY(i) > 0);
  }
  const count = (detail: boolean) => parts.filter((p) => !!p.detail === detail)
    .reduce((sum, { geometry }) => sum + (geometry.index?.count ?? geometry.getAttribute('position').count) / 3, 0);
  assert.ok(count(false) < 4200, '远景仍使用精简轮廓，含常驻的台阶与台面');
  assert.ok(count(true) > 0 && count(true) < 33000, '椽端、瓦当和铺作仅近处显示，且有独立面数预算');
});

test('含元翼阁有独立上下屋面，下檐避开上层阁身', () => {
  const wing = hanyuanWing('pavilion');
  assert.equal(hanyuanWing('pavilion'), wing);
  assert.ok(wing.some(({ material, detail }) => material === 'wood' && !detail), '上阁格扇后有内收的底板');
  assert.equal(wing.filter(({ material, detail }) => material === 'damingRoof' && detail).length, 2,
    '上下檐都有独立的近景瓦当');
  const skirt = wing.find(({ material }) => material === 'roof')!.geometry.getAttribute('position');
  for (let i = 0; i < skirt.count; i++) {
    assert.ok(Math.abs(skirt.getX(i)) >= 6.32 || Math.abs(skirt.getZ(i)) >= 2.76);
  }
});

test('同一挑臂模块可以做翼阁单层和正殿多层铺作，均从柱顶向檐挑出', () => {
  const wing = columnHead(.84, .51, 0, 1);
  const main = columnHead(.91, .32, Math.PI / 2, 2);
  assert.ok(main.arms.length > wing.arms.length && main.blocks.length > wing.blocks.length);
  for (const [head, outward] of [[wing, 'z'], [main, 'x']] as const) {
    head.arms[0].computeBoundingBox();
    const bounds = head.arms[0].boundingBox!;
    assert.ok(bounds.max[outward] > .8 && bounds.min[outward] < 0);
    assert.ok(bounds.min.y > .1 && bounds.max.y < .45);
    for (const geometry of [...head.arms, ...head.blocks]) geometry.dispose();
  }
});

test('格扇有真实进深，正殿与两翼复用同一开间几何', () => {
  const lattice = palaceBay('lattice');
  assert.equal(palaceBay('lattice'), lattice);
  const meshes = lattice.map(({ geometry }) => new Mesh(geometry));
  const depth = (x: number) => new Raycaster(new Vector3(x, .61, 2), new Vector3(0, 0, -1))
    .intersectObjects(meshes)[0].distance;
  assert.ok(depth(.04) - depth(.474) > .75, '射线穿过格棂间隙，命中内收的底板而非贴图窗');
  const rail = palaceBay('balustrade').map(({ geometry }) => new Mesh(geometry));
  assert.equal(new Raycaster(new Vector3(.09, .5, 2), new Vector3(0, 0, -1)).intersectObjects(rail).length, 0);
  const { geometry } = recordPalaces();
  const frames = geometry.filter(({ shape }) => shape === lattice[0].geometry);
  assert.equal(frames.filter(({ z }) => Math.abs(z - (-846.9 + DAMING_SHIFT_Z)) < .001).length, 7);
  const sampleFrames = geometry.filter(({ shape }) => shape === palaceBay('joinery')[0].geometry);
  assert.equal(sampleFrames.length, 1);
  assert.equal(sampleFrames[0].x, 520 + (HANYUAN_JOINERY_BAY - 5) * 7);
  assert.equal(sampleFrames[0].material, 'hanyuanPaint');
  assert.equal(hanyuanPrototype().filter(({ material }) => material === 'hanyuanWornPaint').length, 1);
  assert.equal(frames.filter(({ material }) => material === 'hanyuanPaint').length, 9,
    '只替换主殿格扇木作，翼阁保留原材质');
  assert.ok(frames.some(({ x }) => x < 420) && frames.some(({ x }) => x > 620));
  assert.ok(geometry.some(({ shape }) => shape === palaceBay('balustrade')[0].geometry));
});

test('含元殿前石板依实际尺度错缝铺贴，不把一个图案拉满台面', () => {
  const slabs = recordPalaces().geometry.filter(({ material }) => material === 'hanyuanSlabs');
  assert.equal(slabs.length, 1);
  const uv = slabs[0].shape.getAttribute('uv');
  const range = (get: (i: number) => number) => {
    const values = Array.from({ length: uv.count }, (_, i) => get(i));
    return Math.max(...values) - Math.min(...values);
  };
  assert.ok(Math.abs(range((i) => uv.getX(i)) - 126 / 6.4) < .001);
  assert.ok(Math.abs(range((i) => uv.getY(i)) - 72 / 7.2) < .001);
});

test('含元殿副阶石作样板只替换东侧三道踏步与两跨台沿', () => {
  const material = 'hanyuanDressedStone';
  const parts = hanyuanPrototype().filter((part) => part.material === material);
  assert.equal(parts.length, 1);
  assert.equal(recordPalaces().halls.flatMap(([hall]) => hall)
    .filter((part) => part.material === material).length, 1);
  const sample = new Mesh(parts[0].geometry);
  const height = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObject(sample)[0]?.point.y;
  assert.equal(height(-4.2, 4.6), undefined);
  assert.equal(height(5.7, 4.02), undefined);
  for (const [z, expected] of [[4.6, .12], [4.38, .24], [4.16, .36], [4.02, .36]]) {
    assert.ok(Math.abs(height(4.2, z)! - expected) < .001, `z=${z} 保留原标高`);
  }
  assert.ok(Math.abs(height(4.2, 4.716)! - .116) < .001, '前缘倒角改变实际踏步截面');
  assert.equal(height(3.72, 4.02), undefined, '压边石之间保留真实接缝');
});

test('含元保留两侧盘道，不再混用早期正南三条直阶', () => {
  const { blocks, geometry } = recordPalaces();
  assert.ok(HANYUAN_APPROACH.every(([x]) => x >= 58), '盘道位于中轴两侧');
  for (let i = 1; i < HANYUAN_APPROACH.length; i++) {
    const [ax, az] = HANYUAN_APPROACH[i - 1], [bx, bz] = HANYUAN_APPROACH[i];
    assert.ok(HANYUAN_APPROACH[i][2] >= HANYUAN_APPROACH[i - 1][2]);
    for (const side of [-1, 1]) {
      const { shape } = geometry.find(({ material, x, y, z }) => material === 'damingBrick'
        && y === 0 && x === 520 + side * (ax + bx) / 2 && z === -860 + DAMING_SHIFT_Z + (az + bz) / 2)!;
      shape.computeBoundingBox();
      assert.ok(Math.abs(shape.boundingBox!.min.z + shape.boundingBox!.max.z) < .001,
        '踏步实体应围绕该折道中心，不得偏离第一人称地面');
    }
  }
  for (const x of [500, 520, 540]) {
    for (const z of [-775, -780, -790, -801]) {
      assert.ok(terrainHeight(x, z + DAMING_SHIFT_Z) < 0.2, '门内前庭保持低平');
      assert.ok(!blocks.some(([, bx, y, bz, w, h, d]) => y + h / 2 > 0.3 && y - h / 2 < 1
        && Math.abs(x - bx) < w / 2 && Math.abs(z + DAMING_SHIFT_Z - bz) < d / 2),
      '前导空间不再有任何横贯主轴的提前登台');
    }
  }
});

test('原坡标高连续，道路沿坡且法线朝上', () => {
  assert.ok(terrainHeight(620, 315) > 8);
  assert.equal(terrainHeight(0, 630), 0);
  const road = ribbonGeometry([[0, 0], [30, 0], [60, 0]], 10, (x) => x * 0.02);
  const position = road.getAttribute('position'), normal = road.getAttribute('normal');
  assert.equal(position.count, 12);
  for (let i = 0; i < position.count; i++) {
    assert.ok(Math.abs(position.getY(i) - position.getX(i) * 0.02) < 0.00001);
    assert.ok(normal.getY(i) > 0.99);
  }
});
