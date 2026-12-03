import * as THREE from "three";
import { WALL_COLORS } from "../../../render/wall-palette.ts";
import { getPlinthGeometry, planPlinth, PLINTH_COLOR, type PlinthSpec } from "../components/plinth-factory.ts";
import { getRoofAssembly, planRoof, type RoofAssemblySpec } from "../components/roof-factory.ts";
import { getWallGeometry } from "../components/wall-factory.ts";

// Project display presets, not a scale of Tang building grades. Dimensions in metres.
// Width/depth describe the exterior wall footprint, not the eaves or landing.
export const BUILDING_PRESETS = {
    lowHouse: { label: "低檐小屋", width: 6.3, depth: 4.25, wallHeight: 2.28, plinthHeight: 0.22, roofRise: 1.35, plinth: "low", roof: "gable", bays: 3 },
    dwelling: { label: "普通民居", width: 8.3, depth: 4.9, wallHeight: 2.95, plinthHeight: 0.36, roofRise: 1.79, plinth: "low", roof: "gable", bays: 3 },
    mainHouse: { label: "宽裕宅院正屋", width: 12, depth: 6.8, wallHeight: 3.55, plinthHeight: 0.66, roofRise: 2.35, plinth: "faced", roof: "gable", bays: 5 },
    officialHouse: { label: "官宅正堂", width: 15, depth: 8.2, wallHeight: 4.05, plinthHeight: 0.82, roofRise: 2.65, plinth: "faced", roof: "gable", bays: 5 },
    nobleHouse: { label: "贵族宅第正堂", width: 19, depth: 10.4, wallHeight: 4.55, plinthHeight: 1.08, roofRise: 3.18, plinth: "terrace", roof: "hipgable", bays: 7 },
    courtLoft: { label: "两层院楼", width: 8.8, depth: 5.8, wallHeight: 5.15, plinthHeight: 0.44, roofRise: 1.95, plinth: "faced", roof: "gable", bays: 3 },
    hall: { label: "礼仪堂", width: 16, depth: 9.2, wallHeight: 4.35, plinthHeight: 1.02, roofRise: 2.85, plinth: "terrace", roof: "hipgable", bays: 5 },
    palaceHall: { label: "宫殿配殿", width: 21, depth: 12, wallHeight: 5.15, plinthHeight: 1.32, roofRise: 3.65, plinth: "terrace-paired", roof: "hip", bays: 7 },
    palaceMain: { label: "宫殿主殿", width: 28, depth: 16, wallHeight: 6.4, plinthHeight: 1.56, roofRise: 5.2, plinth: "terrace-triple", roof: "hip", bays: 9 },
    gallery: { label: "横长廊屋", width: 20, depth: 4.2, wallHeight: 2.9, plinthHeight: 0.36, roofRise: 1.45, plinth: "low", roof: "gable", bays: 7 },
    pavilion: { label: "攒尖小阁", width: 6, depth: 6, wallHeight: 3.4, plinthHeight: 0.48, roofRise: 2.8, plinth: "faced", roof: "pyramid", bays: 3 },
    towerHall: { label: "歇山高阁", width: 10, depth: 8.5, wallHeight: 6.6, plinthHeight: 0.84, roofRise: 3.7, plinth: "terrace", roof: "hipgable", bays: 3 },
} as const;

