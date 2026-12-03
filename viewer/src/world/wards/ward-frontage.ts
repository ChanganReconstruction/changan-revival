import { ExtrudeGeometry, Shape } from 'three';
import type { LandmarkKit } from '../landmarks/landmark-kit';
import type { Ward } from '../layout/layout';

export const WARD_FRONTAGE_SAMPLE = 'E1-7';

const WALL_HEIGHT = 3.4;
const GATE_HALF = 3;
const palette = [
  { earth: '#dbd2c2', roof: '#a6a6a0' },
  { earth: '#e8dfce', roof: '#b0ad9e' },
  { earth: '#d4ccbf', roof: '#9e9f96' },
] as const;

// 一套断面，按长度实例化；不为不同墙段创建独立纹理。
const profile = new Shape()
  .moveTo(-.5, 0).lineTo(.5, 0).lineTo(.5, .08).lineTo(0, 1).lineTo(-.5, .08);
profile.closePath();
const coping = new ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false })
  .rotateY(-Math.PI / 2).translate(.5, 0, 0);

export function buildWardFrontage(kit: LandmarkKit, ward: Ward, y: number) {
  const z = ward.z + ward.depth / 2;
  const spans = [[8, 13, 11], [10, 8, 14]] as const;
  for (const [index, side] of [-1, 1].entries()) {
    const lengths = spans[index];
    const remaining = ward.width / 2 - GATE_HALF;
    let cursor = GATE_HALF;
    for (const [i, length] of [...lengths, remaining - lengths.reduce((a, b) => a + b, 0)].entries()) {
      const x = ward.x + side * (cursor + length / 2);
      const finish = palette[(i + index) % palette.length];
      const nearGate = i === 0;
      kit.block('earth', x, y + (WALL_HEIGHT + .34) / 2, z,
        length, WALL_HEIGHT - .34, 1, 0, finish.earth);
      kit.block('stone', x, y + .17, z,
        length, .34, 1.17, 0, '#c5baa6');
      kit.batches.add(coping, 'roof', x, y + WALL_HEIGHT - .02, z,
        length, .28, 1.48, 0, finish.roof);
      // 短墙柱在坊门侧收头；其他墙段只用浅出挑分节。
      const pierX = ward.x + side * (cursor + (nearGate ? .36 : 0));
      kit.block('earth', pierX, y + 1.86, z, nearGate ? .72 : .52, 3.04,
        nearGate ? 1.34 : 1.2, 0, '#cbbcaa');
      cursor += length;
    }
  }
}

export function buildWardApproach(kit: LandmarkKit, ward: Ward, y: number) {
  const { x } = ward;
  const z = ward.z + ward.depth / 2;
  // 入口接前街，不再横铺整块高台；路缘在门洞前断开。
  kit.block('paving', x, y + .09, z + .82, 5.88, .22, 3.2, 0, '#aca391');
  for (const side of [-1, 1]) {
    const width = side < 0 ? 24 : 28;
    const mid = x + side * (3 + width / 2);
    kit.block('yard', mid, y + .07, z + 1.15, width, .16, 1.24, 0, '#bab09c');
    kit.block('stone', mid, y + .12, z + 1.86, width, .20, .26, 0, '#cbc1ae');
    const postX = x + side * 3.55;
    kit.block('stone', postX, y + .12, z + 1.52, .5, .24, .5, 0, '#a59d8f');
    const lampX = x + side * (side < 0 ? 6.8 : 9.6);
    kit.block('wood', lampX, y + 1.42, z + 1.18, .12, 2.68, .12);
    kit.block('lamp', lampX, y + 2.69, z + 1.18, .34, .43, .34);
    kit.block('roof', lampX, y + 2.94, z + 1.18, .42, .10, .42);
  }
}
