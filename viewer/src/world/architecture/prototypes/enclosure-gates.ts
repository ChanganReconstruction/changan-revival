import * as THREE from "three";
import { getRoofParts, planRoof, type RoofSpec } from "../components/roof-factory.ts";
import { getWallGeometry } from "../components/wall-factory.ts";

type GateDimensions = { clearWidth: number; clearHeight: number; depth: number };
export type CourtyardGateKind = "frame" | "canopy" | "roofed" | "passage";
type GateStyle = "ward" | "wardHall" | CourtyardGateKind;

const ward = { clearWidth: 5.4, clearHeight: 3.6, depth: 4.2 };
const wardHall = { clearWidth: 4.4, clearHeight: 3.45, depth: 5.1 };
const courtyard = {
    frame: { clearWidth: 1.65, clearHeight: 2.05, depth: 0.36 },
    canopy: { clearWidth: 1.95, clearHeight: 2.2, depth: 0.62 },
    roofed: { clearWidth: 2.55, clearHeight: 2.55, depth: 2.4 },
    passage: { clearWidth: 2.35, clearHeight: 2.6, depth: 5.1 },
};
const finish = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.94 });
const finishes = { timber: finish("#79513e"), earth: finish("#b09a7a"), tile: finish("#626563"), soffit: finish("#51473b") };
const cube = new THREE.BoxGeometry();

// The gate is centred, front +Z; the enclosure walls begin at the returned local X joins.
function plan(defaults: GateDimensions, dimensions: Partial<GateDimensions>, style: GateStyle) {
    const { clearWidth, clearHeight, depth } = { ...defaults, ...dimensions };
    if (![clearWidth, clearHeight, depth].every((value) => Number.isFinite(value) && value > 0)) {
        throw new RangeError("Enclosure gate dimensions must be positive finite metres");
    }
    const scale = Math.min(clearWidth, clearHeight);
    const jamb = scale * (style === "ward" || style === "wardHall" ? 0.12 : 0.095);
    const cheek = style === "wardHall" ? scale * 0.82 : style === "roofed" ? scale * 0.21 : style === "passage" ? scale * 0.15 : 0;
    const lintel = scale * 0.12;
    const postDepth = Math.min(jamb, depth / 3);
    const half = clearWidth / 2 + jamb + cheek;
    const joinZ = style === "ward" ? (depth - postDepth) / 2 : 0;
    return { clearWidth, clearHeight, depth, jamb, cheek, lintel, postDepth, joins: { left: -half, right: half, z: joinZ } };
}

export function planWardGate(dimensions: Partial<GateDimensions> = {}) {
    return plan(ward, dimensions, "ward");
}

export function planWardHallGate(dimensions: Partial<GateDimensions> = {}) {
    return plan(wardHall, dimensions, "wardHall");
}

export function planCourtyardGate(kind: CourtyardGateKind, dimensions: Partial<GateDimensions> = {}) {
    return plan(courtyard[kind], dimensions, kind);
}

function add(group: THREE.Group, name: string, geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
}

function timber(group: THREE.Group, name: string, width: number, height: number, depth: number, x: number, bottom: number, z: number, material = finishes.timber) {
    const mesh = add(group, name, cube, material);
    mesh.scale.set(width, height, depth);
    mesh.position.set(x, bottom + height / 2, z);
}

function earthenWall(group: THREE.Group, name: string, width: number, height: number, depth: number, x: number, z: number) {
    add(group, name, getWallGeometry({ width, height, thickness: depth }), finishes.earth)
        .position.set(x, 0, z + depth / 2);
}

function addRoof(gate: THREE.Group, roof: RoofSpec, eaveY: number, tileMaterial: THREE.Material, alongPassage = false) {
    const roofY = eaveY - (planRoof(roof).mountingY ?? 0);
    const { surface, underside, trim, ridge } = getRoofParts(roof);
    for (const [name, geometry, material] of [
        ["瓦面", surface, tileMaterial], ["檐底", underside, finishes.soffit], ["包边", trim, finishes.tile], ["正脊", ridge, finishes.tile],
    ] as const) {
        if (!geometry) continue;
        const mesh = add(gate, name, geometry, material);
        mesh.position.y = roofY;
        if (alongPassage) mesh.rotation.y = Math.PI / 2;
    }
}