export type BuildingKind = keyof typeof BUILDING_PRESETS;
export const RESIDENTIAL_KINDS = ["lowHouse", "dwelling", "mainHouse", "officialHouse", "nobleHouse", "courtLoft"] as const;
export const SUPPLEMENTAL_KINDS = ["hall", "gallery", "pavilion", "towerHall"] as const;
export const PALACE_KINDS = ["palaceHall", "palaceMain"] as const;
type Dimensions = { width: number; depth: number; wallHeight: number; plinthHeight: number; roofRise: number };
// Roof projections and exposed structures are silhouette choices for these samples.
const residentialEaves: Partial<Record<BuildingKind, { width: number; depth: number; eaveBands?: boolean }>> = {
    lowHouse: { width: 1.025, depth: 1.16, eaveBands: false },
    dwelling: { width: 1.13, depth: 1.40, eaveBands: true },
    mainHouse: { width: 1.22, depth: 1.45, eaveBands: true },
    officialHouse: { width: 1.08, depth: 1.30, eaveBands: false },
    nobleHouse: { width: 1.26, depth: 1.40 },
    courtLoft: { width: 1.18, depth: 1.22, eaveBands: false },
};
const riseFactors = [0.95, 1, 1.05] as const;
const wallTones = [0.92, 0.96, 1, 1.04, 1.08] as const;

// Finite variants let identical nominal specs reuse the same cached geometry.
export function buildingVariation(objectId?: string) {
    if (objectId === undefined) return { roofRiseFactor: 1, wallTone: 1 };
    let hash = 0x811c9dc5;
    for (let i = 0; i < objectId.length; i++) hash = Math.imul(hash ^ objectId.charCodeAt(i), 0x01000193);
    return {
        roofRiseFactor: riseFactors[(hash >>> 0) % riseFactors.length],
        wallTone: wallTones[(hash >>> 16) % wallTones.length],
    };
}

function pitchAt(profile: ReturnType<typeof planRoof>["profile"], run: number) {
    for (let i = 1; i < profile.length; i++) {
        const [from, low] = profile[i - 1], [to, high] = profile[i];
        if (run <= to) return THREE.MathUtils.lerp(low, high, (run - from) / (to - from));
    }
    return 0;
}

export function planBuilding(kind: BuildingKind, dimensions: Partial<Dimensions> = {}, objectId?: string) {
    const preset = BUILDING_PRESETS[kind];
    const { width, depth, wallHeight, plinthHeight, roofRise } = { ...preset, ...dimensions };
    if (![width, depth, wallHeight, plinthHeight, roofRise].every((value) => Number.isFinite(value) && value > 0)) {
        throw new RangeError("Building dimensions must be positive finite metres");
    }
    const verandaDepth = kind === "officialHouse" ? depth * 0.24 : kind === "nobleHouse" ? depth * 0.30 : 0;
    const plinthZ = verandaDepth / 2, roofZ = kind === "nobleHouse" ? plinthZ : 0;
    const plinth: PlinthSpec = { type: preset.plinth, width: width * 1.15, depth: depth * 1.27 + verandaDepth, height: plinthHeight };
    const eaves = residentialEaves[kind];
    const roofWidth = width * (eaves?.width ?? (preset.roof === "gable" ? 1.13 : 1.22));
    const roofDepth = depth * (eaves?.depth ?? (preset.roof === "gable" ? 1.40 : 1.22)) + 2 * roofZ;
    const variation = buildingVariation(objectId);
    const rise = roofRise * variation.roofRiseFactor;
    const lower = { width: roofWidth, depth: roofDepth, rise, type: preset.roof };
    const roof: RoofAssemblySpec = kind === "palaceMain" ? {
        ...lower, type: "hip", eaves: "double", rise: rise * 0.25,
        opening: { width: roofWidth * 0.61, depth: roofDepth * 0.61 },
        upper: { width: roofWidth * 0.79, depth: roofDepth * 0.79, rise: rise * 0.75, eaveOffset: roofRise * 0.50 },
    } : { ...lower, eaves: "single", eaveBands: eaves?.eaveBands };
    const wallTop = plinthHeight + wallHeight;
    const roofPlan = planRoof(roof);
    const { profile, thickness, mountingY } = roofPlan;
    const run = depth / 2 - (roof.eaves === "double" ? roof.opening.depth / 2 : 0);
    const seat = roof.eaves === "double" ? pitchAt(profile, run) - thickness : mountingY ?? 0;
    const eaveY = wallTop - seat - thickness * 0.05;
    const { flights, projection } = planPlinth(plinth);
    const bayWidth = width / preset.bays;
    // Candidate facade positions, independent of the small visual marks used in the study.
    const doors = flights.map(({ x, width: span }) => ({ x, width: Math.min(bayWidth * 0.78, span * 0.87), y: 0, height: wallHeight * 0.72 }));
    const windows = Array.from({ length: preset.bays }, (_, i) => (i - (preset.bays - 1) / 2) * bayWidth)
        .filter((x) => doors.every((door) => Math.abs(door.x - x) > (door.width + bayWidth * 0.53) / 2 + bayWidth * 0.13))
        .map((x) => ({ x, width: bayWidth * 0.53, y: wallHeight * 0.31, height: wallHeight * 0.33 }));
    const coveredEntry = kind === "officialHouse" || kind === "mainHouse" ? {
        depth: kind === "officialHouse" ? verandaDepth : depth * 0.14,
        width: width * (kind === "officialHouse" ? 0.58 : 0.30),
        seat: plinthHeight + wallHeight * (kind === "officialHouse" ? 0.68 : 0.74),
        stations: kind === "officialHouse" ? [-0.44, 0.44] : [-0.39, 0.39],
    } : null;
    return {
        width, depth, wallHeight, wallTop, plinth, roof, eaveY, doors, windows, variation, bays: preset.bays,
        plinthZ, roofZ, verandaDepth, coveredEntry,
        floorY: kind === "courtLoft" ? plinthHeight + wallHeight * 0.54 : null,
        bounds: {
            width: Math.max(plinth.width, roofPlan.footprint.width),
            front: Math.max(roofZ + roofPlan.footprint.depth / 2, plinthZ + plinth.depth / 2 + projection),
            back: Math.max(roofPlan.footprint.depth / 2 - roofZ, plinth.depth / 2 - plinthZ),
        },
    };
}

