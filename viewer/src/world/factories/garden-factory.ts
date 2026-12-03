import * as THREE from "three";
import { buildOpenBuilding, type OpenBuildingKind } from "../architecture/prototypes/open-buildings.ts";
import { buildPlantBatch, getPlantGeometry, type PlantKind, type PlantPlacement } from "../vegetation/plant-factory.ts";
import { buildWaterBody, type WaterBodyKind } from "./water-body-factory.ts";

type Point = readonly [x: number, z: number];
type Pond = readonly [kind: WaterBodyKind, x: number, z: number, width: number, depth: number];
type Hill = readonly [x: number, z: number, width: number, depth: number, height: number, rotation: number];
type Plant = readonly [kind: PlantKind, x: number, z: number, height: number, onIsland?: true];
type Route = { width: number; points: readonly Point[] };
type Bridge = { x: number; width: number; halfSpan: number; rise: number };
type Pavilion = readonly [kind: OpenBuildingKind, x: number, z: number, width: number, depth: number, turn?: number];
type Meadow = readonly [x: number, z: number, width: number, depth: number, color: "gold" | "cream" | "pink" | "violet"];
type Layout = {
    name: string;
    width: number;
    depth: number;
    note: string;
    pond: Pond;
    hills: readonly Hill[];
    plants: readonly Plant[];
    routes: readonly Route[];
    bridge?: Bridge;
    pavilion?: Pavilion;
    shoreStones?: readonly number[];
    lilies?: readonly Point[];
    meadows: readonly Meadow[];
};

