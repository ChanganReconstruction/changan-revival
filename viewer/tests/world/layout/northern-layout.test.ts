import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { districtFor } from '../../../src/world/wards/districts.ts';
import { officePrototype } from '../../../src/world/architecture/prototypes/office.ts';
import { paintedPalacePrototype, palacePrototype } from '../../../src/world/architecture/prototypes/royal.ts';
import { createImperialCity, createNorthernQuarters, type TaijiLook } from '../../../src/world/city/imperial-city.ts';
import type { LandmarkKit } from '../../../src/world/landmarks/landmark-kit.ts';
import { taijiMainDoubleEaves, type TaijiBlocks } from '../../../src/world/landmarks/taiji-mass.ts';
import { makeSceneLabels } from '../../../src/world/landmarks/landmark-labels.ts';
import { CITY, makeWards } from '../../../src/world/layout/layout.ts';
import {
  DAMING_WALL, DANFENG_AVENUE, FANGLIN_X, IMPERIAL, KAIYUAN_STREET_Z, NORTHERN_CONNECTORS,
  NORTHERN_SITES, NORTHERN_WARDS, PALACE_CROSS_STREET, TAIJI, northernLot,
} from '../../../src/world/layout/northern-layout.ts';

const wards = makeWards();
const northwestern = (column: string) =>
  NORTHERN_WARDS.filter(({ id }) => id.startsWith(`nw-${column}-`)).sort((a, b) => a.z - b.z);