function buildGatehouse(spec: ReturnType<typeof plan>, style: "ward" | "wardHall" | "roofed" | "passage", tileMaterial: THREE.Material) {
    const gate = new THREE.Group();
    gate.name = { ward: "坊门", wardHall: "三开间坊门", roofed: "门屋式院门", passage: "深廊式院门" }[style];
    const { clearWidth, clearHeight, depth, jamb, cheek, lintel, postDepth, joins } = spec;
    const postX = (clearWidth + jamb) / 2;
    const gateWidth = clearWidth + 2 * jamb;
    const eaveY = clearHeight + lintel;
    for (const sign of [-1, 1]) {
        for (const z of [-(depth - postDepth) / 2, (depth - postDepth) / 2]) {
            timber(gate, "门柱", jamb, clearHeight, postDepth, sign * postX, 0, z);
        }
        // Side beams support the roof without enclosing the ward gate.
        timber(gate, "纵梁", jamb, lintel, depth - 2 * postDepth, sign * postX, clearHeight, 0);
        if (style === "wardHall") {
            // Side rooms open to the rear, leaving the facade and central passage distinct.
            const wingX = joins.right - cheek / 2;
            const wall = Math.min(jamb * 0.65, cheek * 0.2, depth * 0.2);
            earthenWall(gate, "侧房前墙", cheek, eaveY, wall, sign * wingX, (depth - wall) / 2);
            earthenWall(gate, "侧房外墙", wall, eaveY, depth - wall, sign * (joins.right - wall / 2), -wall / 2);
            earthenWall(gate, "侧房内墙", wall, eaveY, depth - wall, sign * (gateWidth / 2 + wall / 2), -wall / 2);
        } else if (style === "passage") {
            earthenWall(gate, "深廊侧墙", cheek, eaveY, depth, sign * (joins.right - cheek / 2), 0);
            timber(gate, "门柱", jamb, clearHeight, postDepth, sign * postX, 0, 0);
        } else if (cheek) {
            earthenWall(gate, "门屋侧墙", cheek, eaveY, depth * 0.32, sign * (joins.right - cheek / 2), 0);
        }
    }
    for (const sign of [-1, 1]) {
        timber(gate, "门楣", gateWidth, lintel, postDepth, 0, clearHeight, sign * (depth - postDepth) / 2);
    }
    const overhang = Math.min(clearWidth, clearHeight, depth) * (style === "ward" ? 0.28 : 0.21);
    const roofWidth = 2 * (joins.right + overhang);
    const roofDepth = depth + 2 * overhang;
    const roof: RoofSpec = {
        type: style === "ward" ? "hipgable" : style === "wardHall" ? "hip" : "gable",
        width: style === "passage" ? roofDepth : roofWidth,
        depth: style === "passage" ? roofWidth : roofDepth,
        rise: style === "passage" ? roofWidth * 0.31 : depth * (style === "ward" ? 0.47 : 0.36),
    };
    addRoof(gate, roof, eaveY, tileMaterial, style === "passage");
    return gate;
}

export function buildWardGate(dimensions: Partial<GateDimensions> = {}, tileMaterial: THREE.Material = finishes.tile) {
    return buildGatehouse(planWardGate(dimensions), "ward", tileMaterial);
}

export function buildWardHallGate(dimensions: Partial<GateDimensions> = {}, tileMaterial: THREE.Material = finishes.tile) {
    return buildGatehouse(planWardHallGate(dimensions), "wardHall", tileMaterial);
}

export function buildCourtyardGate(kind: CourtyardGateKind, dimensions: Partial<GateDimensions> = {}, tileMaterial: THREE.Material = finishes.tile) {
    const spec = planCourtyardGate(kind, dimensions);
    if (kind === "roofed" || kind === "passage") return buildGatehouse(spec, kind, tileMaterial);

    const gate = new THREE.Group();
    gate.name = kind === "canopy" ? "门罩式院门" : "简式院门";
    const { clearWidth, clearHeight, depth, jamb, lintel, joins } = spec;
    for (const sign of [-1, 1]) timber(gate, "门框立柱", jamb, clearHeight, depth, sign * (clearWidth + jamb) / 2, 0, 0);
    timber(gate, "门框横楣", 2 * joins.right, lintel, depth, 0, clearHeight, 0);
    if (kind === "canopy") {
        const overhang = Math.min(clearWidth, clearHeight) * 0.16;
        addRoof(gate, { type: "gable", width: 2 * (joins.right + overhang), depth: depth + 2 * overhang, rise: overhang }, clearHeight + lintel, tileMaterial);
    }
    return gate;
}

const estate = { clearWidth: 3.5, clearHeight: 3.15, depth: 5.2 };
const wutou = { clearWidth: 3.35, clearHeight: 2.75, depth: 0.6 };

export function planEstateGatehouse(dimensions: Partial<GateDimensions & { sideBay: number }> = {}) {
    const spec = plan(estate, dimensions, "roofed");
    const sideBay = dimensions.sideBay ?? 1.95;
    if (!Number.isFinite(sideBay) || sideBay <= 0) throw new RangeError("Estate gate side bay must be positive finite metres");
    const innerPostX = (spec.clearWidth + spec.jamb) / 2;
    const outerPostX = innerPostX + spec.jamb + sideBay;
    const half = outerPostX + spec.jamb / 2;
    return { ...spec, sideBay, innerPostX, outerPostX, joins: { left: -half, right: half, z: 0 } };
}

function addOpenLeaves(gate: THREE.Group, clearWidth: number, clearHeight: number, jamb: number, z: number) {
    const thickness = jamb * 0.38;
    for (const sign of [-1, 1]) {
        // Both leaves are swung inward fully, leaving the measured opening unobstructed.
        timber(gate, "开启板门", thickness, clearHeight * 0.96, clearWidth / 2,
            sign * (clearWidth + thickness) / 2, clearHeight * 0.025, z - clearWidth / 4);
    }
}

