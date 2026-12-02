import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Visual forms and display sizes, not a species list or evidence of planting in Tang Chang'an.
export const PLANTS = {
    elm: { name: "阔冠榆形", group: "乔木", note: "粗干分枝，树冠横展，适合做遮荫轮廓。" },
    willow: { name: "垂枝柳形", group: "乔木", note: "枝条外拱，窄束叶幕垂下，树冠下缘留有空隙。" },
    pine: { name: "层冠松形", group: "乔木", note: "弯干上挑，深绿树冠分成数层扁平叶台。" },
    cypress: { name: "尖塔柏形", group: "乔木", note: "冠幅窄，枝叶向上收尖，适合在树群里提起竖线。" },
    blossom: { name: "粉花小树", group: "花树", note: "矮干分叉，浅粉花团露出枝条，不预设具体树种。" },
    rounded: { name: "团簇灌木", group: "灌木", note: "大小团冠相互挤叠，外缘不修成整圆。" },
    spreading: { name: "横展灌丛", group: "灌木", note: "枝叶伏低向外伸，适合填在树下和路边。" },
    flowering: { name: "疏花灌丛", group: "灌木", note: "灰绿底团上点浅黄花簇，色彩低于粉花小树。" },
    ginkgo: { name: "金叶银杏形", group: "乔木", note: "黄绿冠幅上宽下窄，几片叶团向上张开。" },
    poplar: { name: "窄冠白杨形", group: "乔木", note: "浅灰直干，窄长的叶团向上聚合；与尖塔柏形相比，干更明显，冠色更浅。" },
    apricot: { name: "白花杏形", group: "花树", note: "短干撑起开张的杯形花冠，外缘四团白花抬高，中间留低。" },
    plum: { name: "疏枝红梅形", group: "花树", note: "曲干斜出，数团深红花在不同高度展开，露出空枝与留白。" },
    crabapple: { name: "绯花海棠形", group: "花树", note: "细长干托起一把横展的绯粉花伞，花冠低平，两边下垂。" },
    osmanthus: { name: "金桂形", group: "花树", note: "常绿圆冠上露出几处金黄小花团，远看仍以绿冠为主。" },
    purpleShrub: { name: "紫花丛", group: "灌木", note: "深绿底团上立起三束紫花，轮廓比贴地疏花丛更高。" },
    hedge: { name: "矮篱丛", group: "灌木", note: "三团沿一个方向连成矮篱，截面低圆，可顺路缘重复摆放。" },
} as const;

export type PlantKind = keyof typeof PLANTS;
export const PLANT_KINDS = Object.keys(PLANTS) as PlantKind[];
export const PLANT_VARIANTS = 3;
export const MAX_PLANT_TRIANGLES = 140;

type Point = [number, number, number];
const bark = ["#63503d", "#76604a", "#514638"];
const broad = ["#607d43", "#748b4d", "#516c3b", "#829551"];
const willow = ["#77894a", "#919e54", "#697e44", "#9aab61"];
const pine = ["#425b41", "#50694d", "#597458", "#69805a"];
const cypress = ["#38594a", "#476a52", "#51765b", "#5d7c5d"];
const pink = ["#bc7f79", "#d29a91", "#dfb3aa", "#edc9be"];
const shrub = ["#5e733f", "#71874b", "#809657", "#526939"];
const low = ["#566f4d", "#668258", "#779263", "#879e71"];
const cream = ["#c0a55d", "#d3bb77", "#e0cc97", "#e7d7ab"];
const gold = ["#a9913e", "#bdab49", "#b29d3d", "#cab550"];
const silverGreen = ["#637b51", "#789067", "#8a9c6d"];
const paleBark = ["#aaa18a", "#918775", "#b7af9b"];
const white = ["#ddd4b8", "#eae3cc", "#e3dbbd"];
const red = ["#8f414b", "#a64c58", "#b75e67"];
const coral = ["#b6707d", "#c9818f", "#d4989e"];
const violet = ["#826287", "#986d9b", "#a581a6"];

