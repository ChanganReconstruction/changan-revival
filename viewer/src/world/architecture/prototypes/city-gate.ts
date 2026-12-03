import * as THREE from "three";
import { buildLinearWall } from "../components/linear-wall.ts";
import { getRoofParts, planRoof, type RoofSpec } from "../components/roof-factory.ts";
import { buildBrickFacing, buildRedWallSkirt } from "../components/wall-finishes.ts";

type GateDimensions = {
    passageWidths: readonly number[];
    pierWidth: number;
    endPierWidth: number;
    depth: number;
    clearance: number;
    deckThickness: number;
};

// Display dimensions in metres: defaults for comparison, not historical classifications.
export const CITY_GATE_PRESETS = {
    small: { label: "小门", passageWidths: [3.2], pierWidth: 1.4, endPierWidth: 2.4, depth: 5.2, clearance: 3.4, deckThickness: 0.9, roofShare: 0.64, story: 2.1, rise: 1.25 },
    ordinary: { label: "普通城门", passageWidths: [4.5], pierWidth: 1.6, endPierWidth: 4.5, depth: 7.6, clearance: 4.1, deckThickness: 1.25, roofShare: 0.86, story: 2.65, rise: 1.8 },
    major: { label: "重要城门", passageWidths: [4, 4.8, 4], pierWidth: 1.65, endPierWidth: 3.9, depth: 9.6, clearance: 4.6, deckThickness: 1.5, roofShare: 0.86, story: 2.85, rise: 2.2 },
    axial: { label: "主轴大门", passageWidths: [4, 4.4, 5.2, 4.4, 4], pierWidth: 1.8, endPierWidth: 4.6, depth: 12.2, clearance: 5.2, deckThickness: 1.8, roofShare: 0.57, story: 3.2, rise: 2.6 },
} as const;

export type CityGateKind = keyof typeof CITY_GATE_PRESETS;

// Front is +Z. Place the two adjoining wall runs at joins.left/right.
export function planCityGate(kind: CityGateKind, dimensions: Partial<GateDimensions> = {}) {
    const { passageWidths, pierWidth, endPierWidth, depth, clearance, deckThickness } = { ...CITY_GATE_PRESETS[kind], ...dimensions };
    if (!passageWidths.length || ![...passageWidths, pierWidth, endPierWidth, depth, clearance, deckThickness]
        .every((value) => Number.isFinite(value) && value > 0)) {
        throw new RangeError("A city gate needs at least one passage and positive dimensions");
    }
    const width = 2 * endPierWidth + (passageWidths.length - 1) * pierWidth + passageWidths.reduce((sum, value) => sum + value, 0);
    if (!Number.isFinite(width)) throw new RangeError("City gate width must be finite");
    const deckY = clearance + deckThickness;
    let edge = -width / 2 + endPierWidth;
    const passages = passageWidths.map((width, i) => {
        const passage = { x: edge + width / 2, width };
        edge += width + (i < passageWidths.length - 1 ? pierWidth : 0);
        return passage;
    });
    const piers = [
        { x: -width / 2 + endPierWidth / 2, width: endPierWidth },
        ...passages.slice(0, -1).map((passage) => ({ x: passage.x + (passage.width + pierWidth) / 2, width: pierWidth })),
        { x: width / 2 - endPierWidth / 2, width: endPierWidth },
    ];
    return { width, depth, clearance, deckThickness, deckY, passages, piers, joins: { left: -width / 2, right: width / 2 } };
}

const finish = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.91 });
const finishes = { earth: finish("#ab8a62"), coping: finish("#b09a7e"), timber: finish("#704735"), infill: finish("#a1846c"), tile: finish("#626563"), soffit: finish("#51473b") };
const cube = new THREE.BoxGeometry();
const column = new THREE.CylinderGeometry(0.46, 0.5, 1, 8);