const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.91 });
// Earth, pale plaster, timber and grey ceramics: display colours, not rank colours.
const residentialFinishes = {
    lowHouse: { wall: "#ae8866", roof: "#74675c", wood: "#71513a" },
    dwelling: { wall: WALL_COLORS.house[0], roof: "#646460", wood: "#594638" },
    mainHouse: { wall: "#ceb38d", roof: "#606762", wood: "#72533a" },
    officialHouse: { wall: "#c0ad9c", roof: "#59666e", wood: "#805642" },
    nobleHouse: { wall: "#d7c7a9", roof: "#525e59", wood: "#794c39" },
    courtLoft: { wall: "#b39578", roof: "#6d625d", wood: "#5a4032" },
} as const;
const houseFinishes = new Map<BuildingKind, { wall: THREE.MeshStandardMaterial; roof: THREE.MeshStandardMaterial; wood: THREE.MeshStandardMaterial }>(
    RESIDENTIAL_KINDS.map((kind) => {
        const { wall, roof, wood } = residentialFinishes[kind];
        return [kind, { wall: material(wall), roof: material(roof), wood: material(wood) }];
    }),
);
const finishes = {
    house: WALL_COLORS.house.map(material),
    standard: material(WALL_COLORS.palace.standard),
    palace: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }),
    stone: material(PLINTH_COLOR),
    edge: material("#535552"),
    soffit: material("#54473a"),
    timber: material("#68503b"),
    shutter: material("#564638"),
    pottery: material("#945f46"),
};
const mappedRoofs = new WeakMap<THREE.MeshStandardMaterial, Map<THREE.Material, THREE.MeshStandardMaterial>>();
function withRoofColor(base: THREE.Material | undefined, roof: THREE.MeshStandardMaterial) {
    if (base === undefined) return roof;
    if (!(base instanceof THREE.MeshStandardMaterial)) return base;
    let colors = mappedRoofs.get(base);
    if (!colors) {
        colors = new Map();
        mappedRoofs.set(base, colors);
    }
    let finish = colors.get(roof);
    if (!finish) {
        finish = base.clone();
        finish.color.copy(roof.color);
        colors.set(roof, finish);
    }
    return finish;
}
const cube = new THREE.BoxGeometry();
const jar = new THREE.LatheGeometry([
    new THREE.Vector2(0.32, 0), new THREE.Vector2(0.49, 0.24), new THREE.Vector2(0.43, 0.56),
    new THREE.Vector2(0.21, 0.77), new THREE.Vector2(0.24, 0.84), new THREE.Vector2(0.16, 0.84),
    new THREE.Vector2(0.14, 0.74), new THREE.Vector2(0, 0.74),
], 8);

