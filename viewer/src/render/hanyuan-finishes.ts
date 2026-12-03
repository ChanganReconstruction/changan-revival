import * as THREE from 'three';
import { random } from '../world/layout/layout';

function canvasMap(size: number, srgb = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  const ctx = canvas.getContext('2d')!;
  return { ctx, texture };
}

// 朱漆仍盖住大部分木纹；可见的是沿木料长度分布的轻微透底、积色和刷痕。
export function hanyuanPaint(worn = false) {
  const size = 256;
  const { ctx, texture } = canvasMap(size, true);
  const rng = random(14216);
  ctx.fillStyle = '#975d4c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 480; i++) {
    const x = rng() * size, y = rng() * size, width = .4 + rng() ** 3 * 10, length = 22 + rng() * 132;
    const color = i % 2 ? '226,169,133' : '85,51,41';
    const alpha = .04 + rng() * .16;
    for (const dy of [-size, 0]) for (const dx of [-size, 0]) {
      const top = y + dy;
      const grad = ctx.createLinearGradient(0, top, 0, top + length);
      grad.addColorStop(0, `rgba(${color},0)`);
      grad.addColorStop(.35, `rgba(${color},${alpha})`);
      grad.addColorStop(.66, `rgba(${color},${alpha})`);
      grad.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + dx, top, width, length);
    }
  }
  if (worn) {
    texture.wrapT = THREE.ClampToEdgeWrapping;
    // 柱身 V=0 在柱础；先刷出半透明磨耗，再让几道纵向细痕露出木底。
    for (const [x, width, height] of [[18, 30, 42], [78, 22, 30], [148, 23, 43], [210, 18, 22]]) {
      const patch = ctx.createRadialGradient(x + width / 2, size - 6, 0, x + width / 2, size - 6, width);
      patch.addColorStop(0, 'rgba(158,110,77,.48)');
      patch.addColorStop(1, 'rgba(158,110,77,0)');
      ctx.fillStyle = patch;
      ctx.fillRect(x - width / 2, size - height, width * 2, height);
      for (let i = 0; i < 19; i++) {
        const u = x + rng() * width, h = height * (.16 + rng() ** 1.7 * .84);
        const bottom = size - rng() * 9;
        const grad = ctx.createLinearGradient(0, bottom - h, 0, bottom);
        grad.addColorStop(0, 'rgba(173,127,89,0)');
        grad.addColorStop(.28, 'rgba(173,127,89,.27)');
        grad.addColorStop(.85, 'rgba(184,139,99,.52)');
        grad.addColorStop(1, 'rgba(173,127,89,.23)');
        ctx.fillStyle = grad;
        ctx.fillRect(u, bottom - h, 1 + rng() * 4, h);
      }
    }
  }
  return texture;
}

export function hanyuanDressedStone() {
  const size = 256;
  const { ctx, texture } = canvasMap(size, true);
  const rng = random(17375);
  ctx.fillStyle = '#c5c3bb';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 130; i++) {
    const x = rng() * size, y = rng() * size, r = 4 + rng() * 38;
    const tone = i % 2 ? '248,244,230' : '107,106,98';
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const px = x + ox, py = y + oy;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      grad.addColorStop(0, `rgba(${tone},.08)`);
      grad.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(248,244,230,.2)' : 'rgba(94,91,83,.17)';
    ctx.fillRect(rng() * size, rng() * size, 1 + rng(), 1);
  }
  return texture;
}

// 铺面底色和高低分开。每个周期八行、每行四块，石材偏色不会被误读成凹坑。
export function hanyuanSlabs() {
  const size = 512;
  const { ctx, texture: map } = canvasMap(size, true);
  const { ctx: relief, texture: bumpMap } = canvasMap(size);
  const rng = random(496);
  const base = [168, 162, 151];
  ctx.fillStyle = '#777063';
  relief.fillStyle = '#6c6c6c';
  ctx.fillRect(0, 0, size, size);
  relief.fillRect(0, 0, size, size);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 4; col++) {
    const x = col * 128 - (row % 2) * 64, y = row * 64;
    const tone = (rng() - .5) * 18;
    const clouds = Array.from({ length: 9 }, () => [rng() * 126, rng() * 62, 7 + rng() * 26, rng()]);
    const grain = Array.from({ length: 96 }, () => [3 + rng() * 121, 3 + rng() * 57, .5 + rng() * 2]);
    for (const start of [x, x + size]) {
      ctx.fillStyle = `rgb(${base.map((c) => c + tone).join(',')})`;
      ctx.fillRect(start + 1, y + 1, 126, 62);
      relief.fillStyle = '#b0b0b0';
      relief.fillRect(start + 1, y + 1, 126, 62);
      relief.fillStyle = '#d2d2d2';
      relief.fillRect(start + 2, y + 2, 124, 60);
      for (const [u, v, r, light] of clouds) {
        const cx = start + 1 + u, cy = y + 1 + v;
        const patch = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        patch.addColorStop(0, light > .5 ? 'rgba(220,209,185,.18)' : 'rgba(96,89,74,.13)');
        patch.addColorStop(1, 'transparent');
        ctx.fillStyle = patch;
        ctx.fillRect(start + 1, y + 1, 126, 62);
      }
      for (const [u, v, r] of grain) {
        ctx.fillStyle = 'rgba(76,67,55,.13)';
        ctx.fillRect(start + u, y + v, r, 1);
        relief.fillStyle = '#c7c7c7';
        relief.fillRect(start + u, y + v, r, 1);
      }
    }
  }
  return { map, bumpMap };
}
