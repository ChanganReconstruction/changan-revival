import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { getRoofParts, type RoofSpec } from "../components/roof-factory.ts";

// Display compounds, not measured footprints or a Tang official building standard.
export const GOVERNMENT_PRESETS = {
    county: { label: "京县县廨", width: 23, depth: 26 },
    prefecture: { label: "京兆府廨", width: 39, depth: 37 },
    central: { label: "皇城中央署院", width: 55, depth: 44 },
} as const;
export type GovernmentKind = keyof typeof GOVERNMENT_PRESETS;
type Finish = "yard" | "path" | "stone" | "plaster" | "coping" | "timber" | "red" | "paper" | "tile" | "edge" | "soffit";
type Volume = { name: string; x: number; z: number; y: number; width: number; depth: number; height: number; finish: Finish };
type Cover = { x: number; z: number; y: number; spec: RoofSpec };
export type GovernmentSpec = { kind: GovernmentKind; width?: number; depth?: number; height?: number };

function planGovernment(kind: GovernmentKind) {
    const { width, depth } = GOVERNMENT_PRESETS[kind];
    const left = -width / 2 + 0.46, right = -left;
    const rear = -depth / 2 + 0.53, front = depth / 2 - 2.12;
    const volumes: Volume[] = [], covers: Cover[] = [];
    const grade = 0.04;
    function box(name: string, x: number, z: number, y: number, width: number, depth: number, height: number, finish: Finish) {
        volumes.push({ name, x, z, y, width, depth, height, finish });
    }
    function wall(name: string, x: number, z: number, w: number, d: number, thickness: number, height: number) {
        box(name, x, z, grade, w, d, height, "plaster");
        box(`${name}-cap`, x, z, grade + height, w === thickness ? w + 0.16 : w, d === thickness ? d + 0.16 : d, 0.11, "coping");
    }
    function path(x: number, z: number, w: number, d: number) {
        box("path", x, z, grade, w, d, 0.017, "path");
    }
    function gate(x: number, clear: number, height: number, d: number) {
        const post = 0.35, span = clear + 2 * post;
        for (const sign of [-1, 1]) {
            const px = x + sign * (clear + post) / 2;
            for (const z of [front - d * 0.32, front + d * 0.32]) {
                box("gate-foot", px, z, grade, post + 0.12, post + 0.12, 0.12, "stone");
                box("gate-post", px, z, grade + 0.12, post, post, height - 0.12, "red");
            }
            // Transverse timber returns stay on the sides; no box or door leaf spans the passage.
            box("gate-return", px, front, grade + 0.22, post, d * 0.72, height - 0.22, "timber");
        }
        box("gate-lintel", x, front, grade + height, span + 0.50, d * 0.91, 0.42, "red");
        // A blank timber board draws the eye to the public entrance without inventing an inscription.
        box("gate-board", x, front + d * 0.455 + 0.045, grade + height - 0.01, clear * 0.64, 0.09, 0.30, "timber");
        covers.push({ x, z: front, y: grade + height + 0.52, spec: { type: "hipgable", width: span + 2.18, depth: d + 0.95, rise: 1.22 } });
    }
    function frontage(gates: readonly { x: number; clear: number; height: number; depth: number }[]) {
        let start = left - 0.19;
        for (const entry of gates) {
            const end = entry.x - entry.clear / 2 - 0.68;
            wall("front-wall", (start + end) / 2, front, end - start, 0.39, 0.39, 2.12);
            for (const sign of [-1, 1]) {
                const pierX = entry.x + sign * (entry.clear / 2 + 0.52);
                box("gate-pier-foot", pierX, front, grade, 0.61, 1.00, 0.36, "stone");
                box("gate-pier", pierX, front, grade + 0.36, 0.56, 0.87, entry.height - 0.45, "plaster");
                box("gate-pier-cap", pierX, front, grade + entry.height - 0.09, 0.64, 0.95, 0.12, "coping");
            }
            gate(entry.x, entry.clear, entry.height, entry.depth);
            start = entry.x + entry.clear / 2 + 0.68;
        }
        wall("front-wall", (start + right + 0.19) / 2, front, right + 0.19 - start, 0.38, 0.38, 2.12);
    }
    function partition(x: number, openingZ: number, clear: number, end: number) {
        for (const [from, to] of [[rear, openingZ - clear / 2], [openingZ + clear / 2, end]]) {
            wall("court-divider", x, (from + to) / 2, 0.31, to - from, 0.31, 1.63);
        }
    }
    function hall(name: string, x: number, z: number, w: number, d: number, body: number, bays: number, main = false, desk = false) {
        const platform = main ? 0.78 : 0.23;
        const deck = grade + platform, top = deck + body;
        const edge = z + d / 2;
        const steps = main ? 4 : 1;
        box(`${name}-platform`, x, z, grade, w + 0.54, d + 0.5, platform, "stone");
        for (let i = 0; i < steps; i++) {
            const run = 0.30, height = platform * (steps - i) / (steps + 1);
            box(`${name}-step`, x, edge + 0.25 + run * (i + 0.5), grade, w * (main ? 0.36 : 0.28), run, height, "stone");
        }
        const back = d * 0.60;
        box(`${name}-room`, x, z - (d - back) / 2, deck, w, back, body, "plaster");
        const post = main ? 0.35 : 0.18;
        for (let i = 0; i <= bays; i++) {
            const px = x + (w - 0.4) * (i / bays - 0.5);
            box(`${name}-foot`, px, edge - 0.23, deck, post + 0.1, post + 0.10, 0.10, "stone");
            box(`${name}-post`, px, edge - 0.23, deck + 0.10, post, post, body - 0.10, main ? "red" : "timber");
        }
        const beam = main ? 0.44 : 0.26;
        box(`${name}-lintel`, x, edge - 0.23, top - beam, w + 0.1, 0.40, beam, main ? "red" : "timber");
        covers.push({ x, z, y: top + 0.10, spec: { type: main ? "hipgable" : "gable", width: w + (main ? 2.15 : 1.25), depth: d + (main ? 2.05 : 1.50), rise: main ? d * 0.29 : d * 0.22 } });
        if (desk) {
            const dx = x + w * 0.27, dz = edge - 0.96;
            for (const sign of [-1, 1]) box("desk-leg", dx + sign * 0.43, dz, deck, 0.09, 0.49, 0.63, "timber");
            box("desk-top", dx, dz, deck + 0.63, 1.27, 0.62, 0.10, "timber");
            box("paper", dx - 0.14, dz, deck + 0.73, 0.28, 0.24, 0.028, "paper");
            box("paper", dx + 0.25, dz - 0.12, deck + 0.73, 0.23, 0.10, 0.043, "paper");
        }
        return edge + 0.25 + steps * 0.30;
    }
    function approach(x: number, to: number, w: number, start = depth / 2) {
        path(x, (start + to) / 2, w, start - to);
    }

    box("yard", 0, 0, 0, width, depth, grade, "yard");
    for (const x of [left, right]) wall("perimeter", x, (rear + front) / 2, 0.38, front - rear + 0.38, 0.38, 2.12);
    wall("perimeter", 0, rear, right - left - 0.38, 0.38, 0.38, 2.12);
    if (kind === "county") {
        frontage([{ x: 0, clear: 1.70, height: 2.85, depth: 2.53 }]);
        const landing = hall("main-hall", 0, -6.8, 12.2, 6.3, 3.70, 3, true, true);
        approach(0, 8.65, 1.70);
        approach(0, landing, 4.40, 8.65);
        hall("records-room", 7.65, 1.2, 4.9, 3.8, 2.36, 2);
    } else if (kind === "prefecture") {
        frontage([{ x: -6.4, clear: 3.05, height: 2.70, depth: 3.05 }, { x: 12.9, clear: 1.78, height: 2.32, depth: 2.35 }]);
        partition(6.4, 4.60, 2.0, front - 0.19);
        path(3.4925, 4.60, 17.235, 1.62);
        approach(-6.4, hall("main-hall", -6.4, -10.2, 16.0, 8.3, 3.74, 5, true), 2.55);
        approach(12.9, hall("side-office", 12.9, -7.9, 8.6, 5.7, 2.65, 3, false, true), 1.58);
        hall("side-office", 12.9, -14.8, 8.6, 4.2, 2.45, 3);
    } else {
        frontage([{ x: 0, clear: 3.80, height: 2.90, depth: 3.12 }]);
        approach(0, hall("main-hall", 0, -13.9, 16.4, 8.4, 4.0, 5, true), 3.18);
        for (const sign of [-1, 1]) {
            path(sign * 12.93, 11.0, 22.68, 1.60);
            partition(sign * 10.2, 11.0, 2.45, front - 4.7);
            const x = sign * 16.9;
            const landing = hall("bureau", x, 3.6, 10.5, 5.1, 2.81, 3);
            approach(x, landing, 1.70, 10.20);
            const rearLanding = hall("bureau", x, -13.9, 10.5, 5.1, 2.81, 3);
            approach(x, rearLanding, 1.70, -0.25);
            // An outer lane bypasses the first row and leads to the second group of offices.
            path(sign * 24.9, -0.55, 1.26, 21.50);
            path(sign * 20.585, -0.25, 7.37, 1.68);
        }
    }
    return { width, depth, volumes, covers };
}

