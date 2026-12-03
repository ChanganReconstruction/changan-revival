import assert from 'node:assert/strict';
import test from 'node:test';
import { activityHeight, activityPose, activityPresent, makeActivityActors, makeActivityRoutes,
  type ActivityPose } from '../../../src/world/city/activity.ts';
import { makeWards } from '../../../src/world/layout/layout.ts';
import { mingdeDoorCenters } from '../../../src/world/landmarks/mingde-gate.ts';
import { DANFENG_LAYOUT } from '../../../src/world/landmarks/danfeng-gate.ts';
import { sampleOutline } from '../../../src/world/water/waterscape.ts';
import { QUJIANG_OUTLINE } from '../../../src/world/water/water-layout.ts';
import { inletMouthCut } from '../../../src/world/water/qujiang-inlet.ts';

const routes = makeActivityRoutes(makeWards());
const actors = makeActivityActors(routes);
const find = (id: string) => routes.find((route) => route.id === id)!;

test('行旅覆盖全城街网、南北城门、两市、宫院和曲江', () => {
  assert.equal(new Set(routes.map(({ id }) => id)).size, routes.length);
  assert.equal(routes.filter(({ id }) => id.startsWith('side-gate')).length, 6);
  assert(routes.filter(({ id }) => id.startsWith('ward-')).length >= 60);
  assert.deepEqual(new Set(routes.map(({ kind }) => kind)),
    new Set(['walker', 'porter', 'guard', 'pack', 'cart', 'boat']));
  assert(actors.length > 3500 && actors.length < 4200);
  for (const side of [-1, 1]) {
    assert(find(`market-lane-${side}-20`).count >= 80);
    assert(find(`zhuque-foot-${side}`).count >= 100);
    assert.equal(find(`zhuque-goods-${side}`).count, 7);
    assert(find(`market-shops-${side}-32.3`).pause > 5);
  }
  assert.equal(find('mingde-foot').points[0]![0], mingdeDoorCenters()[1]);
  assert(DANFENG_LAYOUT.doorCenters.some((x) =>
    x + DANFENG_LAYOUT.x === find('danfeng-passage-1').points[0]![0]));
  assert.equal(find('daming-rear-garden').surface, 'palace');
});

test('昼夜按区调整密度，夜间停市、停船，丹凤门仍有人值守', () => {
  const count = (hour: 'day' | 'night' | 'dawn') => actors.filter((actor) => activityPresent(actor, hour)).length;
  assert(count('day') > count('dawn') && count('dawn') > count('night'));
  assert(count('night') >= 60 && count('night') <= 120);
  assert(actors.filter((actor) => actor.route.id.startsWith('market') || actor.route.kind === 'boat')
    .every((actor) => !activityPresent(actor, 'night')));
  assert.equal(actors.filter((actor) => actor.route.id.startsWith('danfeng-watch') &&
    activityPresent(actor, 'night')).length, 2);
});

test('往返沿同一路径连续运动，市场端点真实停留，守门人不移动', () => {
  const route = find('market-shops-1-32.3');
  const actor = { ...actors.find((a) => a.route === route)!, phase: 0, speed: 2, lateral: 0, pause: route.pause };
  const pose: ActivityPose = { x: 0, z: 0, angle: 0, stride: 0, distance: 0, stopped: false };
  const travel = route.length / actor.speed;
  activityPose(actor, travel / 2, pose);
  assert(!pose.stopped);
  activityPose(actor, travel + 1, pose);
  assert(pose.stopped && pose.stride === 0);
  assert.deepEqual([pose.x, pose.z], route.points.at(-1));
  activityPose(actor, travel + route.pause + 0.05, pose);
  assert(!pose.stopped && Math.abs(pose.x - route.points.at(-1)![0]) < 0.11);
  activityPose(actor, (travel + route.pause) * 2 + 0.05, pose);
  assert(Math.abs(pose.x - route.points[0]![0]) < 0.11);
  const guard = actors.find((a) => a.route.id === 'danfeng-watch-1')!;
  activityPose(guard, 10000, pose);
  assert.deepEqual([pose.x, pose.z], guard.route.points[0]);
  assert(pose.stopped);
});

test('两市人流走在路宽内，且不会全部在折返点久停', () => {
  const route = find('market-shops--1--32.3');
  const group = actors.filter((actor) => actor.route === route);
  assert(group.some((a) => a.lateral > 1) && group.some((a) => a.lateral < -1));
  assert(group.some((a) => a.pause === route.pause) && group.some((a) => a.pause < 2));
  const pose: ActivityPose = { x: 0, z: 0, angle: 0, stride: 0, distance: 0, stopped: false };
  for (const actor of group) {
    for (let time = 0; time < 120; time += 6) {
      activityPose(actor, time, pose);
      assert(Math.abs(pose.z - (261 - 32.3)) <= 3, '西市路宽六个单位');
    }
  }
});

test('舟船中心保留岸边和岛边余量，宫内行人始终在可步行地面', () => {
  const outline = sampleOutline(QUJIANG_OUTLINE.map(([x, z]) => [x + 689, z + 593]));
  function inside(x: number, z: number) {
    let hit = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, az] = outline[j]!, [bx, bz] = outline[i]!;
      if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) hit = !hit;
    }
    return hit;
  }
  for (const route of routes.filter((r) => r.kind === 'boat' || r.surface === 'palace'
    || r.id.startsWith('qujiang-south'))) {
    for (let i = 1; i < route.points.length; i++) {
      const [ax, az] = route.points[i - 1]!, [bx, bz] = route.points[i]!;
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (route.kind === 'boat') {
          assert(Math.hypot(x - 728, z - 550) > 19, `${route.id} ${x},${z} enters island`);
          for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
            assert(inside(x + dx!, z + dz!), `${route.id} ${x},${z} reaches shore`);
          }
        } else if (route.surface === 'palace') {
          assert(activityHeight(route.surface, x, z, () => 0) !== undefined, `${route.id} ${x},${z} blocked`);
        } else {
          assert(!inside(x, z) && !inletMouthCut(x - 689, z - 593), `${route.id} ${x},${z} enters water`);
        }
      }
    }
  }
});
