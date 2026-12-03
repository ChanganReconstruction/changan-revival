import type { Hour } from '../../render/environment.ts';
import { DANFENG_LAYOUT } from '../landmarks/danfeng-gate.ts';
import { SEED, random, type Ward } from '../layout/layout.ts';
import { FANGLIN_X, KAIYUAN_STREET_Z, NORTHERN_WARDS, PALACE_CROSS_STREET } from '../layout/northern-layout.ts';
import { districtFor } from '../wards/districts.ts';
import { planWard } from '../wards/ward-composition.ts';
import { westernRoadLayout } from '../water/western-channels.ts';
import { mingdeDoorCenters } from '../landmarks/mingde-gate.ts';
import { WALK_ORIGIN, walkHeight } from '../landmarks/hanyuan-walk.ts';

export type ActivityKind = 'walker' | 'porter' | 'guard' | 'pack' | 'cart' | 'boat';
type Point = readonly [number, number];
type Surface = 'street' | 'palace' | number;
export interface ActivityRoute {
  id: string;
  kind: ActivityKind;
  points: readonly Point[];
  ends: number[];
  length: number;
  surface: Surface;
  count: number;
  pause: number;
  spread: number;
  pace: number;
  hours: readonly [number, number, number, number];
}

const STREET = [0.62, 1, 0.77, 0.12] as const;
const MARKET = [0.52, 1, 0.7, 0] as const;
const GATE = [0.65, 1, 0.72, 0.18] as const;
const GARDEN = [0.4, 0.83, 1, 0.04] as const;
const ALL_HOURS = [1, 1, 1, 1] as const;
export const ACTIVITY_PALETTE = ['#425b60', '#965d45', '#728067', '#aa8b63', '#525a6b',
  '#8d7460', '#c3ae86', '#756348', '#714a40'];

