import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courtWalkGuide, PENGLAI_STOPS, stepOnWalkway, walkArea, walkHeight, WALK_ENTRIES,
  WALK_SPAWN, WALK_STOPS } from '../../../src/world/landmarks/hanyuan-walk.ts';

test('含元殿步行路线从前庭沿东侧折道连续到平台，也能原路返回', () => {
  const route = [WALK_SPAWN, ...WALK_STOPS];
  for (const path of [route, [...route].reverse()]) {
    let point = path[0];
    let height = walkHeight(point)!;
    assert.ok(Number.isFinite(height));
    for (const target of path.slice(1)) {
      const from = point;
      const steps = Math.ceil(Math.hypot(target.x - from.x, target.z - from.z) / 0.2);
      for (let i = 1; i <= steps; i++) {
        const x = from.x + (target.x - from.x) * i / steps;
        const z = from.z + (target.z - from.z) * i / steps;
        point = stepOnWalkway(point, x - point.x, z - point.z);
        assert.ok(Math.hypot(point.x - x, point.z - z) < 1e-6);
        const next = walkHeight(point)!;
        assert.ok(Math.abs(next - height) < 0.25, `${height} → ${next}`);
        height = next;
      }
    }
  }
  assert.ok(walkHeight(WALK_SPAWN)! < 0.2);
  assert.ok(walkHeight(WALK_STOPS.at(-1)!)! > 16);
});

test('不能直穿台基或殿身、越出宫墙、跨过折道护边或涉入太液池', () => {
  const courtyard = stepOnWalkway(WALK_SPAWN, 0, -150);
  assert.ok(courtyard.z > 52 && courtyard.z < 52.3);
  assert.ok(stepOnWalkway(WALK_SPAWN, -200, 0).x >= -53.5);
  assert.ok(stepOnWalkway(WALK_SPAWN, 0, 100).z <= 164);
  assert.equal(walkHeight({ x: 10, z: 116 }), undefined);
  const hall = stepOnWalkway({ x: 0, z: 35 }, 0, -60);
  assert.ok(hall.z > 24.9 && hall.z < 25.15);
  assert.ok(stepOnWalkway({ x: 0, z: 35 }, 0, 80).z < 39.3, '台面正栏挡住步行，折道出口仍开放');
  assert.ok(stepOnWalkway({ x: 104, z: 69 }, -50, 0).x > 101.8);
  assert.ok(stepOnWalkway({ x: 17, z: -236 }, 100, 0).x < 26);
  assert.ok(stepOnWalkway({ x: 60, z: -232 }, 0, 20).z < -229.5, '不能翻越桥栏');
  assert.ok(stepOnWalkway(PENGLAI_STOPS[1], 10, 0).x < 114, '岛亭东侧有护栏');
});

test('从丹凤门步行可达前朝、麟德殿、太液池和蓬莱亭，并能走回池岸', () => {
  function verify(start: { x: number; z: number }, positions: readonly (readonly [number, number])[]) {
    let point = start;
    for (const [x, z] of positions) {
      point = stepOnWalkway(point, x - point.x, z - point.z);
      assert.ok(Math.hypot(point.x - x, point.z - z) < 1e-6, `${x},${z} 实际 ${JSON.stringify(point)}`);
    }
    return point;
  }
  const court = verify(WALK_SPAWN, [[0, 86]]);
  const north = verify(court, [[-166, 86], [-166, 49], [-176, 49], [-176, -30], [-86, -30]]);
  assert.equal(walkArea(verify(north, [[-86, -40], [-118, -40], [-118, -48.5]])), '麟德殿');
  const fore = verify(court, [[166, 86], [166, 49], [166, -54], [0, -54], [0, -60]]);
  assert.equal(walkArea(fore), '宣政殿外院');
  assert.match(courtWalkGuide(fore)!.hint, /东侧门/);
  assert.equal(walkHeight({ x: 66, z: -70 }), undefined, '侧门外仍是实墙');
  const rear = verify(fore, [[0, -65], [79, -65], [79, -108], [0, -108], [0, -125]]);
  assert.equal(walkArea(rear), '紫宸殿外院');
  assert.match(courtWalkGuide(rear)!.hint, /东侧门/);
  const pond = verify(rear, [[0, -130], [79, -130], [79, -172], [17, -172], [17, -232]]);
  assert.equal(walkArea(pond), '太液池与后苑');
  const island = verify(pond, PENGLAI_STOPS.map(({ x, z }) => [x, z]));
  assert.equal(walkArea(island), '蓬莱亭');
  assert.ok(walkHeight(island)! > 16);
  assert.equal(walkArea(verify(island, [[17, -232]])), '太液池与后苑');
  assert.ok(Object.values(WALK_ENTRIES).every((point) => walkHeight(point) !== undefined));
});
