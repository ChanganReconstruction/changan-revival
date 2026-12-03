import assert from 'node:assert/strict';
import test from 'node:test';
import type { BufferGeometry } from 'three';
import { damingLightWeight } from '../../src/render/palace-light.ts';
import { damingContact } from '../../src/world/landmarks/daming-surfaces.ts';
import type { LandmarkKit } from '../../src/world/landmarks/landmark-kit.ts';
import { DAMING_WALL } from '../../src/world/layout/northern-layout.ts';

test('大明宫近景减弱补光，在宫墙附近和远眺距离平滑回到原光照', () => {
  const z = (DAMING_WALL.north + DAMING_WALL.south) / 2;
  assert.equal(damingLightWeight(520, z, 120), 1);
  assert.equal(damingLightWeight(520, z, 560), 0);
  assert.equal(damingLightWeight(0, z, 120), 0);
  const edge = damingLightWeight(DAMING_WALL.east, z, 120);
  assert.ok(edge > 0 && edge < 1);
  assert.ok(damingLightWeight(520, z, 450) < damingLightWeight(520, z, 360));
});

test('台基接触阴影朝上、由内向外消退，且不覆盖台基整块表面', () => {
  let geometry: BufferGeometry | undefined;
  const kit: { batches: Pick<LandmarkKit['batches'], 'add'> } = { batches: { add(mesh, material) {
    assert.equal(material, 'damingContact');
    geometry = mesh;
  } } };
  damingContact(kit as LandmarkKit, 520, -860, 40, 22, 10.4, 2, .35);
  assert.ok(geometry);
  const color = geometry.getAttribute('color'), normal = geometry.getAttribute('normal');
  assert.equal(color.itemSize, 4);
  assert.ok(Math.abs(color.getW(0) - .35) < 1e-6);
  assert.equal(color.getW(8), 0);
  assert.ok(normal.getY(0) > .999);
  assert.equal(geometry.index?.count, 48);
});
