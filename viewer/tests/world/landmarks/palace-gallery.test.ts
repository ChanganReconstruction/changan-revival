import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Raycaster, Vector3 } from 'three';
import { galleryElbowRoof, galleryGrid, placePalaceGallery } from '../../../src/world/landmarks/palace-gallery.ts';
import type { LandmarkKit } from '../../../src/world/landmarks/landmark-kit.ts';

test('廊长以开间数适配，不拉伸石础、柱身、铺作或瓦当；两端留开口', () => {
  type Placement = Parameters<LandmarkKit['batches']['add']>;
  const records: Placement[] = [];
  const kit = { batches: { add: (...args: Placement) => { records.push(args); } } } as LandmarkKit;
  const draw = (length: number) => {
    records.length = 0;
    placePalaceGallery(kit, 0, 0, length, 8.4, 16);
    return records.slice();
  };
  const short = draw(21), long = draw(41);
  const select = (all: Placement[], tint: string) => all.filter((item) => item[9] === tint);
  for (const tint of ['#b9a88f', '#c49982', '#c1997a', '#b7b8aa']) {
    const a = select(short, tint), b = select(long, tint);
    assert.ok(a.length > 0 && b.length > a.length);
    assert.ok([...a, ...b].every(([mesh, , , , , sx, sy, sz]) =>
      mesh === a[0][0] && sx === 1 && sy === 1 && sz === 1));
  }
  const grid = galleryGrid(41);
  assert.equal(select(long, '#c49982').length, grid.posts.length * 2);
  assert.ok(grid.pitch > 3.2 && grid.pitch < 4);
  assert.ok(long.filter((p) => p[9] === '#d1a288').every((p) =>
    Math.abs(p[2]) < 41 / 2 - grid.pitch));
  assert.ok(select(long, '#c1997a').every((p) => p[10]), '铺作只在近处提交');
  assert.ok(select(long, '#b7b8aa').every((p) => p[10]), '瓦当只在近处提交');
});

test('左右转角屋面向上、完整覆盖转角，与直廊同宽且同一坡线收口', () => {
  const depth = 8.4, a = depth / 2;
  const expected = (t: number) => 4.32 + .43 * (t <= .5 ? 3.5 - 3.2 * t : 3.8 * (1 - t));
  for (const mirror of [-1, 1]) {
    const roof = new Mesh(galleryElbowRoof(depth, mirror));
    const hit = (x: number, z: number) => {
      const [point] = new Raycaster(new Vector3(mirror * x, 8, z), new Vector3(0, -1, 0))
        .intersectObject(roof);
      assert.ok(point, `屋面有缝 (${x},${z})`);
      return point.point.y;
    };
    for (const t of [-.97, -.70, -.33, .06, .27, .55, .93]) {
      assert.ok(Math.abs(hit(-a + .001, t * a) - expected(Math.abs(t))) < .001);
      assert.ok(Math.abs(hit(t * a, a - .001) - expected(Math.abs(t))) < .001);
      for (const u of [-.91, -.61, -.47, .03, .4, .8]) hit(t * a, u * a);
    }
    assert.ok(hit(-.62 * a, .32 * a) > hit(-.62 * a, .62 * a), '内侧谷线低于相邻坡面');
    assert.ok(hit(.62 * a, -.32 * a) < hit(.62 * a, -.62 * a) + .001, '外侧脊线不陷入两坡');
  }
});
