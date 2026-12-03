import * as THREE from "three";

type Point = readonly [number, number];

const island: readonly Point[] = [
    [0.08, -0.11], [0.22, -0.13], [0.30, -0.06], [0.32, 0.05],
    [0.22, 0.13], [0.10, 0.11], [0.04, 0.04], [0.02, -0.04],
];

export const WATER_BODIES = {
    courtyard: {
        name: "石砌方池", width: 10, depth: 7, drop: 0.65, bank: 0.92, stone: true,
        note: "窄石压顶围合庭院水面，池沿与水面有明确高差。",
        outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    },
    lotus: {
        name: "缓岸莲池", width: 16, depth: 12, drop: 0.38, bank: 0.80, stone: false,
        note: "近圆的缓坡围出浅水边，可作为后续布置荷叶的池底样板。",
        outline: [[-0.94, -0.33], [-0.62, -0.79], [-0.12, -1], [0.47, -0.91], [0.9, -0.61], [1, -0.08],
            [0.91, 0.5], [0.53, 0.90], [-0.08, 1], [-0.64, 0.80], [-1, 0.27]],
    },
    garden: {
        name: "曲岸园池", width: 22, depth: 15, drop: 0.60, bank: 0.86, stone: false,
        note: "一边收浅成湾，另一边开阔；轮廓不是规则池形的拉伸。",
        outline: [[-1, -0.16], [-0.81, -0.63], [-0.42, -0.92], [0.02, -0.82], [0.38, -1], [0.78, -0.72],
            [1, -0.26], [0.93, 0.26], [0.62, 0.75], [0.28, 0.67], [-0.13, 0.32], [-0.53, 1], [-0.90, 0.65]],
    },
    bays: {
        name: "双湾湖", width: 34, depth: 21, drop: 0.85, bank: 0.90, stone: false,
        note: "两片开阔水面由窄腰相连，岸边伸出的地形分开两湾。",
        outline: [[-1, -0.18], [-0.85, -0.75], [-0.54, -1], [-0.24, -0.82], [-0.08, -0.34], [0.08, -0.40],
            [0.34, -0.93], [0.75, -0.71], [1, -0.31], [0.96, 0.39], [0.71, 0.86], [0.36, 1],
            [0.14, 0.84], [-0.04, 0.36], [-0.22, 0.43], [-0.48, 0.86], [-0.83, 0.67], [-0.98, 0.32]],
    },
    island: {
        name: "带岛湖", width: 32, depth: 24, drop: 0.80, bank: 0.89, stone: false,
        note: "偏心小岛占据部分水面；水网格真正挖空，岛坡与水面贴合。",
        outline: [[-1, -0.20], [-0.82, -0.67], [-0.48, -0.91], [-0.16, -0.78], [0.12, -1], [0.51, -0.91],
            [0.83, -0.63], [0.94, -0.13], [1, 0.21], [0.72, 0.55], [0.61, 0.87], [0.26, 1],
            [-0.07, 0.81], [-0.46, 0.88], [-0.80, 0.60], [-0.89, 0.24]],
    },
    octagon: {
        name: "八角石池", width: 11, depth: 11, drop: 0.48, bank: 0.89, stone: true,
        note: "八边规整，削角与较宽的石压顶让它区别于矩形方池。",
        outline: [[-1, -0.42], [-0.42, -1], [0.42, -1], [1, -0.42], [1, 0.42], [0.42, 1], [-0.42, 1], [-1, 0.42]],
    },
    mirror: {
        name: "长条镜池", width: 23, depth: 5.5, drop: 0.22, bank: 0.92, stone: true,
        note: "细长水轴配深青水色，压低水纹，突出开阔平静的水面。",
        outline: [[-1, -0.70], [-0.91, -1], [0.91, -1], [1, -0.70], [1, 0.70], [0.91, 1], [-0.91, 1], [-1, 0.70]],
    },
    crescent: {
        name: "月牙湾", width: 29, depth: 18, drop: 0.70, bank: 0.88, stone: false,
        note: "一侧岸地深切进入水面，两端绕过内湾，正俯视能看出月牙轮廓。",
        outline: [[-1, -0.48], [-0.62, -0.90], [-0.11, -1], [0.43, -0.87], [0.82, -0.57], [1, -0.04],
            [0.96, 0.43], [0.91, 1], [0.44, 0.60], [0.16, 0.24], [-0.02, 0.14], [-0.23, 0.26],
            [-0.60, 0.65], [-0.86, 0.89], [-0.97, 0.34]],
    },
    wetland: {
        name: "浅滩湿地", width: 25, depth: 17, drop: 0.24, bank: 0.81, stone: false,
        note: "岸坡低缓，浅水带比园池更宽，用青绿和暖沙色区分浅滩与深水。",
        outline: [[-1, -0.20], [-0.83, -0.59], [-0.51, -0.48], [-0.37, -0.85], [-0.05, -1], [0.31, -0.73],
            [0.63, -0.85], [1, -0.44], [0.91, -0.06], [0.68, 0.24], [0.72, 0.59], [0.34, 1],
            [-0.15, 0.77], [-0.39, 0.88], [-0.65, 0.56], [-0.87, 0.32]],
    },
    twinIslands: {
        name: "双岛湖", width: 36, depth: 22, drop: 0.82, bank: 0.89, stone: false,
        note: "两座大小不同的岛错开布置，岛间水道保持贯通，水面分别给两座岛挖空。",
        outline: [[-1, -0.19], [-0.77, -0.75], [-0.43, -1], [-0.04, -0.86], [0.37, -0.92], [0.86, -0.54],
            [1, 0.05], [0.86, 0.65], [0.51, 0.89], [0.13, 1], [-0.36, 0.82], [-0.87, 0.52]],
    },
} as const;

