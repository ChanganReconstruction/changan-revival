import * as THREE from 'three';
import { random } from '../world/layout/layout';

const CERAMIC_FILE = 'hanyuan-ceramic.webp';
const SIZE = 512;
const PERIOD = 64;
const wrap = (n: number, period: number) => ((n % period) + period) % period;
const tileSeam = (y: number) => Math.exp(-(((wrap(y + PERIOD / 2, PERIOD) - PERIOD / 2) / 2.4) ** 2));
const column = (x: number) => Math.floor(wrap(x + PERIOD / 2, SIZE) / PERIOD);
const courseY = (x: number, y: number) => y + (column(x) % 2) * PERIOD / 2;

function map(colorSpace: string = THREE.NoColorSpace) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 1.5);
  texture.anisotropy = 8;
  texture.colorSpace = colorSpace;
  const context = canvas.getContext('2d')!;
  return { texture, context, pixels: context.createImageData(SIZE, SIZE) };
}

// 生图只提供底色。瓦垄法线来自独立的筒瓦截面和搭接轮廓，不从颜色推算。
function height(x: number, y: number) {
  const phase = x * Math.PI * 2 / PERIOD;
  const ridge = Math.cos(phase);
  // 在两垄交界处淡出搭接起伏，错缝不会在接界硬切法线。
  return 3.5 * ridge + 0.8 * Math.cos(2 * phase)
    - 1.4 * tileSeam(courseY(x, y)) * ((1 + ridge) / 2);
}

async function ceramicPixels(context: CanvasRenderingContext2D) {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}${CERAMIC_FILE}`;
  try {
    await image.decode();
  } catch {
    console.warn(`含元殿瓦面：未加载 ${CERAMIC_FILE}，回退到程序 PBR 底色。`);
    return undefined;
  }
  context.drawImage(image, 0, 0, SIZE, SIZE);
  return context.getImageData(0, 0, SIZE, SIZE).data;
}

export async function hanyuanRoofMaterial(mode: string | null, legacy: THREE.MeshLambertMaterial) {
  if (mode !== 'pbr' && mode !== 'generated') return legacy;
  const base = map(THREE.SRGBColorSpace), normal = map(), rough = map();
  const ceramic = mode === 'generated' ? await ceramicPixels(base.context) : undefined;
  const rng = random(8009);
  const tileTones = Array.from({ length: (SIZE / PERIOD) ** 2 }, () => (rng() - 0.5) * 13);
  const fallback = [98, 100, 100];

  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4;
    const row = Math.floor(wrap(courseY(x, y), SIZE) / PERIOD);
    const tone = tileTones[row * (SIZE / PERIOD) + column(x)];
    const grain = (rng() - 0.5) * 4;
    const value = tone - 10 * tileSeam(courseY(x, y));
    for (let channel = 0; channel < 3; channel++) {
      base.pixels.data[i + channel] = (ceramic?.[i + channel] ?? (fallback[channel] + grain)) + value;
    }
    const nx = (height(x - 1, y) - height(x + 1, y)) / 2;
    // Canvas 向下为正，上传翻转后切线空间的 V 向上。
    const ny = (height(x, y + 1) - height(x, y - 1)) / 2;
    const len = Math.hypot(nx, ny, 1);
    normal.pixels.data.set([128 + 127 * nx / len, 128 + 127 * ny / len, 128 + 127 / len, 255], i);
    rough.pixels.data.set([0, 216 + tone * 0.9 + grain, 0, 255], i);
    base.pixels.data[i + 3] = 255;
  }
  for (const { context, pixels, texture } of [base, normal, rough]) {
    context.putImageData(pixels, 0, 0);
    texture.needsUpdate = true;
  }
  const material = new THREE.MeshStandardMaterial({
    map: base.texture, normalMap: normal.texture, roughnessMap: rough.texture,
    roughness: 1, metalness: 0, side: legacy.side,
  });
  material.name = ceramic ? 'Hanyuan · generated ceramic' : 'Hanyuan · procedural ceramic';
  return material;
}