const palaceWalls = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function withPalaceFront(source: THREE.BufferGeometry) {
    const cached = palaceWalls.get(source);
    if (cached) return cached;
    const geometry = source.clone();
    const normals = geometry.getAttribute("normal");
    const colors = new Float32Array(normals.count * 3);
    const front = new THREE.Color(WALL_COLORS.palace.mainFront);
    const others = finishes.standard.color;
    for (let i = 0; i < normals.count; i++) {
        const { r, g, b } = normals.getZ(i) > 0.5 ? front : others;
        colors.set([r, g, b], i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    palaceWalls.set(source, geometry);
    return geometry;
}

const tintedWalls = new WeakMap<THREE.MeshStandardMaterial, Map<number, THREE.MeshStandardMaterial>>();
function tintWall(base: THREE.MeshStandardMaterial, tone: number) {
    if (tone === 1) return base;
    let tones = tintedWalls.get(base);
    if (!tones) {
        tones = new Map();
        tintedWalls.set(base, tones);
    }
    let finish = tones.get(tone);
    if (!finish) {
        finish = base.clone();
        finish.color.multiplyScalar(tone);
        tones.set(tone, finish);
    }
    return finish;
}

export function buildBuilding(kind: BuildingKind, dimensions: Partial<Dimensions> = {}, tileMaterial?: THREE.Material, objectId?: string) {
    const plan = planBuilding(kind, dimensions, objectId);
    const { width, depth, wallHeight, plinth, roof, eaveY } = plan;
    const building = new THREE.Group();
    building.name = BUILDING_PRESETS[kind].label;
    const house = houseFinishes.get(kind);
    const wallMaterial = house?.wall ?? (kind === "palaceMain" ? finishes.palace : kind === "gallery" ? finishes.house[0] : finishes.standard);
    const wallFinish = tintWall(wallMaterial, plan.variation.wallTone);
    const roofFinish = house ? withRoofColor(tileMaterial, house.roof) : tileMaterial ?? finishes.edge;
    function mesh(geometry: THREE.BufferGeometry, finish: THREE.Material, name: string, y = 0) {
        const part = new THREE.Mesh(geometry, finish);
        part.name = name;
        part.position.y = y;
        part.castShadow = true;
        part.receiveShadow = true;
        building.add(part);
        return part;
    }
    mesh(getPlinthGeometry(plinth), finishes.stone, "plinth").position.z = plan.plinthZ;
    function wallBox(w: number, d: number, base: number, height: number, name: string) {
        const geometry = getWallGeometry({ width: w, height, thickness: d });
        const palace = kind === "palaceMain";
        const part = mesh(palace ? withPalaceFront(geometry) : geometry, wallFinish, name, base);
        part.position.z = d / 2;
    }
    wallBox(width, depth, plinth.height, wallHeight, "wall");
    if (roof.eaves === "double") {
        const lowerRim = eaveY + roof.rise;
        const upperSeat = eaveY + roof.upper.eaveOffset + (planRoof({ ...roof.upper, type: "hip" }).mountingY ?? 0);
        // Meet the ring at its thin inner edge and overlap the upper flat soffit.
        const seam = planRoof(roof).thickness * 0.5;
        wallBox(roof.opening.width, roof.opening.depth, lowerRim - seam, upperSeat - lowerRim + 2 * seam, "upper-wall");
    }
    for (const { parts, eaveOffset } of getRoofAssembly(roof)) {
        for (const [part, finish, name] of [
            [parts.surface, roofFinish, "roof-surface"], [parts.underside, finishes.soffit, "roof-soffit"],
            [parts.trim, finishes.edge, "roof-edge"], [parts.ridge, finishes.edge, "ridge"],
        ] as const) {
            if (part) mesh(part, finish, name, eaveY + eaveOffset).position.z = plan.roofZ;
        }
    }
    const front = depth / 2, ground = plinth.height;
    function mark(name: string, finish: THREE.Material, x: number, base: number, z: number, w: number, h: number, d: number) {
        const part = mesh(cube, finish, name, base + h / 2);
        part.position.set(x, base + h / 2, z);
        part.scale.set(w, h, d);
        part.castShadow = false;
        return part;
    }
    const wood = house?.wood ?? finishes.timber;
    if (house) {
        const doorHeight = (plan.floorY ?? plan.wallTop) - ground;
        mark("wood-door", wood, 0, ground, front, plan.doors[0].width, doorHeight * 0.72, depth * 0.018);
    }
    if (kind === "lowHouse") {
        const vessel = mesh(jar, finishes.pottery, "doorstep-jar", ground);
        vessel.position.set(width * 0.24, ground, front + depth * 0.07);
        vessel.scale.set(Math.min(width, depth) * 0.14, wallHeight * 0.32, depth * 0.14);
        vessel.castShadow = false;
    } else if (plan.coveredEntry) {
        const { depth: porchDepth, width: porchWidth, seat, stations } = plan.coveredEntry;
        const spec = { type: "shed", eaves: "single", width: porchWidth, depth: porchDepth, rise: wallHeight * 0.085 } as const;
        const porch = getRoofAssembly(spec)[0].parts;
        for (const [part, finish, name] of [
            [porch.surface, roofFinish, "entry-canopy"],
            [porch.underside, finishes.soffit, "canopy-soffit"],
            [porch.trim, finishes.edge, "canopy-edge"],
        ] as const) {
            if (part) mesh(part, finish, name, seat).position.z = front + porchDepth * 0.45;
        }
        const postRun = porchDepth * 0.89;
        const profile = planRoof(spec).profile;
        const index = profile.findIndex(([run]) => run >= postRun);
        const [a, b] = [profile[index - 1], profile[index]];
        const postTop = seat + THREE.MathUtils.lerp(a[1], b[1], (postRun - a[0]) / (b[0] - a[0])) - 0.02;
        for (const station of stations) {
            mark("canopy-post", wood, station * porchWidth, ground, front + porchDepth * 0.84, width * 0.016, postTop - ground, depth * 0.022).castShadow = true;
        }
    } else if (kind === "nobleHouse") {
        for (const station of [-0.545, -0.21, 0.21, 0.545]) {
            mark("veranda-post", wood, width * station, ground, front + plan.verandaDepth * 0.88, width * 0.018, wallHeight, width * 0.018).castShadow = true;
        }
        for (const side of [-1, 1]) {
            mark("veranda-return-post", wood, side * width * 0.545, ground, depth * 0.085, width * 0.018, wallHeight, width * 0.018).castShadow = true;
        }
    } else if (plan.floorY !== null) {
        mark("floor-band", wood, 0, plan.floorY - wallHeight * 0.017, front, width, wallHeight * 0.034, depth * 0.024);
        for (const sign of [-1, 1]) {
            mark("floor-band-return", wood, sign * width / 2, plan.floorY - wallHeight * 0.017, 0, width * 0.014, wallHeight * 0.034, depth * 1.024);
            mark("upper-shutter", finishes.shutter, sign * width * 0.19, plan.floorY + wallHeight * 0.123, front, width * 0.115, wallHeight * 0.19, depth * 0.018);
            mark("side-upper-shutter", finishes.shutter, sign * width / 2, plan.floorY + wallHeight * 0.123, 0, width * 0.014, wallHeight * 0.19, depth * 0.18);
        }
    }
    return building;
}