// X/Z meters, south (entry side) is positive Z. These are compositions, not scaled copies.
export const GARDENS = {
    courtyard: {
        name: "叠石小院", width: 12, depth: 9,
        note: "矮墙围出石院，进门先见石池，后景以横展石台托起双峰和红梅。",
        pond: ["octagon", -0.2, 0.25, 5.4, 4.0],
        hills: [[-0.8, -2.75, 4.8, 2.05, 2.95, -0.15]],
        plants: [["plum", 3.1, -2.45, 2.55], ["rounded", -4.4, -2.8, 1.0],
            ["flowering", 3.5, 1.55, 0.82], ["spreading", -3.9, 0.1, 0.68],
            ["purpleShrub", 4.5, -0.6, 0.75], ["rounded", -3.6, 2.65, 0.74], ["flowering", -2.05, 3.3, 0.58],
            ["cypress", -4.48, -1.85, 2.7], ["apricot", 4.65, 0.75, 1.82], ["osmanthus", -4.7, 2.4, 1.55]],
        meadows: [[-3.7, 0.9, 1.65, 1.8, "cream"], [3.05, 0.0, 1.1, 2.75, "violet"], [-2.2, 3.35, 2.0, 1.1, "pink"]],
        routes: [{ width: 1.05, points: [[0, 4.5], [0, 3.15], [2.8, 3.15], [3.5, 2.7]] }],
    },
    pondCourt: {
        name: "曲池石庭", width: 20, depth: 14,
        note: "曲池偏置，石径从低岸绕到方亭；北侧叠石成坡，南岸以碎石和荷叶收边。",
        pond: ["garden", -1.3, -0.4, 10.8, 7.2],
        hills: [[-4.25, -4.72, 5.4, 3.0, 3.65, 0.24], [0.9, 3.55, 3.5, 1.7, 1.55, -0.2]],
        pavilion: ["squarePavilion", 2.1, -5.1, 2.4, 2.05, Math.PI / 2],
        shoreStones: [0, 1, 7, 10, 11, 12],
        lilies: [[-4.9, -0.85], [-4.55, 0.5], [1.5, 0.65]],
        plants: [["willow", -6.45, 2.7, 3.3], ["apricot", 6.1, -4.45, 3.3],
            ["pine", -6.85, -4.38, 3.25], ["flowering", -3.4, 4.8, 1.0], ["spreading", -7.7, -0.1, 0.83],
            ["purpleShrub", 6.1, -3.1, 1.15], ["rounded", 5.7, 4.4, 1.1],
            ["flowering", -5.7, -3.55, 0.66], ["rounded", 0, -4.24, 0.75], ["plum", 6.9, 0.35, 2.45],
            ["ginkgo", -8.5, 0.85, 2.75], ["osmanthus", -6.8, 4.75, 2.05], ["cypress", 7.55, 3.65, 2.9],
            ["crabapple", 7.5, -1.1, 2.55], ["rounded", 7.75, 1.95, 1.0], ["purpleShrub", -2.6, 5.5, 0.92]],
        meadows: [[-6.6, 1.35, 2, 3.7, "gold"], [-3.3, 4.7, 4.3, 1.65, "violet"],
            [6.8, 2.3, 2.65, 4.0, "pink"], [3.8, -3.5, 2.9, 2.6, "cream"], [-7.1, -3.65, 1.75, 2.2, "cream"]],
        routes: [{ width: 1.3, points: [[1.7, 7], [1.7, 6.35], [3.85, 5.05], [4.65, 2.25], [5.3, -0.8], [4.9, -3.5], [3.7, -5.1]] }],
    },
    bridgeGarden: {
        name: "镜池跨桥园", width: 30, depth: 21,
        note: "带石栏的拱桥跨过长镜池，桥北一侧见长亭，另一侧抬起松石山脊。",
        pond: ["mirror", 0, 0, 21, 6],
        hills: [[4.6, -5.8, 9.7, 4.5, 5.15, 0.25], [-8.9, 5.9, 5.8, 3.5, 2.75, -0.25]],
        pavilion: ["longPavilion", -8.5, -7.3, 5.05, 2.55, Math.PI / 2],
        plants: [["pine", 8.1, -7.4, 4.7], ["cypress", 1.1, -8.2, 4.6], ["ginkgo", -12, -6.0, 4.15],
            ["willow", 10.9, 4.7, 4.8], ["crabapple", 3.7, 5.5, 3.55], ["plum", -7, 7.9, 2.65],
            ["spreading", 8.75, -4.4, 1.1], ["flowering", -6.2, -4.65, 1.05], ["rounded", 1.6, 7.9, 0.95],
            ["rounded", -5.15, 5.22, 1.05], ["purpleShrub", -10.25, 8.5, 1.1], ["apricot", 8.3, 8.1, 3.55],
            ["cypress", -12.6, 3.15, 3.95], ["osmanthus", -11.8, 7.1, 2.45], ["ginkgo", 12.05, -3.7, 4.4],
            ["pine", 10.0, -7.9, 3.75], ["crabapple", 11.4, 8.15, 2.85], ["willow", -12.05, -0.9, 3.8],
            ["flowering", 5.0, 7.25, 0.95], ["rounded", -4.5, -5.1, 0.74]],
        meadows: [[-10.2, 7.1, 4.5, 3.1, "violet"], [-6.2, 4.1, 4.7, 1.3, "cream"], [4.05, 5.7, 5.4, 3.8, "pink"],
            [10.9, 6.35, 4.4, 4.2, "gold"], [11.2, -6.25, 4.7, 3.6, "cream"], [-11.9, 0, 1.8, 5.2, "violet"]],
        routes: [
            { width: 1.75, points: [[2.7, 10.5], [2.7, 9.8], [0.1, 8.9], [-2, 6.8], [-2, 4]] },
            { width: 1.75, points: [[-2, -4], [-2, -5.9], [-3.6, -7.3], [-6.55, -7.3]] },
        ],
        bridge: { x: -2, width: 1.75, halfSpan: 4, rise: 1.15 },
    },
    islandGarden: {
        name: "岛峰环池园", width: 42, depth: 30,
        note: "岛峰、松石长坡与岸边方亭相望。环路串起看水停留点，但不登岛。",
        pond: ["island", -1, -1, 27, 19],
        hills: [[-12.5, -9.75, 8.6, 4.4, 5.55, -0.38], [12.1, 8.3, 5.1, 2.4, 2.55, 0.35]],
        pavilion: ["squarePavilion", 11, -11.8, 3.5, 3.15, 0.42],
        shoreStones: [0, 1, 2, 5, 6, 8, 9, 12, 14, 15],
        lilies: [[-10, -1.6], [-8.9, -2.8], [-7.75, -3.35], [-4.6, 4.45], [6.1, 3.35]],
        plants: [["pine", -11.0, -12.2, 4.65], ["pine", 4.65, -0.75, 2.6, true], ["willow", -13.9, 4.6, 4.8],
            ["willow", 11.6, -6.0, 4.55], ["ginkgo", 12.1, 10.2, 4.9], ["apricot", -6.6, 8.85, 3.65],
            ["elm", 16.7, -9.0, 5.5], ["plum", -17.8, 5.0, 3.25], ["spreading", -17, -7.8, 1.45],
            ["flowering", 10.8, 3.6, 1.25], ["purpleShrub", -8.2, 11.9, 1.2], ["rounded", 6.4, 11.9, 1.45],
            ["cypress", -15.3, -11.6, 3.5], ["rounded", -7.7, -9.7, 1.12], ["flowering", 6.5, -10.5, 1.06],
            ["apricot", 16.35, 9.55, 3.65], ["spreading", -18.65, -0.25, 0.74],
            ["ginkgo", -18.4, -4.2, 3.75], ["osmanthus", -15.6, 8.7, 2.55], ["apricot", -10.0, 11.7, 2.65],
            ["pine", -5.4, -12.1, 4.4], ["ginkgo", -1.6, -12.75, 4], ["cypress", 4.8, -13.3, 3.65],
            ["plum", 17.7, 2.65, 3.25], ["osmanthus", 17.8, 6.0, 2.55], ["crabapple", 4.45, 12.6, 2.7]],
        meadows: [[-16.9, 5.6, 4.4, 4.75, "pink"], [-7.9, 8.9, 6, 3.35, "cream"], [4.6, 9.6, 6.5, 2.3, "violet"],
            [11.95, 4.5, 3.4, 5.6, "gold"], [17.0, 3.55, 3.7, 6.8, "cream"], [-8.5, -10.45, 6.8, 2.8, "gold"],
            [5.15, -10.45, 7.0, 3.6, "pink"], [-18.65, -1.1, 2.8, 5.5, "violet"]],
        routes: [
            { width: 1.9, points: [[0, 15], [0, 10.65]] },
            { width: 1.9, points: [[0, 10.65], [8.5, 10.65], [15.5, 6.7], [16, -3.7], [13, -9.2],
                [6.6, -12.7], [-4, -12.7], [-13, -12.7], [-16.8, -5.6], [-16.8, 3.7], [-12.2, 8.5], [-6.3, 10.65], [0, 10.65]] },
        ],
    },
    twinBayGarden: {
        name: "双湾山水园", width: 58, depth: 38,
        note: "两道石岭夹出连通水道，前岸长亭面向石岬；西湾聚荷、东湾留开阔水面。",
        pond: ["bays", 0, -1.6, 37, 21],
        hills: [[-14, -11.8, 14.1, 6.5, 7.9, 0.26], [13.15, -11.35, 12.4, 5.6, 5.6, -0.28],
            [0.1, 3.2, 5.15, 3.8, 3.3, -0.12]],
        pavilion: ["longPavilion", 6.15, 16.35, 6.4, 2.65, Math.PI],
        shoreStones: [0, 1, 2, 5, 6, 8, 10, 12, 13, 15, 17],
        lilies: [[-14.5, -1.2], [-13.1, -2.2], [-11.9, -2.85], [-12.9, -0.1], [-10.1, 3.55], [9.6, 5.15]],
        plants: [["pine", -20.1, -12.5, 5.6], ["pine", -9.1, -15.1, 5.2], ["cypress", -14.3, -15.8, 5.5],
            ["elm", 20.05, -8.2, 6.3], ["pine", 10.2, -14.5, 4.9], ["ginkgo", 16.6, -15, 5.8],
            ["willow", -17.8, 6.85, 5.5], ["willow", 18.5, 7.1, 5.5], ["crabapple", -12.1, 11.15, 4.25],
            ["apricot", 12.2, 11.65, 4.4], ["rounded", -5.8, 8.8, 1.5], ["flowering", 4.4, 9.5, 1.4],
            ["plum", 22.7, 12.5, 3.4], ["osmanthus", -22.3, 10.4, 2.5], ["spreading", -22, -2.2, 1.5],
            ["cypress", -7, -13.1, 4.65], ["ginkgo", -21, 13.7, 4.1], ["pine", 19.6, -14.5, 5.3],
            ["rounded", -7.4, -12.8, 1.05], ["flowering", 7.55, -12.7, 1.05], ["purpleShrub", 10.7, 16.9, 1.16],
            ["rounded", 2.9, 9.25, 1.1], ["cypress", -22.25, -8.15, 4.1], ["plum", -5.1, 15.8, 3.4],
            ["pine", -24, -12.6, 5.35], ["ginkgo", -24.55, -4.25, 4.2], ["apricot", -24.15, 3.85, 3.95],
            ["crabapple", -17.1, 14.65, 4.2], ["osmanthus", -11.3, 16.15, 3],
            ["pine", 1.75, -13.7, 5.4], ["willow", -1.85, -8.65, 4.75],
            ["pine", 24, -10.65, 5.65], ["ginkgo", 24.9, -0.6, 4.7], ["apricot", 24.05, 4.35, 4.1],
            ["plum", 15.55, 16.5, 3.75], ["osmanthus", 19.7, 11.3, 2.75], ["willow", 4.85, -12.6, 4.1]],
        meadows: [[-22.4, 1.35, 4.9, 9.2, "violet"], [-17.6, 9.0, 5.4, 5.9, "cream"], [-11.1, 10.5, 7.8, 5.7, "pink"],
            [-9.8, 15.75, 8.2, 3.1, "gold"], [-4.3, 8.0, 6.0, 5.05, "gold"], [3.35, 8.3, 4.8, 3.2, "violet"],
            [10.7, 10.8, 7.15, 5.0, "cream"], [19.5, 8.25, 5.75, 6.35, "pink"], [24.0, -2.0, 4.75, 9.3, "gold"],
            [2.85, -9.8, 7.06, 7.7, "cream"], [-10.85, -9.96, 5.5, 5.9, "gold"], [11.6, -9.8, 5.8, 5.5, "violet"]],
        routes: [
            { width: 2.15, points: [[0, 19], [0, 11.6], [0.2, 7.8], [1.7, 6.8]] },
            { width: 2.15, points: [[0, 11.6], [-8.3, 13.6], [-16.05, 11.8], [-21.9, 6.85], [-22.65, -5.85], [-19.8, -9.2]] },
            { width: 2.15, points: [[0, 11.6], [7.9, 14.1], [16.35, 13.4], [22.25, 8.2], [23.5, -3.6], [21.55, -10.35]] },
        ],
    },
} as const satisfies Record<string, Layout>;
export type GardenKind = keyof typeof GARDENS;
export const GARDEN_KINDS = Object.keys(GARDENS) as GardenKind[];
export type GardenSpec = { kind: GardenKind; scale?: number; groundMaterial?: THREE.Material; pathMaterial?: THREE.Material };

