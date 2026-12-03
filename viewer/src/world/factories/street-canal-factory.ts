import * as THREE from "three";
import { buildPlantBatch, type PlantPlacement } from "../vegetation/plant-factory.ts";

// Visual design presets, not a reconstruction of any specific Chang'an street.
export const STREET_CANALS = {
    laneDitch: {
        name: "窄巷浅沟", length: 16, roadWidth: 3.4, shoulder: 0.45, canalWidth: 1.0, depth: 0.47, verge: 1.15,
        note: "浅沟紧贴土巷，门前用一块平石板过沟；能看见沟底与露出的湿土。",
    },
    earthCanal: {
        name: "坊边土渠", length: 25, roadWidth: 4.6, shoulder: 1.25, canalWidth: 3.5, depth: 1.05, verge: 3.1,
        note: "两侧缓坡入水，渠外有小径和疏植；木板桥把小径接回坊边路。",
    },
    stoneCanal: {
        name: "宽街石渠", length: 32, roadWidth: 8.2, shoulder: 2.5, canalWidth: 4.4, depth: 1.5, verge: 2.6,
        note: "宽街与渠之间设步行带；石拱桥连接两岸，另有一处踏步下到水边。",
    },
    cornerCanal: {
        name: "街角转渠", length: 33, roadWidth: 4.5, shoulder: 0.8, canalWidth: 2.7, depth: 1.08, verge: 1.9,
        note: "路、渠和坊墙一同转弯，连续的内外岸不交叠，弯前以石板过沟。",
    },
    coveredCanal: {
        name: "路口盖渠", length: 28, roadWidth: 5.4, shoulder: 1.0, canalWidth: 3.0, depth: 1.35, verge: 2.5,
        note: "支路在路口平接，明渠在两头露出；水从盖板下穿，路面没有拱桥或台阶。",
    },
} as const;
export type StreetCanalKind = keyof typeof STREET_CANALS;
export const STREET_CANAL_KINDS = Object.keys(STREET_CANALS) as StreetCanalKind[];
type Point = readonly [x: number, z: number];
type Range = readonly [start: number, end: number];
type Vertex = readonly [x: number, y: number, z: number];

export type StreetCanalSpec = {
    kind: StreetCanalKind;
    /** Centreline length in metres, including the arc on the corner. */
    length?: number;
    /** Clear width of the main road, excluding the shoulder and canal. */
    roadWidth?: number;
    /** 0–2 multiplier; plant positions are deterministic. */
    plantDensity?: number;
    /** Crossing position as a fraction of length, clamped to the usable straight span. */
    crossing?: number;
};

const soil = "#9b8261", road = "#b49a75", path = "#c0ab87", grass = "#828650";
const coping = "#a19a8b", grout = "#77776d", wood = "#92704e";
const waterColors = ["#729a87", "#507f79", "#457475", "#507f79", "#729a87"];
const surfaceMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: THREE.DoubleSide });
const waterMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
const baseDepth = 2.05;