const palette: Record<Finish, string> = {
    yard: "#b5ab97", path: "#d0cbbd", stone: "#727c7f", plaster: "#c9ccc5", coping: "#545e63",
    timber: "#514741", red: "#934639", paper: "#d6c9a6", tile: "#414d55", edge: "#333e46", soffit: "#52413b",
};
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
const prototypes = new Map<GovernmentKind, THREE.BufferGeometry>();

function prototype(kind: GovernmentKind) {
    const existing = prototypes.get(kind);
    if (existing) return existing;
    const { volumes, covers } = planGovernment(kind);
    const parts: THREE.BufferGeometry[] = [];
    function add(source: THREE.BufferGeometry, color: Finish, x: number, y: number, z: number) {
        const g = source.index ? source.toNonIndexed() : source.clone();
        g.deleteAttribute("uv");
        g.translate(x, y, z);
        const rgb = new THREE.Color(palette[color]);
        const colors = new Float32Array(g.getAttribute("position").count * 3);
        for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
        g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        parts.push(g);
    }
    for (const v of volumes) {
        const geometry = new THREE.BoxGeometry(v.width, v.height, v.depth);
        add(geometry, v.finish, v.x, v.y + v.height / 2, v.z);
        geometry.dispose();
    }
    for (const { x, y, z, spec } of covers) {
        const { surface, underside, trim, ridge } = getRoofParts(spec);
        for (const [geometry, finish] of [[surface, "tile"], [underside, "soffit"], [trim, "edge"], [ridge, "edge"]] as const) {
            if (geometry) add(geometry, finish, x, y, z);
        }
    }
    const geometry = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    geometry.computeBoundingBox();
    prototypes.set(kind, geometry);
    return geometry;
}

// Origin at lot center, grade y = 0, entrance side +Z. All three axes scale independently,
// including internal offsets, openings and eaves. Repeated compounds share one mesh's geometry and material.
export function buildGovernment({ kind, width, depth, height }: GovernmentSpec) {
    const preset = GOVERNMENT_PRESETS[kind];
    for (const dimension of [width, depth, height]) {
        if (dimension !== undefined && !(Number.isFinite(dimension) && dimension > 0)) {
            throw new RangeError("Government compound dimensions must be positive finite metres");
        }
    }
    const geometry = prototype(kind);
    const defaultHeight = geometry.boundingBox!.max.y;
    const dimensions = { width: width ?? preset.width, depth: depth ?? preset.depth, height: height ?? defaultHeight };
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new THREE.Group();
    group.name = preset.label;
    group.scale.set(dimensions.width / preset.width, dimensions.height / defaultHeight, dimensions.depth / preset.depth);
    group.add(mesh);
    return { group, ...dimensions };
}