export function buildCityGate(kind: CityGateKind, dimensions: Partial<GateDimensions> = {}, tileMaterial = finishes.tile, { brickFacing = false, passageSkirt = false } = {}) {
    const preset = CITY_GATE_PRESETS[kind];
    const plan = planCityGate(kind, dimensions);
    const gate = new THREE.Group();
    gate.name = preset.label;
    const base = new THREE.Group();
    base.name = "门座";
    const tower = new THREE.Group();
    tower.name = "门楼";
    tower.position.y = plan.deckY;
    gate.add(base, tower);

    function add<T extends THREE.Mesh>(group: THREE.Group, mesh: T, name: string) {
        mesh.name = name;
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }
    function box(group: THREE.Group, name: string, material: THREE.Material, width: number, height: number, depth: number, x: number, bottom: number, z = 0) {
        const mesh = add(group, new THREE.Mesh(cube, material), name);
        mesh.scale.set(width, height, depth);
        mesh.position.set(x, bottom + height / 2, z);
    }
    // Use the same front/back batter through the piers and the band above the passages.
    const halfDepth = (y: number) => plan.depth / 2 * (1 - 0.22 * y / plan.deckY);
    function battered(name: string, width: number, x: number, bottom: number, top: number, extraDepth = 0) {
        const from = halfDepth(bottom) + extraDepth;
        const to = halfDepth(top) + extraDepth;
        const geometry = buildLinearWall([{ x: -0.5, z: 0, base: bottom }, { x: 0.5, z: 0, base: bottom }], {
            height: top - bottom, exteriorBase: from, exteriorTop: to, interiorBase: from, interiorTop: to,
        });
        // Unit length in X keeps the requested passage and wall-join coordinates exact.
        const mesh = add(base, new THREE.Mesh(geometry, finishes.earth), name);
        mesh.scale.x = width;
        mesh.position.x = x;
    }
    for (const [i, pier] of plan.piers.entries()) {
        const end = i === 0 || i === plan.piers.length - 1;
        const wingPlatform = kind === "axial" && end;
        battered(wingPlatform ? "翼台" : "门墩", pier.width, pier.x, 0, wingPlatform ? plan.deckY : plan.clearance, wingPlatform ? plan.depth * 0.06 : 0);
    }
    const lintelWidth = kind === "axial" ? plan.width - 2 * plan.piers[0].width : plan.width;
    battered("门道上横墙", lintelWidth, 0, plan.clearance, plan.deckY);
    const coping = Math.min(0.19, plan.deckThickness * 0.23);
    const copingDepth = halfDepth(plan.deckY) * 2 + coping;
    box(base, "台口压边", finishes.coping, lintelWidth, coping, copingDepth, 0, plan.deckY - coping);
    if (kind === "axial") {
        for (const pier of [plan.piers[0], plan.piers.at(-1)!]) {
            box(base, "翼台压边", finishes.coping, pier.width, coping, copingDepth + plan.depth * 0.12, pier.x, plan.deckY - coping);
        }
    }
    if (brickFacing) {
        // One low patch on the outer part of the left pier, pitched to match the earth face.
        const pier = plan.piers[0];
        const height = Math.min(1.12, plan.clearance * 0.4);
        const wing = kind === "axial" ? plan.depth * 0.06 : 0;
        const batter = (halfDepth(height) - halfDepth(0)) / height;
        const patch = buildBrickFacing(pier.width * 0.69, height, Math.min(0.055, plan.depth * 0.02), batter);
        patch.position.set(plan.joins.left, 0, halfDepth(0) + wing);
        base.add(patch);
    }
    if (passageSkirt) {
        // Paint just one wall of the first passage. Keep the finish inside the opening.
        const divider = plan.piers[1];
        const height = Math.min(1.15, plan.clearance * 0.26);
        const mesh = buildRedWallSkirt(2 * halfDepth(height) * 0.96, height);
        mesh.rotation.y = -Math.PI / 2;
        mesh.position.set(divider.x - divider.width / 2 - Math.min(0.003, plan.passages[0].width * 0.001), height / 2, 0);
        base.add(mesh);
    }

    function roof(group: THREE.Group, spec: RoofSpec, y: number) {
        const { surface, underside, trim, ridge } = getRoofParts(spec);
        const offset = -(planRoof(spec).mountingY ?? 0);
        for (const [geometry, material, name] of [
            [surface, tileMaterial, "瓦面"], [underside, finishes.soffit, "檐底"],
            [trim, finishes.tile, "包边"], [ridge, finishes.tile, "正脊"],
        ] as const) {
            if (geometry) add(group, new THREE.Mesh(geometry, material), name).position.y = y + offset;
        }
    }
    function story(group: THREE.Group, name: string, width: number, depth: number, height: number, bottom: number, bays: number) {
        const posts = Math.min(width / bays, depth, height) * 0.14;
        box(group, name, finishes.infill, width * 0.86, height, depth * 0.56, 0, bottom);
        for (const z of [-depth / 2, depth / 2]) {
            for (let i = 0; i <= bays; i++) {
                const x = width * (i / bays - 0.5);
                const foot = posts * 0.42;
                box(group, "柱础", finishes.coping, posts * 1.28, foot, posts * 1.28, x, bottom, z);
                const mesh = add(group, new THREE.Mesh(column, finishes.timber), "门楼柱");
                mesh.scale.set(posts, height - foot, posts);
                mesh.position.set(x, bottom + (height + foot) / 2, z);
            }
            box(group, "檐梁", finishes.timber, width + posts, posts, posts, 0, bottom + height - posts, z);
        }
        for (const x of [-width / 2, width / 2]) {
            box(group, "檐梁", finishes.timber, posts, posts, depth, x, bottom + height - posts);
        }
    }
    function pavilion(name: string, x: number, roofWidth: number, roofDepth: number, height: number, rise: number, bays: number, upperStory = false) {
        const group = new THREE.Group();
        group.name = name;
        group.position.x = x;
        const width = roofWidth * 0.79, depth = roofDepth * 0.68;
        story(group, "下层楼身", width, depth, height, 0, bays);
        if (upperStory) {
            const opening = { width: roofWidth * 0.52, depth: roofDepth * 0.51 };
            const lowerRise = rise * 0.52;
            roof(group, { type: "hip", width: roofWidth, depth: roofDepth, rise: lowerRise, opening }, height);
            const upperY = height + lowerRise;
            const upperHeight = height * 0.39;
            box(group, "檐间围板", finishes.timber, opening.width, lowerRise, opening.depth, 0, height);
            story(group, "上层楼身", opening.width * 0.96, opening.depth * 0.93, upperHeight, upperY, bays);
            roof(group, { type: "hip", width: roofWidth * 0.71, depth: roofDepth * 0.72, rise }, upperY + upperHeight);
        } else {
            const type = kind === "small" ? "gable" : "hipgable";
            roof(group, { type, width: roofWidth, depth: roofDepth, rise }, height);
        }
        tower.add(group);
    }

    pavilion("主楼", 0, plan.width * preset.roofShare, plan.depth * 0.88, preset.story, preset.rise, kind === "small" ? 1 : kind === "axial" ? 5 : 3, kind === "major" || kind === "axial");
    if (kind === "axial") {
        for (const [side, sign] of [["左翼楼", -1], ["右翼楼", 1]] as const) {
            pavilion(side, sign * plan.width * 0.40, plan.width * 0.17, plan.depth * 0.58, 1.95, 1.15, 2);
        }
    }
    return gate;
}
