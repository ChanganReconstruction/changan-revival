import { CLASSIC_VIEWS, VIEWS } from '../../world/layout/layout.ts';

export const viewKeys: string[] = [
  'city', 'basin', ...CLASSIC_VIEWS, 'manor', 'artisan',
  'pingkang', 'pingkangGate', 'pingkangLane', 'craft', 'taiji', 'taijiNear',
];

export const viewGroups = [
  { name: '全城与山河', scenes: [['city', '长安全城'], ['basin', '终南山 渭水']] },
  { name: '宫城与城门', scenes: [
    ['mingde', '明德门'], ['avenue', '朱雀大街'], ['hengjie', '皇城 朱雀门'],
    ['taiji', '太极宫 太极殿 承天门 东宫 掖庭'], ['taijiNear', '太极宫 太极殿 廊庑'],
    ['palace', '大明宫 丹凤门 含元殿'], ['hanyuanTop', '含元殿 南望'],
    ['taiye', '太液池 蓬莱岛'], ['xingqing', '兴庆宫 花萼相辉楼 龙池'],
  ] },
  { name: '坊巷与两市', scenes: [
    ['market', '西市'], ['eastMarket', '东市'], ['wardGate', '开明坊 坊门 钟鼓楼'],
    ['lane', '昌乐坊 水井'], ['jinguang', '金光门 驼队'], ['curfew', '开明坊 坊门 夜景'],
    ['manor', '永兴坊 宅第'], ['artisan', '崇仁坊 作坊'], ['craft', '民居 院落'],
    ['pingkang', '平康坊 菩提寺 李林甫宅 万安观'],
    ['pingkangGate', '平康坊 坊门'], ['pingkangLane', '平康坊 民居 支巷'],
  ] },
  { name: '寺塔与园林', scenes: [
    ['pagoda', '大雁塔 慈恩寺'], ['xiaoyanta', '小雁塔 荐福寺 安仁坊'],
    ['qinglong', '青龙寺 乐游原'], ['temple', '大兴善寺 靖善坊'], ['lake', '曲江池'],
  ] },
] as const;

export function matchesView(id: string, places: string, query: string) {
  const view = VIEWS[id];
  const searchable = `${view.name} ${places} ${view.subtitle}`.normalize('NFKC').toLowerCase();
  return query.normalize('NFKC').toLowerCase().split(/[\s、，,]+/)
    .every((word) => searchable.includes(word));
}

export function adjacentView(id: string | undefined, step: -1 | 1) {
  const index = id ? viewKeys.indexOf(id) : -1;
  if (index < 0) return step === 1 ? viewKeys[0] : viewKeys[viewKeys.length - 1];
  return viewKeys[(index + step + viewKeys.length) % viewKeys.length];
}