test('太极宫体量样板独立切换，主殿居中，门下贯通且前庭留空', () => {
  function collect(look: TaijiLook, grayRoofs = false, taijiBlocks?: TaijiBlocks, doubleEaves = false) {
    const blocks: Parameters<LandmarkKit['block']>[] = [];
    const forms: Parameters<LandmarkKit['batches']['add']>[] = [];
    const trees: Parameters<LandmarkKit['tree']>[] = [];
    createImperialCity({
      block: (...args) => { blocks.push(args); },
      batches: { hall() {}, add: (...args) => { forms.push(args); } },
      prototypes: { gable: [], hip: [], hipgable: [], pavilion: [], tower: [] },
      perimeter() {}, tree: (...args) => { trees.push(args); }, pond() {},
    }, look, grayRoofs, taijiBlocks, doubleEaves);
    return { blocks, forms, trees };
  }
  const base = collect('base'), mass = collect('mass');
  const outside = ({ blocks }: typeof base) => blocks.filter(([, , , z]) => z >= PALACE_CROSS_STREET);
  assert.deepEqual(outside(base), outside(mass));
  assert.equal(mass.trees.length, base.trees.length);
  assert.ok(!base.forms.some(([, material]) => material === 'taijiMass'));
  const roofs = mass.forms.filter(([geometry, , , , , w]) => !geometry.index && w! > 8);
  const hall = roofs.find(([, , x, , z]) => x === 0 && z === -650);
  assert.ok(hall && hall[5]! > 110);
  assert.ok(roofs.every((part) => part === hall || part[5]! < hall[5]!));
  const structures = mass.blocks.filter(([material]) => material === 'taijiMass');
  assert.ok(!structures.some(([, x, y, z, w, h, d]) =>
    Math.abs(x) < w / 2 && y - h / 2 < 5 && Math.abs(z - TAIJI.south) < d / 2));
  assert.ok(!structures.some(([, x, , z, w, , d]) =>
    Math.abs(x) < w / 2 && Math.abs(z + 601) < d / 2));
  const dense = collect('dense');
  assert.deepEqual(outside(mass), outside(dense));
  assert.deepEqual(dense.trees, mass.trees);
  assert.deepEqual(dense.forms.slice(0, mass.forms.length), mass.forms);
  const added = dense.forms.slice(mass.forms.length);
  const addedRoofs = added.filter(([, , , , , w]) => w! > 8);
  assert.equal(addedRoofs.length, 32);
  for (const [, , x, , z, w, , d, angle] of addedRoofs) {
    const [halfW, halfD] = angle ? [d! / 2, w! / 2] : [w! / 2, d! / 2];
    assert.ok(Math.abs(x) - halfW >= 45 || z + halfD <= -610 || z - halfD >= -586);
  }

  const mosaic = collect('mosaic');
  assert.deepEqual(outside(dense), outside(mosaic));
  assert.deepEqual(dense.trees, mosaic.trees);
  const palaceRoofs = mosaic.forms.filter(([geometry, material]) =>
    material === 'taijiMass' && geometry.type !== 'IcosahedronGeometry');
  const crowns = mosaic.forms.filter(([geometry, material]) =>
    material === 'taijiMass' && geometry.type === 'IcosahedronGeometry');
  assert.ok(palaceRoofs.length >= 145 && palaceRoofs.length <= 170);
  assert.ok(crowns.filter(([, , , , z]) => z < TAIJI.north).length >= 200);
  assert.ok(crowns.filter(([, , , , z]) => z > TAIJI.north && z < -768).length > 100);
  const front = ({ blocks, forms }: typeof base) => [
    blocks.filter(([, x, , z]) => Math.abs(x) <= 82 && z >= -680 && z <= TAIJI.south),
    forms.filter(([, , x, , z]) => Math.abs(x) <= 82 && z >= -680 && z <= TAIJI.south),
  ];
  assert.deepEqual(front(mosaic), front(dense));

  const gray = collect('mosaic', true);
  assert.deepEqual(gray.trees, mosaic.trees);
  assert.deepEqual(gray.forms.map((part) => part.slice(0, 9)), mosaic.forms.map((part) => part.slice(0, 9)));
  assert.deepEqual(gray.forms.filter((part, i) => part[9] !== mosaic.forms[i]![9]).length, palaceRoofs.length);
  assert.deepEqual(gray.blocks.map((part) => part.slice(0, 8)), mosaic.blocks.map((part) => part.slice(0, 8)));
  const recoloredBlocks = gray.blocks.filter((part, i) => part[8] !== mosaic.blocks[i]![8]);
  assert.equal(recoloredBlocks.length, 3);
  assert.ok(recoloredBlocks.every(([material, , , , , height, depth]) =>
    material === 'taijiMass' && height === 0.44 && depth === 0.54));

  const court = collect('mosaic', true, 'court');
  const palette = collect('mosaic', true, 'palette');
  const both = collect('mosaic', true, 'both');
  const paving = ([material, x, y, z]: (typeof gray.blocks)[number]) =>
    material === 'taijiMassGround' && x === 0 && y === 0.28 && z >= -627;
  const geometry = (blocks: typeof gray.blocks) => blocks.map((part) => part.slice(0, 8));
  assert.deepEqual(court.forms, gray.forms);
  assert.deepEqual(court.blocks.filter((part) => !paving(part)), gray.blocks.filter((part) => !paving(part)));
  assert.deepEqual(court.blocks.filter(paving).map(([, , , z, w, , d]) => [z, w, d]),
    [[-606, 144, 42], [-578, 15, 14]]);
  assert.deepEqual(geometry(palette.blocks), geometry(gray.blocks));
  assert.deepEqual(palette.forms.map((part) => part.slice(0, 9)), gray.forms.map((part) => part.slice(0, 9)));
  assert.notDeepEqual(palette.forms, gray.forms);
  assert.deepEqual(palette.forms.filter(([, , , , z]) => z < TAIJI.north),
    gray.forms.filter(([, , , , z]) => z < TAIJI.north));
  assert.deepEqual(both.forms, palette.forms);
  assert.deepEqual(both.blocks.filter(paving), court.blocks.filter(paving));
  assert.deepEqual(both.blocks.filter((part) => !paving(part)), palette.blocks.filter((part) => !paving(part)));
  assert.deepEqual(both.trees, gray.trees);
  assert.deepEqual(collect('dense', false, 'both'), dense);

  const double = collect('mosaic', true, undefined, true);
  assert.deepEqual(collect('mosaic', true, 'both', true), double);
  assert.deepEqual(collect('dense', false, undefined, true), dense);
  const onHall = ([, , x, , z]: (typeof gray.forms)[number]) => x === 0 && z === -650;
  assert.deepEqual(double.forms.filter((part) => !onHall(part)), gray.forms.filter((part) => !onHall(part)));
  assert.deepEqual(double.blocks.filter(([material, , , z]) => material !== 'taijiMass' || Math.abs(z + 650) > 22),
    gray.blocks.filter(([material, , , z]) => material !== 'taijiMass' || Math.abs(z + 650) > 22));
  const [original] = gray.forms.filter(onHall);
  const [lower, upper] = double.forms.filter(onHall);
  assert.ok(original && lower && upper);
  assert.equal(double.forms.length, gray.forms.length + 1);
  assert.equal(lower[5], original[5]! * 1.06);
  assert.equal(upper[5], original[5]! * 0.85);
  assert.equal(lower[7], original[7]);
  assert.ok(upper[5]! >= lower[5]! * 0.79 && upper[5]! <= lower[5]! * 0.82);
  assert.ok(upper[7]! < lower[7]! * 0.75);
  const visibleBand = upper[3] - lower[3] - lower[6]!;
  assert.ok(visibleBand >= 3.5 && visibleBand <= 4.5);
  assert.ok(upper[6]! < original[6]!);
  const extraRidgeHeight = upper[3] + upper[6]! - original[3] - original[6]!;
  assert.ok(extraRidgeHeight >= 3 && extraRidgeHeight <= 4);
  assert.equal(upper[9], original[9]);
  assert.equal(lower[9], original[9]);
  assert.deepEqual(double.trees, gray.trees);

  for (const expanded of [false, true]) {
    const baseline = expanded ? double : gray;
    const accent = collect('mosaic', true, 'accent', expanded);
    assert.deepEqual(accent.forms, baseline.forms);
    assert.deepEqual(accent.trees, baseline.trees);
    assert.deepEqual(geometry(accent.blocks), geometry(baseline.blocks));
    const colored = accent.blocks.filter((part, i) => part[8] !== baseline.blocks[i]![8]);
    assert.equal(colored.length, expanded ? 20 : 19);
    assert.ok(colored.every(([material, , , z, , , , , tint]) =>
      material === 'taijiMass' && Math.abs(z + 650) < 22 && tint === '#975842'));
  }
  const defaultHall = collect('mosaic', true, 'accent', true);
  const previewRoof = taijiMainDoubleEaves();
  const floor = 0.14 + 5.7;
  assert.equal(previewRoof.parts.length, 6);
  for (const { geometry, tint, y, width, height, depth } of previewRoof.parts) {
    if (geometry) {
      assert.ok(defaultHall.forms.some(([shape, material, x, py, z, w, h, d, , color]) =>
        shape === geometry && material === 'taijiMass' && x === 0 && z === -650
        && py === floor + y && w === width && h === height && d === depth && color === tint));
    } else {
      assert.ok(defaultHall.blocks.some(([material, x, py, z, w, h, d, , color]) =>
        material === 'taijiMass' && x === 0 && z === -650 && py === floor + y
        && w === width && h === height && d === depth && color === tint));
    }
  }
  assert.deepEqual(collect('dense', false, 'accent'), dense);
});