export function planStreetCanal({ kind, length, roadWidth, plantDensity = 1, crossing }: StreetCanalSpec) {
    const preset = STREET_CANALS[kind];
    const span = length ?? preset.length;
    const street = roadWidth ?? preset.roadWidth;
    if (!Number.isFinite(span) || span < 10 || span > 200) throw new RangeError("Street canal length must be 10–200 m");
    if (!Number.isFinite(street) || street < 2 || street > 24) throw new RangeError("Street road width must be 2–24 m");
    if (!Number.isFinite(plantDensity) || plantDensity < 0 || plantDensity > 2) throw new RangeError("Plant density must be 0–2");
    if (crossing !== undefined && (!Number.isFinite(crossing) || crossing < 0 || crossing > 1)) throw new RangeError("Crossing must be 0–1");

    const corner = kind === "cornerCanal";
    const covered = kind === "coveredCanal";
    const stone = kind === "stoneCanal" || covered || corner;
    const left = -street / 2 - 0.55, near = street / 2 + preset.shoulder;
    const far = near + preset.canalWidth, right = far + preset.verge;
    const radius = corner ? Math.max(5.4, -left + 1) : 0;
    const arc = radius * Math.PI / 2, arm = (span - arc) / 2;
    const crossWidth = { laneDitch: 1.25, earthCanal: 1.65, stoneCanal: 2.65, cornerCanal: 1.4, coveredCanal: 4.6 }[kind];
    const endMargin = crossWidth / 2 + 0.85;
    if (corner && arm < 2 * endMargin) throw new RangeError("Street canal turn needs longer straight arms at this road width");
    const requested = crossing ?? (corner ? 0.2 : 0.48);
    const secondArm = corner && requested > 0.5;
    const at = THREE.MathUtils.clamp(requested * span,
        (secondArm ? arm + arc : 0) + endMargin, (corner && !secondArm ? arm : span) - endMargin);
    const crossingRange: Range = [at - crossWidth / 2, at + crossWidth / 2];
    // Use the free side of the bridge for the stair, even if the crossing moved.
    const stairAt = at < span * 0.5 ? span * 0.77 : span * 0.23;
    const stairs: Range | undefined = kind === "stoneCanal" ? [stairAt - 0.9, stairAt + 0.9] : undefined;
    const spill = preset.canalWidth * (stone ? 0.085 : 0.28);
    const waterY = -preset.depth * (kind === "laneDitch" ? 0.63 : 0.46);
    const bankAtWater = spill * (-waterY / preset.depth);

    function uncentered(s: number, offset: number): Point {
        if (!corner || s <= arm) return [offset, s];
        if (s >= arm + arc) return [-radius - (s - arm - arc), arm + radius + offset];
        const angle = (s - arm) / radius;
        return [-radius + (radius + offset) * Math.cos(angle), arm + (radius + offset) * Math.sin(angle)];
    }
    const curve = corner ? Array.from({ length: 9 }, (_, i) => arm + arc * i / 8) : [];
    const footprintStations = [0, ...curve, span];
    const edge = (offset: number) => footprintStations.map((s) => uncentered(s, offset));
    const outline = [...edge(left), ...edge(right).reverse()];
    const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const x0 = (minX + maxX) / 2, z0 = (minZ + maxZ) / 2;
    const center = ([x, z]: Point): Point => [x - x0, z - z0];
    const point = (s: number, offset = 0) => center(uncentered(s, offset));
    const joints = [
        ...footprintStations, ...crossingRange, ...(stairs ?? []),
        ...Array.from({ length: Math.ceil(span / 2.6) - 1 }, (_, i) => span * (i + 1) / Math.ceil(span / 2.6))
            .filter((s) => !corner || s < arm || s > arm + arc),
    ];
    const stations = Array.from(new Set(joints)).sort((a, b) => a - b)
        .filter((s, i, all) => !i || s - all[i - 1] > 1e-8);
    return {
        kind, length: span, roadWidth: street, canalWidth: preset.canalWidth, plantDensity, waterY, baseDepth,
        width: maxX - minX, depth: maxZ - minZ, footprint: outline.map(center), crossingRange, stairs,
        left, near, far, right, spill, bankAtWater, channelDepth: preset.depth, stone, covered, stations, point,
    };
}

class Surface {
    private position: number[] = [];
    private colors: number[] = [];
    private index: number[] = [];
    quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, tint: string | string[], shade = 1) {
        const i = this.position.length / 3;
        this.position.push(...a, ...b, ...c, ...d);
        for (let j = 0; j < 4; j++) {
            const { r, g, b } = new THREE.Color(typeof tint === "string" ? tint : tint[j]).multiplyScalar(shade);
            this.colors.push(r, g, b);
        }
        this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    mesh(name: string, material = surfaceMaterial) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
        geometry.setIndex(this.index);
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        return mesh;
    }
}

const inside = (s: number, range?: Range) => !!range && s > range[0] && s < range[1];

