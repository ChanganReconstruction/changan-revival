import assert from 'node:assert/strict';
import test from 'node:test';
import { makeWards, VIEWS } from '../../../src/world/layout/layout.ts';
import { PINGKANG_LANE, PINGKANG_SITES, PINGKANG_STREET, PINGKANG_WARD,
  planPingkang } from '../../../src/world/wards/pingkang-plan.ts';

type Rect = ReturnType<typeof planPingkang>['roads'][number];
const overlaps = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 1e-8
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 1e-8;
const contains = (rect: Rect, x: number, z: number) =>
  Math.abs(rect.x - x) <= rect.width / 2 && Math.abs(rect.z - z) <= rect.depth / 2;

test('平康坊两版使用相同院落清单，仅重排样板排屋并接通成组版支巷', () => {
  const linear = planPingkang('linear');
  const grouped = planPingkang('grouped');
  assert.deepEqual(grouped.courts.map(({ x: _, ...court }) => court),
    linear.courts.map(({ x: _, ...court }) => court));
  assert.deepEqual(grouped.courts.filter((court) => !court.sample),
    linear.courts.filter((court) => !court.sample));
  assert.ok(grouped.roads.some((road) => contains(road, PINGKANG_LANE, 8.65)));
  assert.ok(!linear.roads.some((road) => contains(road, PINGKANG_LANE, 8.65)));
  assert.ok(grouped.courts.length > 40);
});

test('平康坊院地不侵占街巷、其他院地或坊墙，南门与东转街相接', () => {
  const ward = makeWards().find(({ id }) => id === PINGKANG_WARD)!;
  for (const look of ['linear', 'grouped'] as const) {
    const { roads, courts } = planPingkang(look);
    const parcels = [...courts, ...Object.values(PINGKANG_SITES)];
    for (const [index, parcel] of parcels.entries()) {
      assert.ok(Math.abs(parcel.x) + parcel.width / 2 < ward.width / 2);
      assert.ok(Math.abs(parcel.z) + parcel.depth / 2 < ward.depth / 2);
      assert.ok(roads.every((road) => !overlaps(road, parcel)));
      assert.ok(parcels.slice(index + 1).every((other) => !overlaps(parcel, other)));
    }
    assert.ok(roads.some((road) => contains(road, 0, ward.depth / 2)
      && contains(road, 3, PINGKANG_STREET)));
    assert.ok(roads.some((road) => contains(road, 3, PINGKANG_STREET)
      && contains(road, 25, PINGKANG_STREET)));
    assert.ok(VIEWS.pingkangGate.eyeLevel && VIEWS.pingkangLane.eyeLevel);
  }
  const { abbey, temple, manor } = PINGKANG_SITES;
  assert.ok(abbey.x < 0 && abbey.z > 0 && temple.x > 0 && manor.x > temple.x && manor.z > 0);
});

test('普通里巷由疏密不同的院组构成，不沿等宽等距的排屋网格重复', () => {
  const { courts } = planPingkang('grouped');
  assert.deepEqual(new Set(courts.map(({ form }) => form)),
    new Set(['small', 'twin', 'enclosed', 'garden']));
  const row = courts.filter(({ x, z }) => x > 0 && z < -34).sort((a, b) => a.x - b.x);
  assert.ok(row.some(({ width, form }) => width > 10 && form === 'enclosed'));
  assert.ok(new Set(row.map(({ z }) => z)).size > 2);
  const gaps = row.slice(1).map((court, i) => court.x - row[i]!.x - (court.width + row[i]!.width) / 2);
  assert.ok(Math.min(...gaps) < 0.6 && Math.max(...gaps) > 1.7);
});