test('西北坊序由东向西排列，丹凤门前两列分列街道东西', () => {
  const [inner, middle, outer] = ['inner', 'middle', 'outer'].map(northwestern);
  assert.deepEqual(inner!.map(({ name }) => name), ['修德坊', '辅兴坊', '颁政坊', '布政坊']);
  assert.deepEqual(middle!.map(({ name }) => name), ['安定坊', '休祥坊', '金城坊', '醴泉坊']);
  assert.deepEqual(outer!.map(({ name }) => name), ['修真坊', '普宁坊', '义宁坊', '居德坊']);
  assert.ok(outer![0]!.x < middle![0]!.x && middle![0]!.x < inner![0]!.x);
  assert.ok(inner![0]!.x + inner![0]!.width / 2 < FANGLIN_X && FANGLIN_X < TAIJI.west);
  for (const [west, east, out] of [['光宅坊', '翊善坊', '延政坊'], ['永昌坊', '来庭坊', '太宁坊']]) {
    const [a, b, c] = [west, east, out].map((name) => NORTHERN_WARDS.find((ward) => ward.name === name)!);
    assert.equal(a!.z, b!.z);
    assert.equal(b!.z, c!.z);
    assert.ok(a!.x < DANFENG_AVENUE.x && DANFENG_AVENUE.x < b!.x && b!.x < c!.x);
  }
  assert.ok(NORTHERN_WARDS.find(({ name }) => name === '光宅坊')!.z
    < NORTHERN_WARDS.find(({ name }) => name === '永昌坊')!.z);
});

