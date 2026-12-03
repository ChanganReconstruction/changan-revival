import * as THREE from 'three';
import { random } from '../world/layout/layout';

type Surface = 'flagstone' | 'brick' | 'roof' | 'timber' | 'screen' | 'facade' | 'plaster' | 'courtGround';

export function damingTexture(kind: Surface) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = random(2741 + kind.charCodeAt(0));
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  if (kind === 'flagstone' || kind === 'brick') {
    const brick = kind === 'brick', w = brick ? 64 : 128, h = brick ? 32 : 64;
    rect(brick ? '#67665d' : '#77756c', 0, 0, 256, 256);
    for (let row = 0; row < 256 / h; row++) for (let col = 0; col < 256 / w; col++) {
      const y = row * h, x = col * w - (row % 2) * w / 2;
      const gray = (brick ? 155 : 183) + Math.floor(rng() * 23);
      for (const start of [x, x + 256]) {
        rect(`rgb(${gray + 6},${gray + 3},${gray - 3})`, start + 1, y + 1, w - 2, h - 2);
        rect('rgba(252,246,222,.27)', start + 2, y + 2, w - 3, 2);
        rect('rgba(43,40,34,.21)', start + 2, y + h - 3, w - 3, 1.5);
        for (let i = 0; i < 5; i++) {
          const dx = rng() * (w - 17) + 2, dy = rng() * (h - 7) + 4;
          rect('rgba(72,62,48,.09)', start + dx, y + dy, 3 + rng() * 9, 1 + rng() * 2);
        }
      }
    }
  } else if (kind === 'plaster' || kind === 'courtGround') {
    const plaster = kind === 'plaster';
    const base = ctx.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, plaster ? '#aaa093' : '#d3c3a7');
    base.addColorStop(0.18, plaster ? '#d7c9b6' : '#d3c3a7');
    base.addColorStop(0.62, plaster ? '#d9cbb8' : '#d3c3a7');
    base.addColorStop(1, plaster ? '#aa9985' : '#d3c3a7');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 380; i++) {
      const x = rng() * 256, y = rng() * 256, w = 4 + rng() * 20, h = 2 + rng() * 9;
      const opacity = (plaster ? 0.065 + 0.06 * Math.abs(y - 120) / 136 : 0.095).toFixed(3);
      for (const dx of [-256, 0, 256]) for (const dy of plaster ? [0] : [-256, 0, 256]) {
        const patch = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, w);
        patch.addColorStop(0, i % 2 ? `rgba(98,76,54,${opacity})` : `rgba(251,239,221,${opacity})`);
        patch.addColorStop(1, 'rgba(154,132,105,0)');
        ctx.save();
        ctx.translate(x + dx, y + dy);
        ctx.scale(1, h / w);
        ctx.translate(-x - dx, -y - dy);
        ctx.fillStyle = patch;
        ctx.fillRect(x + dx - w, y + dy - w, w * 2, w * 2);
        ctx.restore();
      }
    }
    if (plaster) for (let i = 0; i < 38; i++) {
      const x = rng() * 255, length = 12 + rng() * 72;
      const wash = ctx.createLinearGradient(0, 3, 0, length);
      wash.addColorStop(0, 'rgba(96,77,59,.12)');
      wash.addColorStop(1, 'rgba(96,77,59,0)');
      ctx.fillStyle = wash;
      ctx.fillRect(x, 3, 1 + rng() * 4, length);
    }
  } else if (kind === 'roof') {
    for (let x = 0; x < 256; x += 16) {
      const tile = ctx.createLinearGradient(x, 0, x + 16, 0);
      tile.addColorStop(0, '#454d4d');
      tile.addColorStop(0.22, '#687273');
      tile.addColorStop(0.48, '#838d89');
      tile.addColorStop(0.69, '#737f7f');
      tile.addColorStop(1, '#42494a');
      ctx.fillStyle = tile;
      ctx.fillRect(x, 0, 16, 256);
      for (let y = (x % 32) / 2; y < 256; y += 32) {
        rect('rgba(26,32,35,.42)', x, y, 16, 2);
        rect('rgba(206,209,196,.2)', x + 2, y + 2, 12, 1);
      }
    }
  } else if (kind === 'timber') {
    rect('#a8624c', 0, 0, 256, 256);
    for (let i = 0; i < 440; i++) {
      const x = rng() * 256, start = rng() * 256, length = 14 + rng() * 100;
      for (const y of [start, start - 256]) rect(
        i % 2 ? 'rgba(53,25,18,.13)' : 'rgba(244,195,152,.15)', x, y, 0.8 + rng(), length,
      );
    }
  } else if (kind === 'screen') {
    rect('#40372c', 0, 0, 256, 256);
    rect('#86593d', 0, 0, 256, 14);
    rect('#86593d', 0, 242, 256, 14);
    for (let x = 4; x < 256; x += 22) {
      rect('#9d7050', x, 14, 5, 228);
      rect('#ba9770', x + 1, 14, 1, 228);
    }
    for (let y = 22; y < 242; y += 25) rect('#876047', 0, y, 256, 3);
    rect('#725242', 0, 172, 256, 15);
  } else {
    // 每开间重复一次：墙脚、柱、窗框、格扇和檐下阴影都来自同一张贴图。
    rect('#d9cfba', 0, 0, 256, 256);
    rect('#574136', 0, 0, 256, 25);
    rect('#965944', 0, 24, 256, 18);
    rect('#9d6550', 0, 42, 17, 191);
    rect('#9d6550', 239, 42, 17, 191);
    rect('#a7a093', 0, 230, 256, 26);
    rect('#ae7855', 35, 62, 186, 141);
    rect('#78513d', 44, 71, 168, 124);
    rect('#37352f', 51, 77, 154, 112);
    for (let x = 57; x < 205; x += 15) rect('#a78059', x, 77, 3, 112);
    for (let y = 85; y < 188; y += 17) rect('#907254', 51, y, 154, 3);
    rect('#bd9870', 39, 197, 178, 5);
    rect('#94674d', 42, 63, 172, 5);
  }
  for (let i = 0; i < 8500; i++) rect(i % 2 ? 'rgba(30,25,19,.05)' : 'rgba(247,239,215,.11)',
    rng() * 256, rng() * 256, 0.6 + rng() * 2, 0.6 + rng());
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  if (kind === 'roof') texture.repeat.x = 4;
  return texture;
}