export function makeActivityRoutes(wards: Ward[]): ActivityRoute[] {
  const routes: ActivityRoute[] = [];
  function add(id: string, kind: ActivityKind, points: Point[], count: number,
    { surface = 'street', hours = STREET, pause = 1.3, pace = 1.75, crowd = 4, spread = 0 }:
    { surface?: Surface; hours?: ActivityRoute['hours']; pause?: number; pace?: number; crowd?: number; spread?: number } = {}) {
    const ends = points.slice(1).reduce<number[]>((distances, [x, z], i) => {
      distances.push((distances.at(-1) ?? 0) + Math.hypot(x - points[i]![0], z - points[i]![1]));
      return distances;
    }, []);
    const people = kind === 'walker' || kind === 'porter';
    const total = people ? Math.round(count * crowd) : count;
    // 只增加白天的行人和挑夫，不增车马、舟船或夜间活动。
    const schedule: ActivityRoute['hours'] = total === count
      ? hours : [hours[0], hours[1], hours[2], hours[3] * count / total];
    routes.push({ id, kind, points, ends, length: ends.at(-1) ?? 0,
      count: total, surface, hours: schedule, pause, spread, pace });
  }

  for (const side of [-1, 1]) {
    add(`zhuque-foot-${side}`, 'walker', [[side * 13, -260], [side * 13, 690]], 20, { crowd: 5.6, spread: 3 });
    add(`zhuque-goods-${side}`, side < 0 ? 'cart' : 'pack',
      [[side * 5.5, -245], [side * 5.5, 680]], 7, { pace: 3.3 });
  }
  const passengerDoor = mingdeDoorCenters()[1]!;
  add('mingde-foot', 'walker', [[passengerDoor, 668], [passengerDoor, 746]], 8, { hours: GATE });
  add('mingde-cart', 'cart', [[0, 655], [0, 764]], 3, { hours: GATE, pace: 2.7, pause: 1 });
  for (const side of [-1, 1]) {
    // 通用门中央有墩，南门走偏心门道，东西门沿横向穿过。
    add(`south-gate-${side}`, 'pack', [[side * 560 + 5, 670], [side * 560 + 5, 745]],
      3, { hours: GATE, pace: 2.4 });
    for (const z of [415, -85, side < 0 ? KAIYUAN_STREET_Z : -585]) {
      add(`side-gate-${side}-${z}`, 'walker', [[side * 824, z + 6], [side * 865, z + 6]],
        4, { hours: GATE });
    }
  }
  add('fanglin', 'walker', [[FANGLIN_X + 5, -773], [FANGLIN_X + 5, -845]], 5, { hours: GATE });
  add('kaiyuan-street', 'porter', [[-818, KAIYUAN_STREET_Z], [-282, KAIYUAN_STREET_Z]],
    12, { surface: 0.15 });
  add('ne-cross-street', 'walker', [[276, -640], [818, -640]], 12, { surface: 0.15 });
  add('taiji-front', 'walker', [[-242, PALACE_CROSS_STREET], [242, PALACE_CROSS_STREET]],
    10, { surface: 0.16 });

  for (const [i, z] of [-269, -163, -57, 49, 155, 261, 367, 473, 579, 685].entries()) {
    // 市场占用两坊，横街在市墙前断开，不借用穿过九宫区块的模型底层路带。
    const ranges = z === 261 ? [[-820, -540], [-397, -27], [27, 408], [539, 820]]
      : [[-820, -29], [29, i >= 7 ? 539 : 820]];
    for (const [start, end] of ranges) {
      add(`cross-${i}-${start}`, i % 4 === 0 ? 'pack' : 'walker',
        [[start!, z + 1.8], [end!, z + 1.8]], Math.max(4, Math.round((end! - start!) / 65)),
        { pace: i % 4 === 0 ? 2.5 : 1.65 });
    }
  }
  for (const side of [-1, 1]) for (const col of [139, 267, 405, 543, 681, 819]) {
    const x = westernRoadLayout(col * side).x;
    const end = side > 0 && col >= 543 ? 468 : 695;
    const ranges = side > 0 && col === 819 ? [[-262, -205], [-182, end]] : [[-262, end]];
    for (const [start, stop] of ranges) add(`lane-${x}-${start}`, 'walker',
      [[x, start!], [x, stop!]], Math.max(3, Math.round((stop! - start!) / 67)));
  }

  for (const side of [-1, 1]) {
    const x = side * 474;
    for (const offset of [-20, 20]) {
      add(`market-lane-${side}-${offset}`, 'walker',
        [[x + offset, 157], [x + offset, 367]], 17,
        { surface: 0.38, hours: MARKET, pause: 5, pace: 1.5, crowd: 5, spread: 2.1 });
    }
    for (const offset of [-32.3, 32.3]) {
      const z = 261 + offset;
      add(`market-shops-${side}-${offset}`, 'walker', [[x - 55, z + 1.6], [x - 20, z + 1.6],
        [x + 20, z + 1.6], [x + 55, z + 1.6]], 16,
      { surface: 0.39, hours: MARKET, pause: 8, pace: 1.35, crowd: 5, spread: 1.3 });
    }
    add(`market-goods-${side}`, side < 0 ? 'cart' : 'pack',
      [[x + 20, 161], [x + 20, 228.7], [x + 49, 228.7]], 3,
      { surface: 0.39, hours: MARKET, pause: 10, pace: 2.2 });
    add(`market-porters-${side}`, 'porter', [[x - 50, 293.3], [x - 20, 293.3], [x - 20, 342]],
      7, { surface: 0.39, hours: MARKET, pause: 4, pace: 1.4 });
  }

  for (const ward of wards) {
    if ((ward.row + ward.column * 2 + (ward.side > 0 ? 1 : 0)) % 3 === 0
      || ward.id === 'E1-7') continue; // 不走示例坊的夜禁门扇。
    const lane = planWard(ward).roads[0];
    if (!lane || lane.x !== ward.x || lane.depth < 16) continue;
    add(`ward-${ward.id}`, 'walker',
      [[lane.x, lane.z - lane.depth / 2 + 3], [lane.x, ward.z + ward.depth / 2 - 3]],
      ward.row < 3 ? 3 : 2, { surface: districtFor(ward).elevation + 0.17,
        hours: [0.55, 1, 0.8, 0.06], pause: 3.5, pace: 1.4 });
  }
  for (const ward of NORTHERN_WARDS) {
    add(`ward-${ward.id}`, 'walker',
      [[ward.x, ward.z - ward.depth / 2 - 3], [ward.x, ward.z + ward.depth / 2 + 3]],
      3, { surface: 0.18, pause: 3.5, pace: 1.5 });
  }

  for (const side of [-1, 1]) {
    const { x, z } = DANFENG_LAYOUT;
    add(`danfeng-avenue-${side}`, 'walker', [[x + side * 34, -486], [x + side * 34, -778]],
      10, { surface: 0.19, hours: GATE, crowd: 4.8, spread: 3 });
    add(`danfeng-passage-${side}`, 'guard', [[x + side * 40, z + 36], [x + side * 40, z - 49]],
      4, { surface: 0.16, hours: ALL_HOURS, pace: 1.2, pause: 4 });
    add(`danfeng-watch-${side}`, 'guard', [[x + side * 31, z - 30]], 1,
      { surface: 0.14, hours: ALL_HOURS });
  }
  const palace = (id: string, kind: 'walker' | 'guard', points: Point[], count: number) =>
    add(id, kind, points.map(([x, z]) => [WALK_ORIGIN.x + x, WALK_ORIGIN.z + z]), count,
      { surface: 'palace', hours: kind === 'guard' ? GATE : GARDEN, pace: 1.33, pause: 4, crowd: 3.5 });
  palace('daming-outer-courts', 'guard', [[84, -27], [84, -160]], 5);
  palace('daming-rear-garden', 'walker', [[15, -180], [15, -228], [12, -259]], 4);

  add('qujiang-north', 'walker', [[567, 490], [615, 483], [665, 479], [716, 481], [774, 484]],
    14, { surface: 0.16, hours: GARDEN, pause: 4 });
  add('qujiang-boardwalk', 'walker', [[679, 509], [679, 535]], 3,
    { surface: 2, hours: GARDEN, pace: 1.2, pause: 6 });
  // 黄渠入池末段没有步桥，游人分别沿南岸两侧活动。
  add('qujiang-southwest', 'walker', [[591, 650], [640, 681], [703, 690]],
    10, { surface: 0.15, hours: GARDEN, pause: 4 });
  add('qujiang-southeast', 'walker', [[746, 685], [765, 677], [786, 644]],
    6, { surface: 0.15, hours: GARDEN, pause: 4 });
  add('qujiang-east-boat', 'boat', [[720, 648], [748, 624], [747, 578], [775, 569]],
    2, { surface: 0.47, hours: [1, 1, 1, 0], pause: 2, pace: 2.1 });
  add('qujiang-west-boat', 'boat', [[624, 590], [648, 586], [661, 562], [651, 537], [627, 533]],
    2, { surface: 0.47, hours: [0.5, 1, 1, 0], pause: 2, pace: 1.75 });
  return routes;
}

