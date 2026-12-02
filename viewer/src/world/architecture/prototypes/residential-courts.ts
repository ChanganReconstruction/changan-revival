import * as THREE from "three";
import { getWallGeometry } from "../components/wall-factory.ts";
import { buildBuilding, type BuildingKind } from "./building-family.ts";
import { buildCourtyardGate, type CourtyardGateKind, planCourtyardGate } from "./enclosure-gates.ts";
import { buildOpenBuilding, type OpenBuildingKind } from "./open-buildings.ts";

type Residence = { kind: BuildingKind; x: number; z: number; turn?: number };
type OpenStructure = { kind: OpenBuildingKind; x: number; z: number; turn?: number; width?: number };
type Divider = { kind: CourtyardGateKind; z: number; x: number; clearWidth: number; clearHeight?: number };
type CourtSpec = {
    label: string; width: number; depth: number; wallHeight: number;
    residences: readonly Residence[]; open: readonly OpenStructure[]; gates: readonly Divider[];
    routes: readonly (readonly [number, number])[][];
};
const cross = Math.PI / 2;

// Metrical display layouts, not surveyed sites. Front is +Z; routes terminate in open yards.
export const RESIDENTIAL_COURTS = {
    small: {
        label: "普通小院", width: 18, depth: 19, wallHeight: 1.42,
        residences: [{ kind: "dwelling", x: 1.8, z: -4.6 }, { kind: "lowHouse", x: -5.7, z: 3.0, turn: cross }],
        open: [],
        gates: [{ kind: "frame", x: 1.8, z: 9.5, clearWidth: 1.65 }],
        routes: [[[1.8, 9.5], [1.8, 0.1]]],
    },
    prosperous: {
        label: "宽裕宅院", width: 37, depth: 36, wallHeight: 1.78,
        residences: [
            { kind: "mainHouse", x: 0, z: -3 },
            { kind: "lowHouse", x: -13.7, z: 0, turn: cross },
            { kind: "lowHouse", x: 13.7, z: 0, turn: -cross },
            { kind: "dwelling", x: -4.3, z: -12.8 },
        ],
        open: [],
        gates: [{ kind: "roofed", x: 0, z: 18, clearWidth: 2.55 }, { kind: "canopy", x: 0, z: 8, clearWidth: 2.25 }],
        routes: [[[0, 18], [0, 2.7]], [[0, 5.4], [8.9, 5.4], [8.9, -11.5], [3.0, -11.5]]],
    },
    noble: {
        label: "贵族宅第", width: 52, depth: 56, wallHeight: 2.15,
        residences: [
            { kind: "nobleHouse", x: 0, z: -1 },
            { kind: "lowHouse", x: -15.7, z: 22.3, turn: cross },
            { kind: "dwelling", x: 18.8, z: 6.3, turn: -cross },
            { kind: "lowHouse", x: -18.8, z: -5.5 },
            { kind: "courtLoft", x: 8.5, z: -20.7 },
        ],
        open: [
            { kind: "narrowGallery", x: -18.8, z: 4.2, turn: cross, width: 12.12 },
            { kind: "squarePavilion", x: 20.4, z: -20 },
        ],
        gates: [
            { kind: "roofed", x: 0, z: 28, clearWidth: 4.0, clearHeight: 2.95 },
            { kind: "roofed", x: 0, z: 17, clearWidth: 3.2 },
            { kind: "canopy", x: 13.1, z: -12, clearWidth: 2.25 },
        ],
        routes: [[[0, 28], [0, 15]], [[0, 15.6], [13.1, 15.6], [13.1, -16.1], [8.5, -16.1]], [[13.1, -16.1], [20.4, -16.1]]],
    },
} as const satisfies Record<string, CourtSpec>;

export type ResidentialCourtKind = keyof typeof RESIDENTIAL_COURTS;
type WallRun = { x1: number; x2: number; z1: number; z2: number };
const wallThickness = 0.38;

export function planResidentialCourt(kind: ResidentialCourtKind) {
    const spec: CourtSpec = RESIDENTIAL_COURTS[kind];
    const { width, depth, gates } = spec;
    const walls: WallRun[] = [
        { x1: -width / 2, x2: -width / 2, z1: -depth / 2, z2: depth / 2 },
        { x1: width / 2, x2: width / 2, z1: -depth / 2, z2: depth / 2 },
        { x1: -width / 2, x2: width / 2, z1: -depth / 2, z2: -depth / 2 },
    ];
    for (const gate of gates) {
        const { joins } = planCourtyardGate(gate.kind, gate);
        walls.push(
            { x1: -width / 2, x2: gate.x + joins.left, z1: gate.z, z2: gate.z },
            { x1: gate.x + joins.right, x2: width / 2, z1: gate.z, z2: gate.z },
        );
    }
    return { ...spec, walls, entries: gates.length };
}

const finish = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.96 });
const earth = finish("#ad9779"), soil = finish("#c3b192"), path = finish("#bca98b");

export function buildResidentialCourt(kind: ResidentialCourtKind, tileMaterial?: THREE.MeshStandardMaterial) {
    const plan = planResidentialCourt(kind);
    const group = new THREE.Group();
    group.name = plan.label;

    function ground(name: string, width: number, depth: number, x: number, y: number, z: number, material: THREE.Material) {
        const part = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
        part.name = name;
        part.rotation.x = -cross;
        part.position.set(x, y, z);
        part.receiveShadow = true;
        group.add(part);
    }
    ground("court-earth", plan.width, plan.depth, 0, 0.008, 0, soil);
    for (const route of plan.routes) {
        for (let i = 1; i < route.length; i++) {
            const [x, z] = route[i - 1], [nextX, nextZ] = route[i];
            ground("packed-earth-path", Math.abs(x - nextX) + 1.34, Math.abs(z - nextZ) + 1.34, (x + nextX) / 2, 0.015, (z + nextZ) / 2, path);
        }
    }
    for (const { x1, x2, z1, z2 } of plan.walls) {
        const wall = new THREE.Mesh(getWallGeometry({ width: Math.hypot(x2 - x1, z2 - z1), height: plan.wallHeight, thickness: wallThickness }), earth);
        wall.name = "enclosure-wall";
        wall.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
        wall.rotation.y = z1 === z2 ? 0 : cross;
        wall.castShadow = wall.receiveShadow = true;
        group.add(wall);
    }
    for (const gate of plan.gates) {
        const model = buildCourtyardGate(gate.kind, gate, tileMaterial);
        model.name = "courtyard-gate";
        model.position.set(gate.x, 0, gate.z);
        group.add(model);
    }
    for (const building of plan.residences) {
        const model = buildBuilding(building.kind, {}, tileMaterial, `${kind}:${building.x}:${building.z}`);
        model.position.set(building.x, 0, building.z);
        model.rotation.y = building.turn ?? 0;
        group.add(model);
    }
    for (const structure of plan.open) {
        const model = buildOpenBuilding(structure.kind, structure.width === undefined ? {} : { width: structure.width }, tileMaterial);
        model.position.set(structure.x, 0, structure.z);
        model.rotation.y = structure.turn ?? 0;
        group.add(model);
    }
    return group;
}
