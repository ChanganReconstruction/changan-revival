import assert from 'node:assert/strict';
import test from 'node:test';
import { adjacentView, matchesView, viewGroups, viewKeys } from '../../../src/apps/city/view-guide.ts';
import { VIEWS } from '../../../src/world/layout/layout.ts';

test('桌面目录完整保留游览机位，分组不重复', () => {
  const grouped = viewGroups.flatMap(({ scenes }) => scenes.map(([id]) => id));
  assert.deepEqual([...grouped].sort(), Object.keys(VIEWS).sort());
  assert.deepEqual([...viewKeys].sort(), Object.keys(VIEWS).sort());
});

test('目录同时支持诗意景名、实际地名和多个关键词', () => {
  const find = (query: string) => viewGroups.flatMap(({ scenes }) =>
    scenes.filter(([id, places]) => matchesView(id, places, query)).map(([id]) => id));
  assert.deepEqual(find(' 小雁塔、荐福寺 '), ['xiaoyanta']);
  assert.deepEqual(find('西市'), ['market']);
  assert.deepEqual(find('龙尾含元'), ['palace']);
  assert.deepEqual(find('太极宫 太极殿'), ['taiji', 'taijiNear']);
  assert.deepEqual(find('太液池 明德门'), []);
});

test('快捷切换沿用原机位顺序，从两端循环并支持从坊区返回', () => {
  assert.equal(adjacentView('city', -1), 'taijiNear');
  assert.equal(adjacentView('city', 1), 'basin');
  assert.equal(adjacentView('craft', 1), 'taiji');
  assert.equal(adjacentView('taijiNear', 1), 'city');
  assert.equal(adjacentView(undefined, 1), 'city');
});
