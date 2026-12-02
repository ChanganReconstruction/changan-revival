export const PINGKANG_WARD = 'E3-3';
export const PINGKANG_SITES = {
  temple: { x: 31.5, z: 29, width: 16, depth: 24 },
  manor: { x: 49.5, z: 29, width: 17, depth: 24 },
  abbey: { x: -47, z: 29, width: 18, depth: 24 },
};

export type PingkangLook = 'grouped' | 'linear';
type Rect = { x: number; z: number; width: number; depth: number };
export type PingkangCourt = Rect & { variant: number; sample?: boolean; form: 'small' | 'twin' | 'enclosed' | 'garden' };
export const PINGKANG_STREET = 15;
export const PINGKANG_LANE = 22.5;

// 局部坐标，以 viewer 既有压缩坊框 120 × 88 为准；不是史料底图的米制坐标。
export function planPingkang(look: PingkangLook) {
  const roads: Rect[] = [];
  const courts: PingkangCourt[] = [];
  const road = (left: number, right: number, north: number, south: number) => {
    roads.push({ x: (left + right) / 2, z: (north + south) / 2,
      width: right - left, depth: south - north });
  };
  road(-3, 3, -47, 47);
  for (const side of [-1, 1]) {
    const rowRoad = (z: number, edge: number, half: number) =>
      road(side < 0 ? -edge : 3, side < 0 ? -3 : edge, z - half, z + half);
    rowRoad(0, 64, 3);
    // 十字街北沿用短排夹住街面，各组之间留口通往背巷，不做整线屏风。
    const frontage = side < 0 ? [[9, 7.5], [17.3, 7.7], [33, 9], [42, 7.6], [50.2, 7.1]]
      : [[9, 7.9], [17.9, 8.3], [31, 9.2], [40.9, 8.5], [50.2, 8.2]];
    for (const [i, [x, width]] of frontage.entries()) {
      courts.push({ x: side * x, z: -5.43, width, depth: 4.2,
        variant: (i + (side < 0 ? 1 : 0)) % 4, form: 'small' });
    }
    for (const [row, z] of [-38, -26, -14, ...(side < 0 ? [10, 22, 34] : [])].entries()) {
      const abbeyRow = side < 0 && z >= 22;
      rowRoad(z + 5.1, abbeyRow ? 37.5 : 57, 1.2);
      // 紧邻的小宅、横向大院和树院错开；各排巷口不再对齐成通长缝。
      const rhythm = (row + (side > 0 ? 1 : 0)) % 3;
      const widths = abbeyRow ? [7.3, 11, 6, 6.2] : [
        [6.7, 7.3, 12, 6.5, 7.5, 8.8],
        [10.9, 7.4, 6.5, 8.8, 6.7, 8.5],
        [7.7, 6, 7.4, 12.3, 7.8, 7.6],
      ][rhythm]!;
      let edge = 3.8;
      for (const [i, width] of widths.entries()) {
        const variant = (i + row + (side > 0 ? 1 : 0)) % 4;
        const depth = 7.1 + variant * 0.46;
        const form = width > 10 ? 'enclosed' : (i + rhythm) % 5 === 4 ? 'garden'
          : variant % 2 ? 'twin' : 'small';
        courts.push({ x: side * (edge + width / 2), z: z + 3.85 - depth / 2,
          width, depth, variant, form });
        edge += width + ((i + rhythm) % 3 === 1 ? 1.9 : 0.45);
      }
    }
  }
  road(3, 58, PINGKANG_STREET - 2, PINGKANG_STREET + 2);
  // 两版仅重排同一排院落，集中出一条 4.6 宽的支巷，或将空地分散到各院之间。
  const widths = [7.1, 7.4, 6.8, 7.6, 7, 7.4];
  const gaps = look === 'grouped' ? [0.7, 4.6, 0.8, 1.1, 1.1] : [1.66, 1.66, 1.66, 1.66, 1.66];
  let left = 5;
  widths.forEach((width, i) => {
    courts.push({ x: left + width / 2, z: 8.65, width, depth: 8.7, variant: i % 4, sample: true,
      form: i === 1 ? 'enclosed' : i === 4 ? 'garden' : i % 2 ? 'twin' : 'small' });
    left += width + (gaps[i] ?? 0);
  });
  if (look === 'grouped') road(PINGKANG_LANE - 1.8, PINGKANG_LANE + 1.8, 3, 13);
  for (const z of [22, 34]) {
    road(3, 22, z + 3.6, z + 6);
    for (const [i, x] of [8.7, 17.4].entries()) {
      courts.push({ x, z, width: i === 0 ? 7.5 : 8.1, depth: 7.2, variant: (i + z) % 4, sample: true,
        form: i === 0 ? 'twin' : 'enclosed' });
    }
  }
  // 东南两处前庭从样板街入；西南观院留在次要位置。
  road(-47.9, -46.1, 16.3, 17);
  return { courts, roads };
}