test('北部坊块不重叠或侵占街道、宫墙，旧坊网不重复挂名', () => {
  const avenue = {
    x: DANFENG_AVENUE.x, width: DANFENG_AVENUE.width,
    z: (DANFENG_AVENUE.north + DANFENG_AVENUE.south) / 2,
    depth: DANFENG_AVENUE.south - DANFENG_AVENUE.north,
  };
  const names = new Set(wards.map((ward) => districtFor(ward).name));
  const labels = makeSceneLabels(wards);
  for (const [i, ward] of NORTHERN_WARDS.entries()) {
    assert.ok(ward.x - ward.width / 2 > CITY.west && ward.x + ward.width / 2 < CITY.east, ward.id);
    assert.ok(ward.z - ward.depth / 2 > CITY.north && ward.z + ward.depth / 2 < -260, ward.id);
    assert.ok(ward.x + ward.width / 2 < TAIJI.west || ward.x - ward.width / 2 > TAIJI.east, ward.id);
    for (const other of [...NORTHERN_WARDS.slice(i + 1), ...wards, avenue]) {
      assert.ok(Math.abs(ward.x - other.x) >= (ward.width + other.width) / 2
        || Math.abs(ward.z - other.z) >= (ward.depth + other.depth) / 2, ward.id);
    }
    assert.ok(!names.has(ward.name), ward.name);
    assert.equal(labels.find(({ id }) => id === ward.id)?.name, ward.name || undefined);
    if (ward.name) names.add(ward.name);
  }
  assert.equal(wards.length, 108);
  assert.ok(!labels.some(({ name }) => /禁苑|仓场/.test(name)));
});

test('宫皇中间留横街；丹凤门大街在外郭北垣上对准宫门', () => {
  assert.equal(TAIJI.north, CITY.north);
  assert.equal(DANFENG_AVENUE.north, CITY.north);
  assert.equal(DAMING_WALL.south, CITY.north);
  assert.equal(DANFENG_AVENUE.x, (DAMING_WALL.west + DAMING_WALL.east) / 2);
  assert.ok(TAIJI.south < PALACE_CROSS_STREET && PALACE_CROSS_STREET < IMPERIAL.north);
  assert.ok(TAIJI.west < TAIJI.westPartition && TAIJI.eastPartition < TAIJI.east);
  const blocks: Parameters<LandmarkKit['block']>[] = [];
  const kit: LandmarkKit = {
    block: (...args) => { blocks.push(args); },
    batches: { hall() {}, add() {} },
    prototypes: { gable: [], hip: [], hipgable: [], pavilion: [], tower: [] },
    perimeter() {}, tree() {}, pond() {},
  };
  createImperialCity(kit);
  assert.ok(blocks.some(([m, , , z]) => m === 'road' && z === PALACE_CROSS_STREET));
  assert.ok(!blocks.some(([m, , , z, , , d]) => m === 'vermilion'
    && z - d / 2 < PALACE_CROSS_STREET && z + d / 2 > PALACE_CROSS_STREET));
  blocks.length = 0;
  const connectors: [number, number][][] = [];
  createNorthernQuarters(kit, (points) => connectors.push(points));
  assert.ok(blocks.some(([m, x, , z, w, , d]) => m === 'road' && x === DANFENG_AVENUE.x
    && w === DANFENG_AVENUE.width && z - d / 2 === CITY.north && z + d / 2 === DANFENG_AVENUE.south));
  assert.ok(!blocks.some(([m, , , z, w, , d]) => m === 'road'
    && w === DANFENG_AVENUE.width && z + d / 2 > DANFENG_AVENUE.south));
  assert.ok(blocks.some(([m, x, , z, w]) => m === 'road'
    && z === KAIYUAN_STREET_Z && x - w / 2 === CITY.west));
  assert.deepEqual(connectors.map((points) => [points[0], points.at(-1)]),
    NORTHERN_CONNECTORS.map(([northX, regularX]) => [[northX, -285], [regularX, -269]]));
});