const topMaterial = new THREE.MeshStandardMaterial({ color: "#a6a57c", roughness: 1 });
const earthMaterial = new THREE.MeshStandardMaterial({ color: "#91846b", roughness: 1 });
const pathMaterial = new THREE.MeshStandardMaterial({ color: "#d7c3a0", roughness: 1 });
const stoneMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
const bridgeMaterial = new THREE.MeshStandardMaterial({ color: "#b3a38a", roughness: 1 });
const copingMaterial = new THREE.MeshStandardMaterial({ color: "#c9bda6", roughness: 1 });
const wallMaterial = new THREE.MeshStandardMaterial({ color: "#b29f7d", roughness: 1 });
const tileMaterial = new THREE.MeshStandardMaterial({ color: "#535e59", roughness: 1 });
const softPlantMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
const cube = new THREE.BoxGeometry();
const BASE_DEPTH = 1;

function land(width: number, depth: number, opening: readonly Point[], surface: THREE.Material = topMaterial) {
    const w = width / 2, d = depth / 2;
    const shape = new THREE.Shape([new THREE.Vector2(-w, -d), new THREE.Vector2(w, -d), new THREE.Vector2(w, d), new THREE.Vector2(-w, d)]);
    shape.holes.push(new THREE.Path(opening.map(([x, z]) => new THREE.Vector2(x, -z))));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: BASE_DEPTH, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, -BASE_DEPTH, 0);
    return new THREE.Mesh(geometry, [surface, earthMaterial]);
}