export type WaterBodyKind = keyof typeof WATER_BODIES;
export const WATER_BODY_KINDS = Object.keys(WATER_BODIES) as WaterBodyKind[];
export type WaterBodySpec = { kind: WaterBodyKind; width?: number; depth?: number; drop?: number };

const islandsByKind: Partial<Record<WaterBodyKind, { center: Point; shore: readonly Point[] }[]>> = {
    island: [{ center: [0.16, 0], shore: island }],
    twinIslands: [
        { center: [-0.17, -0.065], shore: [[-0.30, -0.06], [-0.25, -0.19], [-0.12, -0.17], [-0.055, -0.08], [-0.11, 0.05], [-0.24, 0.055]] },
        { center: [0.19, 0.082], shore: [[0.12, 0.09], [0.15, 0.015], [0.234, 0.005], [0.28, 0.07], [0.225, 0.16], [0.15, 0.17]] },
    ],
};

const waterStyle: Partial<Record<WaterBodyKind, { shallow: string; deep: string; interior: number; ripple?: boolean }>> = {
    mirror: { shallow: "#597e80", deep: "#31545d", interior: 0.93, ripple: false },
    crescent: { shallow: "#8ea999", deep: "#407a82", interior: 0.85 },
    wetland: { shallow: "#a8ac7f", deep: "#567f70", interior: 0.62 },
};

function positive(value: number, name: string) {
    if (!(Number.isFinite(value) && value > 0)) throw new RangeError(`${name} must be positive and finite`);
    return value;
}

/** Width and depth describe the land-side footprint in meters. Water lies `drop` meters below grade. */
export function planWaterBody(spec: WaterBodySpec) {
    const form = WATER_BODIES[spec.kind];
    const width = positive(spec.width ?? form.width, "width");
    const depth = positive(spec.depth ?? form.depth, "depth");
    const drop = positive(spec.drop ?? form.drop, "drop");
    const footprint: Point[] = form.outline.map(([x, z]) => [x * width / 2, z * depth / 2]);
    const shoreline: Point[] = footprint.map(([x, z]) => [x * form.bank, z * form.bank]);
    const scalePoint = ([x, z]: Point): Point => [x * width, z * depth];
    const islands = (islandsByKind[spec.kind] ?? []).map(({ center, shore }) => ({
        center: scalePoint(center),
        shore: shore.map(scalePoint),
    }));
    return { kind: spec.kind, width, depth, drop, footprint, shoreline, islands };
}

type Plan = ReturnType<typeof planWaterBody>;
type Ring = { points: readonly Point[]; y: number; color: THREE.Color };
const tint = (color: string) => new THREE.Color(color);