/** Place at grade; an uncut host terrain needs an opening along plan.footprint. Ends are open for joining. */
export function buildStreetCanal(spec: StreetCanalSpec) {
    const plan = planStreetCanal(spec);
    const { kind, near, far, left, right, roadWidth, spill, bankAtWater, waterY, channelDepth, stairs, crossingRange } = plan;
    const group = new THREE.Group();
    group.name = `street-canal:${kind}`;
    const ground = new Surface(), water = new Surface(), crossing = new Surface(), details = new Surface();
    const roadEdge = roadWidth / 2;
    const roadColor = kind === "stoneCanal" ? "#b5a18b" : road;
    const bank = plan.stone ? grout : soil;
    const stairRun = 1.35;
    const point = (s: number, x: number, y: number): Vertex => {
        const [px, pz] = plan.point(s, x);
        return [px, y, pz];
    };
    function strip(surface: Surface, a: number, b: number, x: number, y: number, xx: number, yy: number, color: string | string[], shade?: number) {
        surface.quad(point(a, x, y), point(b, x, y), point(b, xx, yy), point(a, xx, yy), color, shade);
    }
    function cap(surface: Surface, s: number, x: number, y: number, xx: number, yy: number, base: number, color: string) {
        surface.quad(point(s, x, y), point(s, xx, yy), point(s, xx, base), point(s, x, base), color);
    }
    function ribbon(surface: Surface, a: number, b: number, x: number, xx: number, y: number, yy: number, bottom: number, tint: string, close = true) {
        strip(surface, a, b, x, y, xx, yy, tint);
        strip(surface, a, b, x, bottom, x, y, tint, 0.82);
        strip(surface, a, b, xx, yy, xx, bottom, tint, 0.86);
        if (close) {
            cap(surface, a, x, y, xx, yy, bottom, tint);
            cap(surface, b, x, y, xx, yy, bottom, tint);
        }
    }
    function bankFace(a: number, b: number, crest: number, foot: number, shade: number) {
        const courses = plan.stone ? ["#919082", "#7a7d71", "#717469", "#6b6d63"]
            : ["#9b8261", "#8d785b", "#7c6d53"];
        for (let i = 0; i < courses.length; i++) {
            const u = i / courses.length;
            const v = (i + 1) / courses.length;
            const x = THREE.MathUtils.lerp(crest, foot, u), xx = THREE.MathUtils.lerp(crest, foot, v);
            strip(ground, a, b, x, -channelDepth * u, xx, -channelDepth * v, courses[i], shade);
        }
    }
    const profile: [number, number][] = [[left, 0], [near, 0], [near + spill, -channelDepth],
        [far - spill, -channelDepth], [far, 0], [right, 0]];
    for (const end of [0, plan.length]) {
        for (let i = 1; i < profile.length; i++) {
            const [x, y] = profile[i - 1], [xx, yy] = profile[i];
            cap(ground, end, x, y, xx, yy, -baseDepth, "#877257");
        }
        if (kind === "cornerCanal") {
            cap(details, end, right - 0.62, 1.55, right - 0.22, 1.55, 0, "#b49a78");
            cap(details, end, right - 0.69, 1.64, right - 0.15, 1.64, 1.52, "#635f56");
        }
    }
    for (let i = 1; i < plan.stations.length; i++) {
        const a = plan.stations[i - 1], b = plan.stations[i], mid = (a + b) / 2;
        const hasStairs = inside(mid, stairs);
        const hasCover = plan.covered && inside(mid, crossingRange);
        const shade = [1, 0.978, 1.021, 0.99][i % 4];
        strip(ground, a, b, left, 0, -roadEdge, 0, soil);
        strip(ground, a, b, -roadEdge, 0, roadEdge, 0, roadColor, 1 + (shade - 1) * 0.22);
        strip(ground, a, b, roadEdge, 0, hasStairs ? near - stairRun : near, 0, hasCover ? roadColor : path);
        strip(ground, a, b, far, 0, right, 0, hasCover ? roadColor : kind === "earthCanal" ? grass : path);
        strip(ground, a, b, left, -baseDepth, left, 0, soil);
        strip(ground, a, b, right, 0, right, -baseDepth, soil);
        if (!hasStairs) bankFace(a, b, near, near + spill, shade);
        strip(ground, a, b, near + spill, -channelDepth, far - spill, -channelDepth, "#736851");
        bankFace(a, b, far, far - spill, shade);
        if (kind === "earthCanal") strip(details, a, b, far + 0.7, 0.012, far + 1.68, 0.012, path, shade);
        if (plan.stone && !hasCover) {
            if (!hasStairs) strip(details, a, b, near - 0.19, 0.014, near, 0.014, coping, shade);
            strip(details, a, b, far, 0.014, far + 0.2, 0.014, coping, shade);
            const x = far - spill * 0.33;
            strip(details, a, b, x, -channelDepth * 0.33, x + 0.028, -channelDepth * 0.29, coping, shade);
        }
        if (kind === "cornerCanal") {
            const x = right - 0.62;
            ribbon(details, a, b, x, x + 0.4, 1.55, 1.55, 0, "#b49a78", false);
            ribbon(details, a, b, x - 0.07, x + 0.47, 1.64, 1.64, 1.52, "#635f56", false);
        }
        // Same water mesh beneath the crossing; it meets both slopes at water level.
        const wetLeft = near + bankAtWater, wetRight = far - bankAtWater;
        const wet = [wetLeft, wetLeft + 0.19, (wetLeft + wetRight) / 2, wetRight - 0.19, wetRight];
        for (let j = 1; j < wet.length; j++) {
            const c = waterColors[j - 1], d = waterColors[j];
            strip(water, a, b, wet[j - 1], waterY, wet[j], waterY, [c, c, d, d], shade);
        }
    }

    const [a, b] = crossingRange;
    if (plan.covered) {
        ribbon(crossing, a, b, near, far, 0, 0, -0.23, roadColor);
        strip(crossing, a, b, near, -0.23, far, -0.23, grout);
        // Lintels mark the openings without blocking the waterway.
        for (const s of [a, b - 0.2]) ribbon(crossing, s, s + 0.2, near - 0.12, far + 0.12, 0.016, 0.016, -0.29, coping);
    } else if (kind === "stoneCanal") {
        const x0 = near - 0.84, x1 = far + 0.84;
        const arch = (f: number) => 4 * f * (1 - f);
        for (let i = 0; i < 10; i++) {
            const f = i / 10, g = (i + 1) / 10;
            const x = THREE.MathUtils.lerp(x0, x1, f), xx = THREE.MathUtils.lerp(x0, x1, g);
            const y = 0.02 + arch(f) * 0.69, yy = 0.02 + arch(g) * 0.69;
            const u = -0.38 + arch(f) * 0.88, v = -0.38 + arch(g) * 0.88;
            strip(crossing, a, b, x, y, xx, yy, i % 2 ? "#a9a294" : "#b4ac9b");
            strip(crossing, a, b, x, u, xx, v, grout);
            for (const s of [a, b]) {
                crossing.quad(point(s, x, u), point(s, xx, v), point(s, xx, yy), point(s, x, y), coping, i % 2 ? 0.9 : 1);
                const edge = s === a ? a + 0.14 : b - 0.14;
                if (i > 0 && i < 9) {
                    strip(crossing, Math.min(s, edge), Math.max(s, edge), x, y + 0.36, xx, yy + 0.36, "#c0b8a7");
                    for (const j of [s, edge]) crossing.quad(point(j, x, y), point(j, xx, yy), point(j, xx, yy + 0.36), point(j, x, y + 0.36), coping);
                }
            }
        }
    } else if (kind === "earthCanal") {
        for (let i = 0; i < 7; i++) {
            const s = THREE.MathUtils.lerp(a, b, i / 7);
            ribbon(crossing, s, s + (b - a) / 7 - 0.018, near - 0.32, far + 0.82, 0.08, 0.08, -0.09, i % 2 ? wood : "#9f7b52");
        }
        for (const s of [a + 0.065, b - 0.065]) {
            ribbon(crossing, s - 0.045, s + 0.045, near - 0.3, far + 0.8, 0.45, 0.45, 0.37, wood);
            for (const x of [near - 0.2, (near + far) / 2, far + 0.68]) {
                ribbon(crossing, s - 0.045, s + 0.045, x, x + 0.09, 0.45, 0.45, 0.07, wood);
            }
        }
    } else {
        ribbon(crossing, a, b, near - 0.12, far + 0.24, 0.045, 0.045, -0.11, coping);
    }

    if (stairs) {
        const [start, end] = stairs;
        // Break out the road-side shoulder and bank, then replace that opening with treads.
        const startX = near - stairRun, finishX = near + bankAtWater + 0.04;
        const stairY = waterY + 0.08;
        for (let i = 0; i < 5; i++) {
            const x = THREE.MathUtils.lerp(startX, finishX, i / 5);
            const xx = THREE.MathUtils.lerp(startX, finishX, (i + 1) / 5);
            const y = stairY * (i + 1) / 5;
            strip(details, start, end, x, y, xx, y, i % 2 ? "#9e9789" : "#b1a99a");
            strip(details, start, end, x, y - stairY / 5, x, y, grout);
            const top = (o: number) => o <= near ? 0 : -(o - near) / spill * channelDepth;
            for (const s of stairs) {
                details.quad(point(s, x, y), point(s, xx, y), point(s, xx, Math.max(y, top(xx))), point(s, x, Math.max(y, top(x))), grout);
            }
        }
        strip(details, start, end, finishX, stairY, finishX, -channelDepth, grout);
        strip(details, start, end, finishX, -channelDepth, near + spill, -channelDepth, bank);
        for (const s of stairs) {
            details.quad(point(s, near, 0), point(s, near + spill, -channelDepth),
                point(s, near + spill, stairY), point(s, near, stairY), bank);
        }
    }

    group.add(ground.mesh("road-and-banks"), water.mesh("continuous-water", waterMaterial), crossing.mesh("crossing"));
    if (plan.stone || kind === "earthCanal") group.add(details.mesh("bank-details"));
    const plants: PlantPlacement[] = [];
    const count = Math.round(Math.min(20, plan.length / 4.6) * plan.plantDensity * (kind === "laneDitch" ? 0.42 : 1));
    for (let i = 0; i < count; i++) {
        const s = plan.length * (i + 0.6) / (count + 0.35);
        if (inside(s, [a - 1.55, b + 1.55])) continue;
        const tree = (kind === "earthCanal" || kind === "stoneCanal") && i % 3 === 0;
        const [x, z] = plan.point(s, kind === "earthCanal" ? far + 2.38 : kind === "cornerCanal" ? far + 0.83 : far + 0.62);
        plants.push({ x, z, kind: tree ? (kind === "earthCanal" ? "willow" : "poplar") : i % 2 ? "spreading" : "rounded",
            width: tree ? 1.7 : 0.72, depth: tree ? 1.6 : 0.58, height: tree ? 3.1 : 0.46,
            scale: 1, variant: i % 3, rotation: i * 1.65 });
    }
    if (plants.length) {
        const planting = buildPlantBatch(plants);
        planting.name = "verge-planting";
        group.add(planting);
    }
    return { group, plan };
}