function paths(routes: readonly Route[], surface: THREE.Material = pathMaterial) {
    const vertices: number[] = [];
    const indices: number[] = [];
    for (const { width, points } of routes) {
        const row = vertices.length / 3;
        const closed = points[0][0] === points.at(-1)?.[0] && points[0][1] === points.at(-1)?.[1];
        const count = closed ? points.length - 1 : points.length;
        const normal = ([ax, az]: Point, [bx, bz]: Point) => new THREE.Vector2(az - bz, bx - ax).normalize();
        for (let i = 0; i < count; i++) {
            const p = points[i];
            const incoming = i > 0 || closed ? normal(points[(i + count - 1) % count], p) : normal(p, points[1]);
            const outgoing = i < count - 1 || closed ? normal(p, points[(i + 1) % count]) : incoming;
            const miter = incoming.clone().add(outgoing).normalize();
            miter.multiplyScalar(width / (2 * Math.max(0.55, miter.dot(incoming))));
            vertices.push(p[0] - miter.x, 0.025, p[1] - miter.y, p[0] + miter.x, 0.025, p[1] + miter.y);
            if (i < count - 1 || closed) {
                const a = row + 2 * i, b = row + 2 * ((i + 1) % count);
                indices.push(a, a + 1, b, b, a + 1, b + 1);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, surface);
}

function archedCrossing({ x, width, halfSpan, rise }: Bridge) {
    const top: Point[] = [[-1, 0.025], [-0.69, 0.39], [-0.34, 0.83], [0, 1], [0.34, 0.83], [0.69, 0.39], [1, 0.025]];
    const bottom: Point[] = [[1, -0.42], [0.78, -0.42], [0.58, 0.19], [0.30, 0.52], [0, 0.72],
        [-0.30, 0.52], [-0.58, 0.19], [-0.78, -0.42], [-1, -0.42]];
    const shape = new THREE.Shape([...top, ...bottom].map(([z, y]) => new THREE.Vector2(z * halfSpan, y * rise)));
    function sweep(profile: THREE.Shape, cross: number, breadth: number, material: THREE.Material) {
        const geometry = new THREE.ExtrudeGeometry(profile, { depth: breadth, bevelEnabled: false });
        geometry.rotateY(-Math.PI / 2);
        geometry.translate(cross + breadth / 2, 0, 0);
        return new THREE.Mesh(geometry, material);
    }
    const group = new THREE.Group();
    group.add(sweep(shape, x, width, bridgeMaterial));
    const rail = top.map(([z, y]) => new THREE.Vector2(z * halfSpan, y * rise - 0.01));
    const railShape = new THREE.Shape([...rail, ...[...rail].reverse().map(({ x, y }) => new THREE.Vector2(x, y + 0.34))]);
    for (const side of [-1, 1]) group.add(sweep(railShape, x + side * (width / 2 - 0.105), 0.21, copingMaterial));
    return group;
}

function rockGeometry(variant: number) {
    const sides = 7;
    const vertices: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const tones = ["#777873", "#8a8980", "#9a9a8e"].map((tint) => new THREE.Color(tint));
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < sides; i++) {
        const phi = (i / sides + variant / 17) * Math.PI * 2 + layer * 0.16;
        const r = [1, 0.88, 0.48][layer] * (0.83 + 0.14 * Math.sin(i * 7.7 + variant + layer));
        const y = [0, 0.42, 0.89][layer] + (layer ? 0.09 * Math.sin(i * 4.3 + variant) : 0);
        vertices.push(Math.cos(phi) * r + layer * 0.06, y, Math.sin(phi) * r - layer * 0.045);
        const color = tones[layer].clone().multiplyScalar(0.90 + 0.14 * Math.sin(i * 2.3 + variant));
        colors.push(color.r, color.g, color.b);
        const a = layer * sides + i, b = layer * sides + (i + 1) % sides;
        if (layer < 2) indices.push(a, a + sides, b, b, a + sides, b + sides);
        else if (i > 0 && i < sides - 1) indices.push(layer * sides, b, a);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

const rocks = Array.from({ length: 3 }, (_, i) => rockGeometry(i));
// Local offsets, radii and heights. Low toe stones break up the silhouette of the two upright peaks.
const fragments = [
    [-0.05, -0.12, 0.53, 0.46, 0.54, 0.02],
    [-0.14, -0.10, 0.30, 0.40, 1, -0.15],
    [0.17, 0.02, 0.29, 0.39, 0.79, 0.47],
    [-0.36, 0.06, 0.21, 0.36, 0.58, -0.4],
    [0.34, -0.06, 0.22, 0.34, 0.52, 0.19],
    [0.01, 0.28, 0.26, 0.30, 0.39, -0.22],
    [0.32, 0.25, 0.18, 0.23, 0.23, 0.60],
    [-0.26, 0.26, 0.18, 0.23, 0.31, -0.24],
    [-0.27, -0.34, 0.30, 0.24, 0.68, 0.07],
] as const;

type Rock = { shape: Hill; grade: number };
function rockwork(hills: readonly Rock[], shore: readonly Rock[]) {
    const group = new THREE.Group();
    const pose = new THREE.Object3D();
    for (const [variant, geometry] of rocks.entries()) {
        const individual = shore.filter((_, i) => i % rocks.length === variant);
        const batch = new THREE.InstancedMesh(geometry, stoneMaterial, hills.length * 3 + individual.length);
        let id = 0;
        function add(x: number, y: number, z: number, w: number, h: number, d: number, angle: number) {
            pose.position.set(x, y, z);
            pose.rotation.y = angle;
            pose.scale.set(w, h, d);
            pose.updateMatrix();
            batch.setMatrixAt(id++, pose.matrix);
        }
        for (const [hill, { shape: [x, z, w, d, h, angle], grade }] of hills.entries()) for (const i of [variant, variant + 3, variant + 6]) {
            const [ox, oz, rx, rz, dy, twist] = fragments[i];
            const c = Math.cos(angle), s = Math.sin(angle);
            const offset = (hill % 2 ? -ox : ox) * w;
            add(x + offset * c + oz * d * s, grade - 0.045, z - offset * s + oz * d * c, w * rx, h * dy, d * rz, angle + twist);
        }
        for (const { shape: [x, z, w, d, h, angle], grade } of individual) add(x, grade, z, w, h, d, angle);
        batch.instanceMatrix.needsUpdate = true;
        group.add(batch);
    }
    return group;
}

function shorelineRocks(opening: readonly Point[], shoreline: readonly Point[], drop: number, edges: readonly number[], size: number): Rock[] {
    return edges.flatMap((i, j) => {
        const next = (i + 1) % opening.length;
        return Array.from({ length: j % 3 === 0 ? 3 : 2 }, (_, k) => {
            const mix = 0.27 + k * 0.22;
            const amount = 0.20 + 0.25 * ((j + k) % 3);
            const point = (n: 0 | 1) => THREE.MathUtils.lerp(
                THREE.MathUtils.lerp(opening[i][n], opening[next][n], mix),
                THREE.MathUtils.lerp(shoreline[i][n], shoreline[next][n], mix),
                amount,
            );
            const r = size * (0.44 + 0.17 * ((j + k * 2) % 4));
            return {
                shape: [point(0), point(1), r, r * 0.68, r * (0.75 + 0.13 * (k % 3)),
                    -Math.atan2(opening[next][1] - opening[i][1], opening[next][0] - opening[i][0])],
                grade: -drop * amount - 0.07,
            };
        });
    });
}

function lilyPatches(centers: readonly Point[], y: number, radius: number) {
    const positions: number[] = [], colors: number[] = [];
    const green = ["#507750", "#6c8953", "#738d56", "#456c4a"].map((c) => new THREE.Color(c));
    const petal = new THREE.Color("#d49b9d");
    function triangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color) {
        for (const v of [a, b, c]) {
            positions.push(v.x, v.y, v.z);
            colors.push(color.r, color.g, color.b);
        }
    }
    for (const [j, [x, z]] of centers.entries()) for (let i = 0; i < 7; i++) {
        const angle = (i + j) * 2.39996;
        const orbit = radius * Math.sqrt(i / 6);
        const center = new THREE.Vector3(x + Math.cos(angle) * orbit, y + 0.028 + i * 0.002, z + Math.sin(angle) * orbit);
        const leaf = radius * (0.23 + 0.06 * ((i + j) % 3));
        const points = Array.from({ length: 6 }, (_, k) => {
            const phase = angle + Math.PI * k * 2 / 6;
            return center.clone().add(new THREE.Vector3(Math.cos(phase) * leaf, 0, Math.sin(phase) * leaf));
        });
        for (let k = 0; k < 5; k++) triangle(center, points[k + 1], points[k], green[(i + j) % 4]);
        if (i === 0 || (i === 4 && j % 2 === 0)) {
            const crown = center.clone().add(new THREE.Vector3(0, leaf * 0.46, 0));
            const petals = points.map((p) => p.lerp(center, 0.50).add(new THREE.Vector3(0, leaf * 0.64, 0)));
            for (let k = 0; k < 6; k++) triangle(center, petals[k], petals[(k + 1) % 6], petal);
            for (let k = 0; k < 6; k++) triangle(crown, petals[(k + 1) % 6], petals[k], petal);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, softPlantMaterial);
    mesh.name = "garden-lilies";
    return mesh;
}

function courtyardWalls() {
    const group = new THREE.Group();
    group.name = "garden-courtyard-walls";
    for (const [x, z, w, d] of [[0, -4.22, 11.5, 0.34], [-5.56, -0.9, 0.34, 6.4], [5.56, -2.52, 0.34, 3.05]]) {
        const wall = new THREE.Mesh(cube, wallMaterial);
        wall.position.set(x, 0.64, z);
        wall.scale.set(w, 1.28, d);
        const cap = new THREE.Mesh(cube, tileMaterial);
        cap.position.set(x, 1.31, z);
        cap.scale.set(w + 0.12, 0.15, d + 0.12);
        group.add(wall, cap);
    }
    return group;
}

const flowers = {
    gold: ["#d9ae52", "#e9c467"],
    cream: ["#e7d9b5", "#f7e6c8"],
    pink: ["#bf777d", "#de8f98"],
    violet: ["#9678a8", "#b99ac1"],
};

function plantMeadows(layout: Layout, opening: readonly Point[]) {
    const positions: number[] = [], colors: number[] = [];
    const leaves = ["#596f49", "#70824c", "#81915c", "#9a9e61"].map((color) => new THREE.Color(color));
    const tint = (palette: readonly string[]) => palette.map((color) => new THREE.Color(color));
    const accents = Object.fromEntries(Object.entries(flowers).map(([name, palette]) => [name, tint(palette)]));
    function face(color: THREE.Color, ...points: number[]) {
        positions.push(...points);
        for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
    }
    function onDryGround(x: number, z: number) {
        if (Math.abs(x) > layout.width / 2 - 0.32 || Math.abs(z) > layout.depth / 2 - 0.32) return false;
        let inPond = false;
        for (const [i, [a, b]] of opening.entries()) {
            const [c, d] = opening[(i + 1) % opening.length];
            if ((b > z) !== (d > z) && x < a + (c - a) * (z - b) / (d - b)) inPond = !inPond;
        }
        if (inPond) return false;
        if (layout.routes.some(({ width, points }) => points.slice(1).some(([bx, bz], i) => {
            const [ax, az] = points[i];
            const dx = bx - ax, dz = bz - az;
            const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
            return Math.hypot(x - ax - t * dx, z - az - t * dz) < width / 2 + 0.26;
        }))) return false;
        if (layout.hills.some(([cx, cz, w, d]) => Math.hypot((x - cx) / w, (z - cz) / d) < 0.42)) return false;
        if (layout.pavilion) {
            const [, cx, cz, w, d, turn = 0] = layout.pavilion;
            const dx = x - cx, dz = z - cz;
            if (Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) < w * 0.68
                && Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) < d * 0.8) return false;
        }
        return true;
    }
    const size = 0.72 + Math.sqrt(layout.width / 58) * 0.48;
    for (const [bed, [cx, cz, w, d, color]] of layout.meadows.entries()) {
        const count = Math.min(28, Math.max(10, Math.ceil(w * d * 1.7)));
        for (let i = 0; i < count; i++) {
            const angle = (i + 1) * 2.39996 + bed;
            const distance = Math.sqrt((i + 0.4) / count) / 2;
            const x = cx + Math.cos(angle) * w * distance, z = cz + Math.sin(angle) * d * distance;
            if (!onDryGround(x, z)) continue;
            const h = size * (0.18 + 0.10 * ((i + bed) % 4));
            const spread = size * (0.11 + 0.028 * (i % 4));
            for (let blade = 0; blade < 4; blade++) {
                const direction = angle + blade * 2.23, dx = Math.cos(direction), dz = Math.sin(direction);
                const base = h * (blade / 8 + 0.11);
                face(leaves[(i + blade + bed) % 4],
                    x - dz * base, 0.012, z + dx * base, x + dz * base, 0.012, z - dx * base,
                    x + dx * spread, h * (0.64 + 0.16 * blade), z + dz * spread);
            }
            if ((i + bed) % 4 === 0) continue;
            for (let stem = 0; stem < (i % 3 === 0 ? 2 : 1); stem++) {
                const hx = x + (stem - 0.4) * spread, hz = z + (stem - 0.3) * spread;
                const top = h + (stem ? 0.08 : 0.16) * size;
                face(leaves[0], x - 0.026, 0.02, z, x + 0.026, 0.02, z, hx, top, hz);
                const r = size * (0.082 + 0.021 * (i % 3));
                const petals = accents[color];
                face(petals[0], hx - r, top, hz - r, hx + r, top, hz - r, hx, top + r * 0.4, hz + r);
                face(petals[1], hx, top - r * 0.4, hz - r, hx + r, top, hz + r, hx - r, top + r * 0.55, hz + r);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, softPlantMaterial);
    mesh.name = "garden-flowerbeds";
    return mesh;
}

/** A complete site with its own ground cutout; X/Z centered and entry grade at local Y=0. */
export function buildGarden({ kind, scale = 1, groundMaterial, pathMaterial: routeMaterial }: GardenSpec) {
    if (!Number.isFinite(scale) || scale <= 0) throw new RangeError("scale must be positive and finite");
    const layout: Layout = GARDENS[kind];
    const { width, depth, pond: [waterKind, x, z, waterWidth, waterDepth] } = layout;
    const water = buildWaterBody({ kind: waterKind, width: waterWidth, depth: waterDepth });
    const opening = water.plan.footprint.map(([px, pz]): Point => [x + px, z + pz]);
    const ground = land(width, depth, opening, groundMaterial);
    ground.name = "garden-ground";
    water.group.name = "garden-water";
    water.group.position.set(x, 0, z);
    const hills = layout.hills.map((shape) => ({ shape, grade: 0 }));
    // If the layout has an island, set its rockwork onto the existing island's raised top.
    const islandGrade = Math.min(waterWidth, waterDepth) * 0.042;
    for (const { center: [ix, iz] } of water.plan.islands) {
        hills.push({ shape: [x + ix - 0.45, z + iz, 2.7, 1.9, 3.2, 0.3], grade: islandGrade });
    }
    const shore = water.plan.shoreline.map(([px, pz]): Point => [x + px, z + pz]);
    const bankRocks = shorelineRocks(opening, shore, water.plan.drop, layout.shoreStones ?? [], Math.min(0.92, waterDepth * 0.075));
    const relief = rockwork(hills, bankRocks);
    relief.name = "garden-rockwork";
    const route = paths(layout.routes, routeMaterial);
    route.name = "garden-paths";
    // Batch plants on the same grade together so elevated islands keep their own local floor.
    const plants = new THREE.Group();
    plants.name = "garden-plants";
    const byGrade = new Map<number, PlantPlacement[]>();
    for (const [i, [plant, px, pz, height, onIsland]] of layout.plants.entries()) {
        const elevation = onIsland ? islandGrade : 0;
        const items = byGrade.get(elevation) ?? [];
        const variant = i % 3;
        const { min, max } = getPlantGeometry(plant, variant).boundingBox!;
        const ratio = height / (max.y - min.y);
        items.push({
            kind: plant, x: px, z: pz, height, scale: 1, variant, rotation: i * 2.4,
            width: (max.x - min.x) * ratio * 0.72, depth: (max.z - min.z) * ratio * 0.72,
        });
        byGrade.set(elevation, items);
    }
    for (const [grade, placement] of byGrade) {
        const batch = buildPlantBatch(placement);
        batch.position.y = grade;
        plants.add(batch);
    }
    const group = new THREE.Group();
    group.name = layout.name;
    group.scale.setScalar(scale);
    group.add(ground, water.group, relief, route, plants, plantMeadows(layout, opening));
    if (layout.lilies) group.add(lilyPatches(layout.lilies, -water.plan.drop, Math.min(1.03, waterDepth * 0.084)));
    if (kind === "courtyard") group.add(courtyardWalls());
    if (layout.pavilion) {
        const [form, x, z, width, depth, turn = 0] = layout.pavilion;
        const pavilion = buildOpenBuilding(form, {
            width, depth, clearHeight: form === "squarePavilion" ? 2.05 : 2.45,
            rise: form === "squarePavilion" ? 1.13 : 1.32,
        }, tileMaterial);
        pavilion.name = "garden-pavilion";
        pavilion.position.set(x, 0, z);
        pavilion.rotation.y = turn;
        pavilion.traverse((part) => { part.castShadow = part.receiveShadow = false; });
        group.add(pavilion);
    }
    if (layout.bridge) {
        const bridge = archedCrossing(layout.bridge);
        bridge.name = "garden-bridge";
        group.add(bridge);
    }
    return { group, width: width * scale, depth: depth * scale, baseDepth: BASE_DEPTH * scale };
}