test('有据寺院落在所记坊内方位，标注与展示院原型共用坐标', () => {
  const labels = makeSceneLabels(wards);
  for (const site of NORTHERN_SITES) {
    const ward = NORTHERN_WARDS.find(({ id }) => id === site.ward)!;
    const lot = northernLot(ward, site.side, site.column, site.half);
    const label = labels.find(({ id }) => id === site.id)!;
    assert.equal(label.x, lot.x);
    assert.equal(label.z, lot.z - 10);
    assert.ok(Math.abs(site.side) === 1 && Math.sign(lot.x - ward.x) === site.side);
    assert.ok(lot.z < ward.z && lot.z - 21 > ward.z - ward.depth / 2);
    assert.match(label.name, /意象/);
  }
});

test('太极宫保留独大的正殿，皇城则以沿横街的低檐署院为主', () => {
  const halls: Parameters<LandmarkKit['batches']['hall']>[] = [];
  const kit: LandmarkKit = {
    block() {}, perimeter() {}, tree() {}, pond() {},
    batches: { hall: (...args) => { halls.push(args); }, add() {} },
    prototypes: { gable: [], hip: [], hipgable: [], pavilion: [], tower: [] },
  };
  createImperialCity(kit);
  const hall = halls.find(([, x, z]) => x === 0 && z === -650)!;
  const east = halls.find(([, x, z]) => x === 181 && z === -662)!;
  assert.equal(hall[0], palacePrototype('state-hall'));
  assert.equal(east[0], palacePrototype('east-hall'));
  assert.ok(hall[3]! > east[3]! && hall[5]! > east[5]!);
  assert.ok(halls.some(([prototype, x, z]) => prototype === palacePrototype('gate')
    && x === east[1] && z > east[2]));
  const offices = halls.filter(([prototype]) => prototype === officePrototype('hall'));
  assert.equal(offices.length, 12);
  for (const [, , z, width = 0, , height = 1] of offices) {
    assert.ok(z > IMPERIAL.north && z < IMPERIAL.south);
    assert.ok((hall[3] ?? 0) > width * 2 && (hall[5] ?? 0) > height * 2);
    assert.ok(east[3]! > width * 1.5 && east[5]! > height * 1.8);
  }
  const labels = makeSceneLabels(wards);
  assert.ok(labels.some(({ id, x, z }) => id === 'east-palace' && x === east[1] && z === east[2]));
});

test('宫门实心门墩分列两侧，中路在地面高度可贯通', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const meshes = palacePrototype('gate').map(({ geometry }) => new Mesh(geometry, material));
  const cross = (x: number) => new Raycaster(new Vector3(x, 1, 9), new Vector3(0, 0, -1))
    .intersectObjects(meshes).length;
  assert.equal(cross(0), 0);
  assert.ok(cross(-5) > 0 && cross(5) > 0);
  material.dispose();
});

test('太极宫后殿、寝院和偏殿用三种轮廓，但立面只提交十二个三角面', () => {
  const halls: Parameters<LandmarkKit['batches']['hall']>[] = [];
  createImperialCity({
    block() {}, perimeter() {}, tree() {}, pond() {},
    batches: { hall: (...args) => { halls.push(args); }, add() {} },
    prototypes: { gable: [], hip: [], hipgable: [], pavilion: [], tower: [] },
  });
  const expectation = [
    ['audience', 'taiji-inner-hall'], ['residence', 'taiji-residence'], ['side', null],
  ] as const;
  const labels = makeSceneLabels(wards);
  const roofCounts = new Set<number>();
  for (const [form, id] of expectation) {
    const parts = paintedPalacePrototype(form);
    assert.equal(paintedPalacePrototype(form), parts, '同形制重复使用同一批次原型');
    assert.equal(parts.length, 3, '只有台基、墙体、屋顶');
    const facade = parts.find(({ material }) => material === 'palaceFacade')!.geometry;
    assert.equal(facade.index!.count, 36);
    roofCounts.add(parts.find(({ material }) => material === 'roof')!.geometry
      .getAttribute('position').count);
    if (id) {
      const label = labels.find((item) => item.id === id)!;
      assert.ok(halls.some(([prototype, x, z]) => prototype === parts && x === label.x && z === label.z));
    }
  }
  assert.ok(roofCounts.size >= 2, '屋顶不只缩放一种形制');
});