function seeded(seed: number) {
    let state = seed;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 2 ** 32;
    };
}

function sculpt(kind: PlantKind, variant: number) {
    const random = seeded(7919 * (PLANT_KINDS.indexOf(kind) + 1) + 4271 * variant);
    const parts: THREE.BufferGeometry[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const lean = (random() - 0.5) * 0.46;
    const range = (a: number, b: number) => THREE.MathUtils.lerp(a, b, random());
    const pick = (colors: string[]) => new THREE.Color(colors[Math.floor(random() * colors.length)]);

    function paint(g: THREE.BufferGeometry, color: THREE.Color) {
        const count = g.getAttribute("position").count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
        g.deleteAttribute("uv");
        g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        parts.push(g);
    }

    function limb(start: Point, end: Point, base: number, tip: number, colors = bark) {
        const a = new THREE.Vector3(...start);
        const b = new THREE.Vector3(...end);
        const dir = b.clone().sub(a);
        const g = new THREE.CylinderGeometry(tip, base, dir.length(), 4, 1, true);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
        const center = a.lerp(b, 0.5);
        g.translate(center.x, center.y, center.z);
        paint(g, pick(colors));
    }

    function tuft(
        at: Point, radii: Point, colors: string[], sides = 6,
        pitch = 0, yaw = range(0, 2 * Math.PI), pointed = false,
    ) {
        const vertices: number[] = [];
        const indices: number[] = [];
        if (pointed || sides === 4) {
            vertices.push(range(-0.24, 0.24), 1, range(-0.24, 0.24), 0, -0.85, 0);
            for (let i = 0; i < sides; i++) {
                const angle = i / sides * Math.PI * 2;
                const radius = range(0.85, 1.13);
                vertices.push(Math.cos(angle) * radius, range(-0.24, 0.24), Math.sin(angle) * radius);
                const current = i + 2;
                const next = (i + 1) % sides + 2;
                indices.push(0, next, current, 1, current, next);
            }
        } else {
            // Offset the two four-point rings for a fuller crown at the same 12 triangles.
            for (const [y, offset] of [[0.74, Math.PI / 4], [-0.65, 0]]) {
                for (let i = 0; i < 4; i++) {
                    const angle = offset + i * Math.PI / 2;
                    const r = range(0.86, 1.1);
                    vertices.push(Math.cos(angle) * r, y + range(-0.13, 0.13), Math.sin(angle) * r);
                }
            }
            indices.push(0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7);
            for (let i = 0; i < 4; i++) {
                const next = (i + 1) % 4;
                indices.push(i, next, next + 4, i, next + 4, i + 4);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
        g.setIndex(indices);
        g.scale(...radii);
        g.rotateZ(pitch);
        g.rotateY(yaw);
        g.translate(...at);
        g.computeVertexNormals();
        paint(g, pick(colors));
    }

    function trunk(nodes: Point[], radii: number[]) {
        for (let i = 1; i < nodes.length; i++) {
            limb(nodes[i - 1], nodes[i], radii[i - 1], radii[i]);
        }
    }

    function radial(count: number, draw: (angle: number, i: number) => void) {
        const start = range(0, 2 * Math.PI);
        for (let i = 0; i < count; i++) {
            draw(start + (i / count) * 2 * Math.PI + range(-0.23, 0.23), i);
        }
    }

    if (kind === "elm") {
        const fork: Point = [lean, 2.8, 0.18];
        trunk([[0, 0, 0], [-0.12, 1.4, 0], fork, [0.3, 5.7, -0.16]], [0.43, 0.31, 0.26, 0.08]);
        radial(4, (a) => {
            const x = Math.cos(a), z = Math.sin(a);
            const joint: Point = [x * 1.58, range(4.1, 4.9), z * 1.58];
            const tip: Point = [x * range(1.85, 2.45), joint[1] + range(0.75, 1.4), z * range(1.85, 2.45)];
            limb(fork, tip, 0.18, 0.04);
            tuft(tip, [range(1.95, 2.45), range(1.25, 1.65), range(1.8, 2.25)], broad);
        });
        tuft([0.08, 6.37, -0.12], [2.64, 1.75, 2.45], broad);
    } else if (kind === "willow") {
        const fork: Point = [lean - 0.26, 2.55, -0.18];
        trunk([[0, 0, 0], [-0.38, 1.44, 0.14], fork, [0.32, 5.25, -0.33]], [0.34, 0.23, 0.21, 0.07]);
        radial(5, (a) => {
            const x = Math.cos(a), z = Math.sin(a);
            const shoulder: Point = [x * 1.6, range(4.7, 5.9), z * 1.6];
            const tip: Point = [x * range(2.6, 3.15), shoulder[1] - range(0.05, 0.62), z * range(2.6, 3.15)];
            limb(fork, shoulder, 0.115, 0.03);
            tuft([tip[0] * 0.79, tip[1] - 1.12, tip[2] * 0.79], [0.92, range(1.6, 2.25), 0.81], willow, 6, -0.26, -a);
        });
        tuft([0.06, 5.38, -0.24], [2.65, 1.08, 2.45], willow);
    } else if (kind === "pine") {
        const middle: Point = [lean + 0.56, 2.35, -0.25];
        const shoulder: Point = [-0.34, 4.26, 0.42];
        trunk([[0, 0, 0], [0.41, 1.04, 0.11], middle, shoulder, [0.38, 6.3, 0.02]], [0.3, 0.26, 0.2, 0.136, 0.06]);
        radial(4, (a, i) => {
            const x = Math.cos(a), z = Math.sin(a), h = 2.93 + i * 0.66;
            const reach = 2.85 - i * 0.31;
            const tip: Point = [x * reach, h + 0.43, z * reach];
            limb(i < 2 ? middle : shoulder, tip, 0.13, 0.035);
            tuft(tip, [1.86, 0.53, 1.24], pine, 6, 0.08, -a);
        });
        tuft([0.49, 6.51, 0.02], [1.34, 0.47, 1.05], pine);
    } else if (kind === "cypress") {
        limb([0, 0, 0], [lean, 3.2, 0], 0.28, 0.12);
        tuft([lean, 3.86, 0], [1.2, 3.48, 1.1], cypress, 6, 0, 0, true);
        tuft([lean, 5.61, 0], [0.82, 3.26, 0.75], cypress, 6, 0, 0, true);
    } else if (kind === "blossom") {
        const fork: Point = [lean, 1.43, 0.07];
        trunk([[0, 0, 0], [-0.19, 0.8, 0.12], fork], [0.19, 0.135, 0.105]);
        radial(4, (a) => {
            const x = Math.cos(a), z = Math.sin(a);
            const joint: Point = [x * 0.88, range(2, 2.95), z * 0.88];
            const tip: Point = [x * 1.64, joint[1] + range(0.69, 1.03), z * 1.64];
            limb(fork, tip, 0.103, 0.022);
            tuft(tip, [range(1.08, 1.42), 0.86, range(1.07, 1.36)], pink);
        });
        tuft([lean, 3.82, 0], [1.42, 0.93, 1.36], pink);
    } else if (kind === "ginkgo") {
        const fork: Point = [lean, 3.55, 0];
        trunk([[0, 0, 0], fork, [lean * 1.3, 7.1, 0.18]], [0.31, 0.22, 0.06]);
        radial(4, (a) => {
            const x = Math.cos(a), z = Math.sin(a);
            const tip: Point = [x * range(1.45, 2.15), range(5.52, 6.85), z * range(1.35, 1.95)];
            limb(fork, tip, 0.13, 0.028);
            tuft(tip, [1.35, 1.12, 1.11], gold, 6, -0.43, -a);
        });
        tuft([lean, 7.15, 0], [1.48, 1.58, 1.24], gold);
    } else if (kind === "poplar") {
        limb([0, 0, 0], [lean, 6.9, 0.13], 0.27, 0.075, paleBark);
        tuft([lean, 6.04, 0], [0.98, 3.18, 0.96], silverGreen);
        radial(3, (a, i) => {
            tuft([Math.cos(a) * 0.53, 5.05 + i * 0.94, Math.sin(a) * 0.53], [0.73, range(1.57, 2.08), 0.66], silverGreen, 6, -0.12, -a);
        });
    } else if (kind === "apricot") {
        const fork: Point = [lean, 1.27, 0];
        limb([0, 0, 0], fork, 0.21, 0.15);
        radial(4, (a) => {
            const x = Math.cos(a), z = Math.sin(a);
            const elbow: Point = [x * 1.09, 1.94, z * 1.09];
            const tip: Point = [x * range(1.65, 2.15), range(2.54, 3.28), z * range(1.57, 2.09)];
            trunk([fork, elbow, tip], [0.112, 0.073, 0.025]);
            tuft(tip, [1.19, 0.76, 0.99], white, 6, -0.31, -a);
        });
        tuft([lean, 2.51, 0.12], [1.17, 0.64, 1.0], white);
    } else if (kind === "plum") {
        const lowFork: Point = [-0.52, 1.29, lean];
        const highFork: Point = [0.23, 2.46, -0.24];
        const tip: Point = [1.27, 3.45, -0.44 + lean];
        trunk([[0, 0, 0], lowFork, highFork, tip], [0.24, 0.17, 0.1, 0.021]);
        const clusters: ReadonlyArray<readonly [Point, Point, Point, number]> = [
            [lowFork, [-1.64, 1.91, 0.58], [-2.07, range(2.22, 2.63), 1.01], 0.91],
            [highFork, [0.8, 2.68, 0.9], [1.2, range(2.98, 3.34), 1.52], 0.84],
            [highFork, [-0.62, 2.91, -0.75], [-1.16, range(3.22, 3.69), -1.14], 0.73],
        ];
        for (const [from, elbow, end, width] of clusters) {
            trunk([from, elbow, end], [0.092, 0.055, 0.019]);
            tuft(end, [width, 0.52, width * 0.76], red);
        }
        tuft(tip, [0.86, 0.56, 0.69], red);
    } else if (kind === "crabapple") {
        const fork: Point = [lean, 2.64, 0];
        limb([0, 0, 0], fork, 0.19, 0.107);
        radial(4, (a) => {
            const x = Math.cos(a), z = Math.sin(a);
            const tip: Point = [x * 1.87, range(2.77, 3.07), z * 1.77];
            limb(fork, tip, 0.091, 0.025);
            tuft(tip, [1.14, 0.65, 0.99], coral, 6, 0.19, -a);
        });
        tuft([lean, 3.14, 0], [1.72, 0.88, 1.54], coral);
    } else if (kind === "osmanthus") {
        limb([0, 0, 0], [lean, 2.55, 0], 0.22, 0.1);
        tuft([lean, 2.75, 0], [1.57, 1.34, 1.45], pine);
        radial(3, (a, i) => {
            const x = Math.cos(a), z = Math.sin(a);
            const y = range(2.42, 2.96);
            tuft([x * 0.86, y, z * 0.79], [0.88, 0.88, 0.83], pine, 6, 0, -a);
            tuft([x * 1.28, y + (i === 0 ? 0.20 : 0.63), z * 1.17], [0.3, 0.18, 0.24], cream, 4);
        });
    } else if (kind === "purpleShrub") {
        tuft([lean, 0.38, 0], [1.26, 0.61, 0.94], low);
        radial(3, (a, i) => {
            const x = Math.cos(a), z = Math.sin(a);
            tuft([x * 0.75, 0.32, z * 0.61], [0.64, 0.49, 0.60], low);
            tuft([x * 0.71, 0.77 + i * 0.13, z * 0.53], [0.32, 0.54 + i * 0.08, 0.31], violet, 6, -0.19, -a, true);
        });
    } else if (kind === "hedge") {
        for (const x of [-1.14, 0, 1.14]) {
            tuft([x, 0.34, range(-0.09, 0.09)], [0.96, range(0.63, 0.73), 0.63], shrub, 6, 0, Math.PI / 8);
        }
    } else {
        const spread = kind === "spreading";
        const flower = kind === "flowering";
        const greens = spread || flower ? low : shrub;
        const height = spread ? 0.48 : flower ? 0.79 : 1.06;
        const reach = spread ? 1.45 : flower ? 1.06 : 0.94;
        tuft([lean, height * 0.48, 0.07], [0.98, height * 0.85, 0.84], greens);
        radial(4, (a, i) => {
            const x = Math.cos(a), z = Math.sin(a);
            const at: Point = [x * reach * range(0.63, 0.89), height * range(0.42, 0.59), z * reach * range(0.61, 0.85)];
            tuft(at, spread ? [1.0, 0.31, 0.59] : [0.78, at[1] * 1.18, 0.73], greens, 6, spread ? 0.12 : 0, -a);
            if (flower && i !== 3) {
                tuft([at[0], at[1] * 2.12, at[2]], [0.29, 0.12, 0.24], cream, 4);
            }
        });
    }

    const geometry = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    geometry.computeBoundingBox();
    return geometry;
}

const cache = new Map<string, THREE.BufferGeometry>();
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });

/** Shared geometry per visual form and stable variant. Origin at the root, in metres. */
export function getPlantGeometry(kind: PlantKind, variant = 0) {
    if (!Number.isInteger(variant) || variant < 0 || variant >= PLANT_VARIANTS) {
        throw new RangeError(`Plant variant must be in [0, ${PLANT_VARIANTS - 1}]`);
    }
    const key = `${kind}:${variant}`;
    let geometry = cache.get(key);
    if (!geometry) {
        geometry = sculpt(kind, variant);
        cache.set(key, geometry);
    }
    return geometry;
}

export type PlantSpec = {
    kind: PlantKind;
    variant?: number;
    /** Optional envelope dimensions in metres, along local X, Z, and Y respectively. */
    width?: number;
    depth?: number;
    height?: number;
};

function sizePlant(target: THREE.Object3D, geometry: THREE.BufferGeometry, spec: PlantSpec, scale = 1) {
    const { min, max } = geometry.boundingBox!;
    function factor(size: number | undefined, native: number) {
        if (size === undefined) return scale;
        if (!Number.isFinite(size) || size <= 0) throw new RangeError("Plant dimensions must be positive and finite");
        return scale * size / native;
    }
    target.scale.set(
        factor(spec.width, max.x - min.x),
        factor(spec.height, max.y - min.y),
        factor(spec.depth, max.z - min.z),
    );
}

/** Produce a plant with caller-selected shape and dimensions, reusing the unscaled geometry. */
export function buildPlant(spec: PlantSpec) {
    const mesh = new THREE.Mesh(getPlantGeometry(spec.kind, spec.variant), material);
    sizePlant(mesh, mesh.geometry, spec);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
}

export type PlantPlacement = PlantSpec & {
    x: number;
    z: number;
    scale: number;
    rotation: number;
};

export function buildPlantBatch(placements: readonly PlantPlacement[]) {
    const byGeometry = new Map<THREE.BufferGeometry, PlantPlacement[]>();
    for (const plant of placements) {
        const geometry = getPlantGeometry(plant.kind, plant.variant);
        const batch = byGeometry.get(geometry) ?? [];
        batch.push(plant);
        byGeometry.set(geometry, batch);
    }
    const group = new THREE.Group();
    const instance = new THREE.Object3D();
    for (const [geometry, batch] of byGeometry) {
        const mesh = new THREE.InstancedMesh(geometry, material, batch.length);
        mesh.receiveShadow = true;
        for (const [i, plant] of batch.entries()) {
            instance.position.set(plant.x, 0, plant.z);
            instance.rotation.y = plant.rotation;
            sizePlant(instance, geometry, plant, plant.scale);
            instance.updateMatrix();
            mesh.setMatrixAt(i, instance.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingBox();
        group.add(mesh);
    }
    return group;
}