const hourIndex = { dawn: 0, day: 1, golden: 2, night: 3 };
export interface ActivityActor {
  route: ActivityRoute;
  phase: number;
  speed: number;
  priority: number;
  lateral: number;
  pause: number;
  scale: number;
  tint: string;
}

export function makeActivityActors(routes: ActivityRoute[]): ActivityActor[] {
  const rng = random(SEED + 713);
  return routes.flatMap((route) => {
    const ranks = Array.from({ length: route.count }, (_, i) => i);
    for (let i = ranks.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ranks[i], ranks[j]] = [ranks[j]!, ranks[i]!];
    }
    return ranks.map((rank, i) => ({
      route, phase: (i + 0.12 + 0.76 * rng()) / route.count,
      speed: route.pace * (route.kind === 'cart' ? 0.95 + rng() * 0.10 : 0.82 + rng() * 0.36),
      priority: (rank + rng()) / route.count, scale: 0.88 + rng() * 0.25,
      tint: ACTIVITY_PALETTE[Math.floor(rng() * ACTIVITY_PALETTE.length)]!,
      lateral: route.spread * (2 * rng() - 1),
      // 市集仅部分行人停足，避免所有人都挤在同一个折返点。
      pause: route.spread && route.pause > 2 && i % 3 !== 0 ? route.pause * .18 : route.pause,
    }));
  });
}

export function activityPresent(actor: ActivityActor, hour: Hour): boolean {
  return actor.priority < actor.route.hours[hourIndex[hour]];
}

export interface ActivityPose { x: number; z: number; angle: number; stride: number; distance: number; stopped: boolean }
export function activityPose(actor: ActivityActor, time: number, pose: ActivityPose): void {
  const { route, speed, phase, pause, lateral } = actor;
  const first = route.points[0]!;
  if (!route.length) {
    pose.x = first[0]; pose.z = first[1]; pose.angle = first[0] < 520 ? -0.45 : 0.45;
    pose.stride = 0;
    pose.distance = 0;
    pose.stopped = true;
    return;
  }
  const travel = route.length / speed;
  const half = travel + pause;
  const t = (time + phase * half * 2) % (half * 2);
  const forward = t < half;
  const legTime = t % half;
  const distance = speed * Math.min(legTime, travel);
  const along = forward ? distance : route.length - distance;
  const index = route.ends.findIndex((end) => along <= end);
  const i = index < 0 ? route.ends.length - 1 : index;
  const start = route.ends[i - 1] ?? 0;
  const a = route.points[i]!, b = route.points[i + 1]!;
  const u = (along - start) / (route.ends[i]! - start);
  pose.x = a[0] + (b[0] - a[0]) * u;
  pose.z = a[1] + (b[1] - a[1]) * u;
  const turn = legTime >= travel ? Math.max(0, (legTime - half + 0.8) / 0.8) : 0;
  const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
  pose.angle = heading + (forward ? 0 : Math.PI) + Math.PI * turn;
  if (lateral || (route.points.length === 2 && route.surface === 'street')) {
    const lane = route.points.length === 2 && route.surface === 'street'
      ? (route.kind === 'cart' ? 0.8 : route.kind === 'pack' ? 0.66 : 0.46)
        * (forward ? 1 : -1) * Math.cos(turn * Math.PI) : 0;
    const margin = lane + lateral;
    pose.x += Math.cos(heading) * margin;
    pose.z -= Math.sin(heading) * margin;
  }
  pose.stopped = legTime >= travel;
  pose.distance = distance + (forward ? 0 : route.length);
  pose.stride = pose.stopped ? 0 : Math.sin(distance * 7);
}

export function activityHeight(surface: Surface, x: number, z: number, road: (x: number, z: number) => number) {
  if (surface === 'street') return road(x, z);
  if (surface === 'palace') return walkHeight({ x: x - WALK_ORIGIN.x, z: z - WALK_ORIGIN.z });
  return surface;
}