// Three bays under one roof, with a single door line behind the front colonnade.
export function buildEstateGatehouse(dimensions: Parameters<typeof planEstateGatehouse>[0] = {}, tileMaterial: THREE.Material = finishes.tile) {
    const { clearWidth, clearHeight, depth, jamb, sideBay, innerPostX, outerPostX, lintel, postDepth, joins } = planEstateGatehouse(dimensions);
    const gate = new THREE.Group();
    gate.name = "三间宅门";
    const rowZ = (depth - postDepth) / 2;
    const eaveY = clearHeight + lintel;
    for (const sign of [-1, 1]) {
        for (const x of [innerPostX, outerPostX]) {
            for (const z of [-rowZ, rowZ]) timber(gate, "门柱", jamb, clearHeight, postDepth, sign * x, 0, z);
            timber(gate, "纵梁", jamb, lintel, depth, sign * x, clearHeight, 0);
        }
        timber(gate, "内门柱", jamb, clearHeight, postDepth, sign * innerPostX, 0, 0);
        const wall = Math.min(postDepth, sideBay / 4);
        earthenWall(gate, "次间封墙", sideBay, clearHeight, wall, sign * (innerPostX + outerPostX) / 2, 0);
        earthenWall(gate, "山面墙", wall, clearHeight, depth - 2 * postDepth, sign * outerPostX, 0);
    }
    for (const z of [-rowZ, 0, rowZ]) timber(gate, "通面横梁", joins.right * 2, lintel, postDepth, 0, clearHeight, z);
    addOpenLeaves(gate, clearWidth, clearHeight, jamb, 0);
    const overhang = Math.min(clearWidth, clearHeight, depth) * 0.24;
    addRoof(gate, { type: "gable", width: 2 * (joins.right + overhang), depth: depth + 2 * overhang, rise: depth * 0.36 }, eaveY, tileMaterial);
    return gate;
}

// The raised post heads are a visual interpretation; their Tang form is not specified by the regulations.
export function planWutouGate(dimensions: Partial<GateDimensions> = {}) {
    return plan(wutou, dimensions, "frame");
}

export function buildWutouGate(dimensions: Partial<GateDimensions> = {}) {
    const { clearWidth, clearHeight, depth, jamb, lintel, joins } = planWutouGate(dimensions);
    const gate = new THREE.Group();
    gate.name = "乌头门";
    const beamTop = clearHeight + lintel;
    for (const sign of [-1, 1]) {
        const x = sign * (clearWidth + jamb) / 2;
        timber(gate, "出头立柱", jamb, beamTop + clearHeight * 0.18, depth, x, 0, 0);
        timber(gate, "深色柱头", jamb, clearHeight * 0.10, depth, x, beamTop + clearHeight * 0.18, 0, finishes.soffit);
    }
    timber(gate, "横枋", joins.right * 2, lintel, depth, 0, clearHeight, 0);
    addOpenLeaves(gate, clearWidth, clearHeight, jamb, 0);
    return gate;
}

export function buildTwoStageEstateGate(dimensions: Parameters<typeof planEstateGatehouse>[0] = {}, tileMaterial: THREE.Material = finishes.tile) {
    const { clearWidth, clearHeight } = planEstateGatehouse(dimensions);
    const gate = new THREE.Group();
    gate.name = "乌头门＋门屋";
    const hall = buildEstateGatehouse(dimensions, tileMaterial);
    const frontGate = buildWutouGate({ clearWidth: clearWidth * 0.96, clearHeight: clearHeight * 0.87 });
    const front = new THREE.Box3().setFromObject(hall).max.z;
    const rear = new THREE.Box3().setFromObject(frontGate).min.z;
    frontGate.position.z = front - rear + 1.15;
    gate.add(hall, frontGate);
    return gate;
}

export function buildEstateGateWithSideGate(
    dimensions: Parameters<typeof planEstateGatehouse>[0] = {},
    tileMaterial: THREE.Material = finishes.tile,
    side: "left" | "right" = "right",
) {
    const { clearWidth, clearHeight } = planEstateGatehouse(dimensions);
    const gate = new THREE.Group();
    gate.name = "三间宅门＋单侧小门";
    const hall = buildEstateGatehouse(dimensions, tileMaterial);
    const smallGate = buildCourtyardGate("canopy", { clearWidth: clearWidth * 0.46, clearHeight: clearHeight * 0.64 }, tileMaterial);
    smallGate.name = "独立侧门";
    const hallBounds = new THREE.Box3().setFromObject(hall);
    const smallBounds = new THREE.Box3().setFromObject(smallGate);
    smallGate.position.set(
        side === "left" ? hallBounds.min.x - smallBounds.max.x - 1.05 : hallBounds.max.x - smallBounds.min.x + 1.05,
        0,
        hallBounds.max.z - smallBounds.max.z - 0.8,
    );
    gate.add(hall, smallGate);
    return gate;
}
