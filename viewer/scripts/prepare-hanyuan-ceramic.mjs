import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const source = process.argv[2];
if (!source)
    throw new Error(
        "用法：node viewer/scripts/prepare-hanyuan-ceramic.mjs <底色原图>",
    );

const size = 512;
const canvas = createCanvas(size, size);
const ctx = canvas.getContext("2d");
const image = await loadImage(resolve(source));
ctx.drawImage(image, 0, 0, size, size);
const input = ctx.getImageData(0, 0, size, size);
const output = ctx.createImageData(size, size);

// 用半周期偏移图接合四边；只在边缘混合，保留中间的陶土颗粒。
const weight = (n) => {
    const t = Math.min(1, Math.min(n, size - n) / 96);
    return t * t * (3 - 2 * t);
};
for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
        const wx = weight(x);
        const wy = weight(y);
        const mx = (x + size / 2) % size;
        const my = (y + size / 2) % size;
        for (let c = 0; c < 4; c++) {
            const at = (u, v) => input.data[(v * size + u) * 4 + c];
            output.data[(y * size + x) * 4 + c] =
                (at(x, y) * wx + at(mx, y) * (1 - wx)) * wy +
                (at(x, my) * wx + at(mx, my) * (1 - wx)) * (1 - wy);
        }
    }
}
ctx.putImageData(output, 0, 0);
const publicDir = new URL("../public/", import.meta.url);
await mkdir(publicDir, { recursive: true });
await writeFile(
    new URL("hanyuan-ceramic.webp", publicDir),
    await canvas.encode("webp", 86),
);