function makeSurface(rings: Ring[], faces: (triangle: (a: number, b: number, c: number) => void) => void) {
    const positions: number[] = [];
    const colors: number[] = [];
    const uv: number[] = [];
    for (const { points, y, color } of rings) for (const [x, z] of points) {
        positions.push(x, y, z);
        colors.push(color.r, color.g, color.b);
        uv.push(x / 6, z / 6);
    }
    const indices: number[] = [];
    faces((a, b, c) => {
        const ax = positions[b * 3] - positions[a * 3], az = positions[b * 3 + 2] - positions[a * 3 + 2];
        const bx = positions[c * 3] - positions[a * 3], bz = positions[c * 3 + 2] - positions[a * 3 + 2];
        if (az * bx - ax * bz > 0) indices.push(a, b, c);
        else indices.push(a, c, b);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

type Triangle = (a: number, b: number, c: number) => void;
function band(triangle: Triangle, count: number, a: number, b: number) {
    for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        triangle(a + i, a + j, b + i);
        triangle(b + i, a + j, b + j);
    }
}

function fill(triangle: Triangle, outer: readonly Point[], holes: readonly (readonly Point[])[], offset: number) {
    const vectors = (points: readonly Point[]) => points.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(vectors(outer), holes.map(vectors))) {
        triangle(offset + a, offset + b, offset + c);
    }
}

function contract(points: readonly Point[], scale: number, cx = 0, cz = 0): Point[] {
    return points.map(([x, z]) => [cx + (x - cx) * scale, cz + (z - cz) * scale]);
}

let waterMaterial: THREE.MeshBasicMaterial | undefined;
function getWaterMaterial() {
    if (waterMaterial) return waterMaterial;
    // A single tiny repeat tile, shared across all water bodies. No reflection pass or animation.
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        const x = i * Math.PI * 2 / size, z = j * Math.PI * 2 / size;
        const wave = Math.sin(5 * z + 1.3 * Math.sin(x + z)) + 0.5 * Math.sin(x - 3 * z);
        const k = (j * size + i) * 4;
        data[k] = data[k + 1] = data[k + 2] = 242 + wave * 8;
        data[k + 3] = 255;
    }
    const map = new THREE.DataTexture(data, size, size);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    waterMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, map });
    return waterMaterial;
}

const groundMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
const calmWaterMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Ground must be cut to `plan.footprint` rather than drawn across the recessed water. */
export function buildWaterBody(spec: WaterBodySpec) {
    const plan = planWaterBody(spec);
    const { kind, width, depth, footprint, shoreline, islands, drop } = plan;
    const stone = WATER_BODIES[kind].stone;
    const n = shoreline.length;
    const style = waterStyle[kind];
    const deep = tint(style?.deep ?? "#3d7274");
    const shallow = tint(style?.shallow ?? (stone ? "#5e8b86" : "#7b9f88"));
    // The hand-authored outlines are radial about their respective centers, so nested bands do not cross.
    const interior = contract(shoreline, style?.interior ?? (stone ? 0.91 : 0.84));
    const islandShallows = islands.map(({ shore, center }) => contract(shore, 1.24, ...center));
    const water = new THREE.Mesh(makeSurface([
        { points: shoreline, y: -drop, color: shallow },
        { points: interior, y: -drop, color: deep },
        ...islandShallows.map((points) => ({ points, y: -drop, color: deep })),
        ...islands.map(({ shore }) => ({ points: shore, y: -drop, color: shallow })),
    ], (triangle) => {
        band(triangle, n, 0, n);
        const islandVertices = islands.reduce((sum, { shore }) => sum + shore.length, 0);
        let offset = 2 * n;
        for (const { shore } of islands) {
            band(triangle, shore.length, offset, offset + islandVertices);
            offset += shore.length;
        }
        fill(triangle, interior, islandShallows, n);
    }), style?.ripple === false ? calmWaterMaterial : getWaterMaterial());
    const rim = contract(footprint, 0.935);
    const bank = new THREE.Mesh(makeSurface([
        { points: footprint, y: 0, color: tint(stone ? "#a69d86" : "#a6a57c") },
        ...(stone ? [{ points: rim, y: 0, color: tint("#c0b69c") }] : []),
        { points: shoreline, y: -drop, color: tint(stone ? "#797b6c" : "#88865f") },
    ], (triangle) => {
        band(triangle, n, 0, n);
        if (stone) band(triangle, n, n, 2 * n);
    }), groundMaterial);
    water.name = "water";
    bank.name = "bank";
    const group = new THREE.Group();
    group.add(water, bank);
    for (const { shore, center } of islands) {
        const hilltop = contract(shore, 0.56, ...center);
        const hill = new THREE.Mesh(makeSurface([
            { points: shore, y: -drop, color: tint("#88865f") },
            { points: hilltop, y: Math.min(width, depth) * 0.042, color: tint("#a6a57c") },
        ], (triangle) => {
            band(triangle, shore.length, 0, shore.length);
            fill(triangle, hilltop, [], shore.length);
        }), groundMaterial);
        hill.name = "island";
        group.add(hill);
    }
    return { group, plan };
}
