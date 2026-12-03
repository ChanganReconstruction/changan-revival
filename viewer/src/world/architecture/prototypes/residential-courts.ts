import * as THREE from "three";
import { buildGarden, GARDENS, type GardenKind } from "../../factories/garden-factory.ts";
import { buildRoadParts, type RoadPoint } from "../../factories/road-factory.ts";
import { buildPlantBatch, type PlantPlacement } from "../../vegetation/plant-factory.ts";
import { getWallGeometry } from "../components/wall-factory.ts";
import { buildBuilding, type BuildingKind } from "./building-family.ts";
import { buildCourtyardGate, buildEstateGatehouse, buildWutouGate, type CourtyardGateKind, planCourtyardGate, planEstateGatehouse, planWutouGate } from "./enclosure-gates.ts";
import { buildOpenBuilding, type OpenBuildingKind } from "./open-buildings.ts";

type Residence = { kind: BuildingKind; x: number; z: number; turn?: number; width?: number; depth?: number; use?: string };
type OpenStructure = { kind: OpenBuildingKind; x: number; z: number; turn?: number; width?: number; use?: string };
type Divider = { kind: CourtyardGateKind | "estate" | "wutou"; z: number; x: number; clearWidth: number; clearHeight?: number; depth?: number; sideBay?: number; run?: readonly [number, number] };
type WallRun = { x1: number; x2: number; z1: number; z2: number };
type CourtGarden = { kind: GardenKind; x: number; z: number; width: number; depth: number };
type CourtSpec = {
    label: string; width: number; depth: number; wallHeight: number;
    residences: readonly Residence[]; open: readonly OpenStructure[]; gates: readonly Divider[];
    routes: readonly (readonly RoadPoint[])[];
    pathWidth?: number;
    partitions?: readonly WallRun[];
    garden?: CourtGarden;
    plants?: readonly PlantPlacement[];
};
const cross = Math.PI / 2;
const plant = (kind: PlantPlacement["kind"], x: number, z: number, height: number): PlantPlacement => ({ kind, x, z, height, scale: 1, rotation: 0 });
const sideGarden = { kind: "pondCourt", x: 14.5, z: -7.5, width: 19.8, depth: 23 } as const;
const rearGarden = { kind: "bridgeGarden", x: -9, z: -21.5, width: 37, depth: 22 } as const;
const doubleGarden = { kind: "pondCourt", x: -5, z: -45.9, width: 28, depth: 12 } as const;
const estateGarden = { kind: "islandGarden", x: 40, z: -31.5, width: 36, depth: 61 } as const;

function gardenEntry(garden: CourtGarden): RoadPoint {
    const layout = GARDENS[garden.kind];
    const [x, z] = layout.routes[0].points[0];
    return [garden.x + x * garden.width / layout.width, garden.z + z * garden.depth / layout.depth];
}
const sideEntry = gardenEntry(sideGarden);
const rearEntry = gardenEntry(rearGarden);
const doubleEntry = gardenEntry(doubleGarden);
const estateEntry = gardenEntry(estateGarden);

// Schematic lots, in metres. Front is +Z. See residential-courts-design.md for sources.
export const RESIDENTIAL_COURTS = {
    small: {
        label: "普通小院", width: 18, depth: 19, wallHeight: 1.42,
        residences: [{ kind: "dwelling", x: 0.5, z: -4.6 }, { kind: "lowHouse", x: -5.7, z: 3.0, turn: cross }],
        open: [],
        gates: [{ kind: "frame", x: 0.5, z: 9.5, clearWidth: 1.65 }],
        routes: [[[0.5, 9.5], [0.5, 0.1]], [[0.5, 3], [-2.4, 3]]],
        plants: [plant("apricot", 5.8, 5.5, 2.3), plant("rounded", 6.8, 3.8, 0.62)],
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
        plants: [
            plant("apricot", -10.5, 12.6, 2.8), plant("apricot", 10.5, 12.6, 2.8),
            plant("rounded", -12.4, 13.2, 0.7), plant("rounded", 12.4, 13.2, 0.7),
        ],
    },
    noble: {
        label: "贵族宅第", width: 52, depth: 56, wallHeight: 2.15,
        residences: [
            { kind: "nobleHouse", x: 0, z: -5, width: 15, depth: 8.2, use: "正堂" },
            { kind: "lowHouse", x: -11.5, z: 23, turn: Math.PI, use: "西门房" },
            { kind: "lowHouse", x: 11.5, z: 23, turn: Math.PI, use: "东门房" },
            { kind: "dwelling", x: -19, z: 9.1, turn: cross, use: "西厢房" },
            { kind: "dwelling", x: 19, z: 9.1, turn: -cross, use: "东厢房" },
            { kind: "lowHouse", x: -18.8, z: -5.5 },
            { kind: "courtLoft", x: 8.5, z: -20.7 },
        ],
        open: [
            { kind: "narrowGallery", x: -19, z: -14.8, turn: cross, width: 9.7 },
            { kind: "squarePavilion", x: 20.4, z: -20 },
        ],
        gates: [
            { kind: "roofed", x: 0, z: 28, clearWidth: 4.0, clearHeight: 2.95 },
            { kind: "roofed", x: 0, z: 17, clearWidth: 3.2 },
            { kind: "canopy", x: 13.1, z: -12, clearWidth: 2.25 },
        ],
        routes: [
            [[0, 28], [0, 6]], [[0, 9.1], [-13.2, 9.1]], [[0, 9.1], [13.2, 9.1]],
            [[13.1, 9.1], [13.1, -16.1], [8.5, -16.1]], [[13.1, -16.1], [20.4, -16.1]],
        ],
        plants: [
            plant("cypress", -6.4, 20.4, 3.25), plant("cypress", 6.4, 20.4, 3.25),
            plant("pine", -10.4, -19.9, 3.6), plant("rounded", -7.8, -18.8, 0.8),
        ],
    },
    offset: {
        label: "折入夹巷小院", width: 15, depth: 28, wallHeight: 1.52, pathWidth: 1.3,
        residences: [{ kind: "lowHouse", x: -2.65, z: 7, turn: cross }, { kind: "dwelling", x: -1.25, z: -8.5 }],
        open: [],
        gates: [{ kind: "frame", x: 4.6, z: 14, clearWidth: 1.65 }],
        partitions: [{ x1: -7.5, x2: 2.65, z1: 1.4, z2: 1.4 }],
        routes: [[[4.6, 14], [4.6, -3.6], [-1.25, -3.6]]],
        plants: [
            { ...plant("plum", -5, -2.1, 2.15), width: 2.8 },
            { ...plant("spreading", 0.7, 2.2, 0.53), width: 1.4, depth: 1.1 },
        ],
    },
    paired: {
        label: "并列双院", width: 36, depth: 25, wallHeight: 1.55, pathWidth: 1.45,
        residences: [
            { kind: "dwelling", x: -9.6, z: -6.9 }, { kind: "mainHouse", x: 9.6, z: -5.8 },
            { kind: "lowHouse", x: -12.8, z: 5.8, turn: cross },
        ],
        open: [],
        gates: [{ kind: "frame", x: -9.6, z: 12.5, clearWidth: 1.7 }, { kind: "canopy", x: 9.6, z: 12.5, clearWidth: 2.1 }],
        partitions: [{ x1: 0, x2: 0, z1: -12.5, z2: 12.5 }],
        routes: [[[-9.6, 12.5], [-9.6, -2.2]], [[9.6, 12.5], [9.6, 0.9]]],
        plants: [plant("apricot", -3.5, 6.1, 2.25), plant("osmanthus", 3.4, 4.8, 2.65), plant("rounded", 4.4, 7.4, 0.61)],
    },
    workCourt: {
        label: "劳作前庭", width: 28, depth: 32, wallHeight: 1.5, pathWidth: 2.1,
        residences: [{ kind: "dwelling", x: -4.9, z: -9, use: "后排主屋" }, { kind: "lowHouse", x: 7.5, z: -9, use: "后排备料屋" }],
        open: [{ kind: "wideGallery", x: -9.1, z: 3.6, width: 10, turn: cross }],
        gates: [{ kind: "canopy", x: 6.6, z: 16, clearWidth: 2.35 }],
        routes: [[[6.6, 16], [6.6, -3.3], [-4.9, -3.3]], [[6.6, 3.6], [-6, 3.6]]],
        plants: [plant("elm", 10.3, 9.2, 3.2), plant("spreading", 11, 12.1, 0.6)],
    },
    sideGarden: {
        label: "侧园官宅", width: 50, depth: 43, wallHeight: 1.92, pathWidth: 1.75,
        residences: [
            { kind: "officialHouse", x: -10, z: -10.1, use: "正堂" },
            { kind: "lowHouse", x: -20, z: 15, width: 6.3, depth: 3.75, turn: cross, use: "西厢房" },
            { kind: "lowHouse", x: 0, z: 15, width: 6.3, depth: 3.75, turn: -cross, use: "东厢房" },
        ],
        open: [{ kind: "narrowGallery", x: 2.45, z: 0.7, turn: cross, width: 10 }],
        gates: [{ kind: "roofed", x: -10, z: 21.5, clearWidth: 2.9 }],
        partitions: [
            { x1: 4.5, x2: 4.5, z1: -21.5, z2: 8.7 },
            { x1: 4.5, x2: 4.5, z1: 11.7, z2: 21.5 },
        ],
        routes: [[[-10, 21.5], [-10, -2.3]], [[-10, 10.2], [sideEntry[0], 10.2], sideEntry]],
        garden: sideGarden,
        plants: [
            plant("cypress", -15.6, 18.9, 2.8), plant("cypress", -4.4, 18.9, 2.8),
            plant("willow", 21, 8, 3.25), plant("rounded", 22, 6.5, 0.75),
            plant("osmanthus", 19.5, 15.8, 2.9), plant("spreading", 17.3, 17.5, 0.68),
            plant("flowering", 21.4, 17.9, 0.65),
        ],
    },
    rearGarden: {
        label: "后园跨池宅第", width: 61, depth: 67, wallHeight: 2.12, pathWidth: 1.75,
        residences: [
            { kind: "nobleHouse", x: -11, z: -1.8, width: 15.5, depth: 9, use: "正堂" },
            { kind: "lowHouse", x: -19.5, z: 29, width: 6.4, depth: 3.6, turn: Math.PI, use: "西门房" },
            { kind: "lowHouse", x: -2.5, z: 29, width: 6.4, depth: 3.6, turn: Math.PI, use: "东门房" },
            { kind: "dwelling", x: -24.9, z: 15.1, width: 10.1, depth: 5.2, turn: cross, use: "西厢房" },
            { kind: "dwelling", x: 2.9, z: 15.1, width: 10.1, depth: 5.2, turn: -cross, use: "东厢房" },
            { kind: "lowHouse", x: 22, z: 28.6, width: 8.5, depth: 4.15, turn: Math.PI, use: "外院仓房" },
            { kind: "lowHouse", x: 26.1, z: 18, width: 6.8, depth: 4.3, turn: -cross, use: "家务院灶间" },
            { kind: "lowHouse", x: 26.1, z: 9.6, width: 6.8, depth: 4.3, turn: -cross, use: "家务院储藏屋" },
            { kind: "mainHouse", x: 21, z: 0.8, width: 9.4, depth: 5.0, use: "侧院起居屋" },
            { kind: "courtLoft", x: 20.4, z: -22.4, use: "后院楼" },
            { kind: "lowHouse", x: 26, z: -29.1, width: 5.6, depth: 3.45, turn: Math.PI, use: "后院库屋" },
        ],
        open: [
            { kind: "narrowGallery", x: -27.6, z: -0.2, turn: cross, width: 12, use: "西绕廊" },
            { kind: "narrowGallery", x: 5.6, z: -0.2, turn: cross, width: 12, use: "东绕廊" },
            { kind: "wideGallery", x: 18.4, z: 18, turn: cross, width: 7, use: "家务院棚廊" },
        ],
        partitions: [
            { x1: 8.6, x2: 8.6, z1: -5.8, z2: 23.1 },
        ],
        gates: [
            { kind: "passage", x: -11, z: 33.5, clearWidth: 3.6 },
            { kind: "roofed", x: -11, z: 23.1, clearWidth: 3.1 },
            { kind: "frame", x: 12.4, z: 23.1, clearWidth: 2.15 },
            { kind: "canopy", x: rearEntry[0], z: -9.7, clearWidth: 2.45 },
            { kind: "frame", x: 12.4, z: -9.7, clearWidth: 2.1 },
        ],
        routes: [
            [[-11, 33.5], [-11, 9]],
            [[-11, 15.1], [-20.2, 15.1]],
            [[-11, 15.1], [-1.8, 15.1]],
            [[-11, 26], [12.4, 26], [12.4, -16.6], [20.4, -16.6]],
            [[12.4, 6.5], [21, 6.5]],
            [[-11, 9], [-3, 9], [-3, 7.7], [2.3, 7.7], [2.3, -8.3], [rearEntry[0], -8.3], rearEntry],
            [[-11, 9], [-19, 9], [-19, 7.7], [-24.3, 7.7], [-24.3, -8.7]],
            [[2.3, -8.3], [12.4, -8.3]],
        ],
        garden: rearGarden,
        plants: [
            plant("cypress", -17.6, 19.1, 3.4), plant("cypress", -4.4, 19.1, 3.4),
            plant("apricot", 16.4, 10.1, 2.7), plant("rounded", 17.7, 8.9, 0.66),
            { ...plant("willow", 12, -23, 3.5), width: 3.4 }, plant("spreading", 11.7, -26.1, 0.68),
        ],
    },
    doubleCourt: {
        label: "前后双主院宅第", width: 82, depth: 105, wallHeight: 2.3, pathWidth: 2.1,
        residences: [
            { kind: "nobleHouse", x: -8, z: 5, width: 19, depth: 9, use: "前院接待正堂" },
            { kind: "dwelling", x: -24, z: 24, width: 12, depth: 5.5, turn: cross, use: "接待西厢" },
            { kind: "dwelling", x: 8, z: 24, width: 12, depth: 5.5, turn: -cross, use: "接待东厢" },
            { kind: "lowHouse", x: -20, z: 45, width: 8, turn: Math.PI, use: "西门房" },
            { kind: "lowHouse", x: 4, z: 45, width: 8, turn: Math.PI, use: "东门房" },
            { kind: "officialHouse", x: -8, z: -33, width: 16, depth: 8.8, use: "后院起居正屋" },
            { kind: "mainHouse", x: -23, z: -21.5, width: 11, depth: 5, turn: cross, use: "起居西厢" },
            { kind: "mainHouse", x: 7, z: -21.5, width: 11, depth: 5, turn: -cross, use: "起居东厢" },
            { kind: "lowHouse", x: 31, z: 33, width: 10, depth: 5, use: "家务前房" },
            { kind: "lowHouse", x: 35, z: 19, width: 10, depth: 4.3, turn: -cross, use: "备膳厢" },
            { kind: "lowHouse", x: 34, z: -21.5, width: 9, depth: 4.1, turn: -cross, use: "后区库屋" },
            { kind: "lowHouse", x: -35, z: 13, width: 11, depth: 4, turn: cross, use: "接待西侧备房" },
            { kind: "lowHouse", x: -35, z: -3.5, width: 10, depth: 4, turn: cross, use: "接待西侧储藏屋" },
            { kind: "lowHouse", x: -34, z: -43.5, width: 10, depth: 4.5, turn: cross, use: "内院西后房" },
            { kind: "dwelling", x: 33, z: -45, width: 9, depth: 5, use: "家务后院正屋" },
            { kind: "lowHouse", x: -32, z: 44, width: 8, depth: 4, turn: Math.PI, use: "外院候客房" },
        ],
        open: [
            { kind: "narrowGallery", x: -26, z: -5.4, width: 10, turn: cross, use: "西过院廊" },
            { kind: "narrowGallery", x: 12, z: -4.8, width: 11, turn: cross, use: "东过院廊" },
            { kind: "wideGallery", x: 32, z: 2, width: 10, use: "家务棚廊" },
            { kind: "narrowGallery", x: -35, z: -23, width: 12, turn: cross, use: "内院西侧廊" },
            { kind: "squarePavilion", x: 34, z: -32, use: "侧院歇亭" },
        ],
        gates: [
            { kind: "estate", x: -8, z: 52.5, clearWidth: 4.2 },
            { kind: "roofed", x: -8, z: 37, clearWidth: 3.7 },
            { kind: "frame", x: 24, z: 37, clearWidth: 2.7 },
            { kind: "roofed", x: -8, z: -11, clearWidth: 3.2 },
            { kind: "frame", x: -31.6, z: -11, clearWidth: 2.3 },
            { kind: "canopy", x: 24, z: -11, clearWidth: 2.7 },
            { kind: "canopy", x: 24, z: -17.6, clearWidth: 2.7, run: [17, 41] },
        ],
        partitions: [
            { x1: 17, x2: 17, z1: -10.8, z2: 37 },
            { x1: 17, x2: 17, z1: -52.5, z2: -30.5 },
            { x1: 17, x2: 17, z1: -27.5, z2: -17.6 },
            { x1: -30.5, x2: -30.5, z1: -11, z2: 16.5 },
        ],
        routes: [
            [[-8, 52.5], [-8, 16]], [[-19.4, 24], [-8, 24], [3.4, 24]],
            [[-8, 42], [24, 42], [24, -29]],
            [[24, 26], [31, 26]], [[24, 19], [30.5, 19]],
            [[24, -14.4], [-8, -14.4], [-8, -11]],
            [[-8, -14.4], [-8, -25.7]], [[-18.7, -21.5], [-8, -21.5], [2.7, -21.5]],
            [[-8, 34], [-31.6, 34], [-31.6, -14.4], [-8, -14.4]],
            [[-31.6, -14.4], [-30.1, -14.4], [-30.1, -43.5]],
            [[24, -29], [24, -37.5], [33, -37.5], [33, -40]],
            [[24, -32], [29.8, -32]],
            [[24, -29], [11, -29], [11, -39.2], [doubleEntry[0], -39.2], doubleEntry],
        ],
        garden: doubleGarden,
        plants: [
            plant("cypress", -14.5, 31.5, 3.8), plant("cypress", -1.5, 31.5, 3.8),
            plant("cypress", -14, -18.1, 3.1), plant("cypress", -2, -18.1, 3.1),
            plant("cypress", 38.1, -38, 3.1), plant("rounded", 38.7, -34.9, 0.9),
            plant("pine", -25.5, -44, 3.6), plant("osmanthus", 13, -44.5, 2.45),
            plant("apricot", -14.3, 21.6, 2.4), plant("apricot", -1.7, 21.6, 2.4),
            plant("plum", 31, 11, 3.1), plant("spreading", 33, 9.5, 0.7),
        ],
    },
    multiRouteEstate: {
        label: "三路大宅园", width: 118, depth: 136, wallHeight: 2.55, pathWidth: 2.35,
        residences: [
            { kind: "lowHouse", x: -14, z: 60, width: 10, depth: 4.8, turn: Math.PI, use: "西门房" },
            { kind: "lowHouse", x: 14, z: 60, width: 10, depth: 4.8, turn: Math.PI, use: "东门房" },
            { kind: "nobleHouse", x: 0, z: 15, width: 22, depth: 9.5, use: "中路会客正堂" },
            { kind: "dwelling", x: -17, z: 39, width: 13, depth: 5.8, turn: cross, use: "会客西厢" },
            { kind: "dwelling", x: 17, z: 39, width: 13, depth: 5.8, turn: -cross, use: "会客东厢" },
            { kind: "officialHouse", x: 0, z: -27, width: 17, depth: 8, use: "中路后堂" },
            { kind: "mainHouse", x: -16.5, z: -13, width: 11, depth: 5.1, turn: cross, use: "后堂西厢" },
            { kind: "mainHouse", x: 16.5, z: -13, width: 11, depth: 5.1, turn: -cross, use: "后堂东厢" },
            { kind: "courtLoft", x: 0, z: -54, width: 12, depth: 7, use: "后庭院楼" },
            { kind: "mainHouse", x: -39, z: 21, width: 15, depth: 7, use: "西路起居正屋" },
            { kind: "dwelling", x: -51, z: 37, width: 10, depth: 5, turn: cross, use: "起居西厢" },
            { kind: "dwelling", x: -27, z: 37, width: 10, depth: 4.4, turn: -cross, use: "起居东厢" },
            { kind: "mainHouse", x: -39, z: -9, width: 14, depth: 6.2, use: "西路内院正屋" },
            { kind: "lowHouse", x: -51, z: 2.5, width: 9, depth: 4.8, turn: cross, use: "内院西厢" },
            { kind: "lowHouse", x: -27, z: 2.5, width: 9, depth: 4.8, turn: -cross, use: "内院东厢" },
            { kind: "lowHouse", x: -48, z: -38, width: 11, depth: 5, use: "西路备膳屋" },
            { kind: "lowHouse", x: -32, z: -38, width: 11, depth: 5, use: "西路家务储藏屋" },
            { kind: "lowHouse", x: -40, z: -57, width: 12, depth: 5.2, use: "西路后库" },
            { kind: "mainHouse", x: 47, z: 54, width: 12, depth: 6.2, turn: Math.PI, use: "东路园务屋" },
            { kind: "dwelling", x: 51, z: 41, width: 9, depth: 5, turn: -cross, use: "园前茶憩屋" },
            { kind: "lowHouse", x: -27.8, z: -56, width: 10, depth: 4.2, turn: -cross, use: "家务后院侧屋" },
        ],
        open: [
            { kind: "narrowGallery", x: -18, z: 12, width: 18, turn: cross, use: "中路西侧廊" },
            { kind: "narrowGallery", x: 18, z: 12, width: 18, turn: cross, use: "中路东侧廊" },
            { kind: "narrowGallery", x: -52, z: 20, width: 12, turn: cross, use: "西路过院廊" },
            { kind: "wideGallery", x: -51.5, z: -50, width: 8, turn: cross, use: "家务棚廊" },
            { kind: "longPavilion", x: 37, z: 34, width: 14, use: "入园前敞厅" },
            { kind: "narrowGallery", x: 52, z: 20, width: 22, turn: cross, use: "园前东廊" },
            { kind: "narrowGallery", x: 25.5, z: 16, width: 13, turn: cross, use: "园前西廊" },
            { kind: "squarePavilion", x: 12.5, z: -55, use: "中路后庭小亭" },
            { kind: "narrowGallery", x: -13.5, z: -62, width: 11, use: "后庭赏花廊" },
        ],
        gates: [
            { kind: "estate", x: 0, z: 68, clearWidth: 5.4, clearHeight: 4.15, depth: 7.6, sideBay: 3.15 },
            { kind: "canopy", x: -39, z: 68, clearWidth: 2.8 },
            { kind: "canopy", x: 37, z: 68, clearWidth: 3.1 },
            { kind: "wutou", x: 0, z: 49, clearWidth: 4.1, clearHeight: 3.25 },
            { kind: "canopy", x: -39, z: 49, clearWidth: 3.1 },
            { kind: "roofed", x: 37, z: 49, clearWidth: 3.4 },
            { kind: "roofed", x: 0, z: -1, clearWidth: 3.6, run: [-23, 21.5] },
            { kind: "frame", x: -39, z: 12, clearWidth: 2.8, run: [-59, -23] },
            { kind: "canopy", x: -39, z: -21, clearWidth: 2.8, run: [-59, -23] },
            { kind: "roofed", x: 40, z: 1, clearWidth: 3.5, run: [21.5, 59] },
        ],
        partitions: [
            { x1: -23, x2: -23, z1: -68, z2: -48.6 },
            { x1: -23, x2: -23, z1: -43.4, z2: 26.3 },
            { x1: -23, x2: -23, z1: 31.7, z2: 68 },
            { x1: 21.5, x2: 21.5, z1: -68, z2: 24 },
            { x1: 21.5, x2: 21.5, z1: 28, z2: 68 },
            { x1: -23, x2: -15.3, z1: -42, z2: -42 },
            { x1: -10.7, x2: 21.5, z1: -42, z2: -42 },
        ],
        routes: [
            [[0, 68], [0, 30]], [[-12.2, 39], [0, 39], [12.2, 39]],
            [[0, 30], [14.9, 30], [14.9, 3], [0, 3], [0, -18]],
            [[-12.1, -13], [0, -13], [12.1, -13]],
            [[0, -5], [-13, -5], [-13, -45], [0, -45], [0, -48.5]],
            [[-39, 68], [-39, 29]], [[-46, 37], [-39, 37], [-31.5, 37]],
            [[-39, 29], [-48.2, 29], [-48.2, 15], [-39, 15], [-39, -2.5]],
            [[-46.6, 2.5], [-39, 2.5], [-31.4, 2.5]],
            [[-39, -2.5], [-48, -2.5], [-48, -17], [-39, -17], [-39, -47], [-40, -47], [-40, -51.5]],
            [[37, 68], [37, 41], [28.5, 41], [28.5, 26], [40, 26], [40, 1], estateEntry],
            [[-39, 29], [0, 29]],
            [[14.9, 26], [28.5, 26]],
            [[-39, -46], [-13, -46], [-13, -45]],
            [[37, 41], [45.8, 41]],
            [[0, -45], [12.5, -45], [12.5, -50.7]],
            [[-17.8, -46], [-17.8, -58.8]],
        ],
        garden: estateGarden,
        plants: [
            plant("cypress", -7.5, 42, 3.4), plant("cypress", 7.5, 42, 3.4),
            plant("osmanthus", -6.6, -10, 3.1), plant("osmanthus", 6.6, -10, 3.1),
            plant("pine", -14, -54, 4.7), plant("plum", 5, -62, 3.3),
            plant("apricot", -45, 54, 3.7), plant("elm", -31, 55, 4.25),
            plant("apricot", -44, -27, 3.25), plant("rounded", -46, -29, 0.9),
            plant("willow", 45.7, 6.5, 3.6), plant("pine", 32, 5.4, 3.6),
            plant("rounded", 47.8, 5.3, 0.9), plant("flowering", 45, 4.4, 0.85),
            plant("apricot", 34, 15.8, 3.0), plant("plum", 43.9, 15, 2.9),
            plant("rounded", 34.6, 13.6, 0.7), plant("flowering", 45.4, 12.7, 0.78),
            plant("osmanthus", -34.8, -48.3, 3.1), plant("rounded", -30.5, -47.2, 0.7),
        ],
    },
} as const satisfies Record<string, CourtSpec>;

export type ResidentialCourtKind = keyof typeof RESIDENTIAL_COURTS;
export type ResidentialCourtDimensions = { width?: number; depth?: number };
const wallThickness = 0.38;

function nominalPlan(kind: ResidentialCourtKind) {
    const spec: CourtSpec = RESIDENTIAL_COURTS[kind];
    const { width, depth, gates } = spec;
    const walls: WallRun[] = [
        { x1: -width / 2, x2: -width / 2, z1: -depth / 2, z2: depth / 2 },
        { x1: width / 2, x2: width / 2, z1: -depth / 2, z2: depth / 2 },
        { x1: -width / 2, x2: width / 2, z1: -depth / 2, z2: -depth / 2 },
    ];
    const gateRows = new Map<number, Divider[]>();
    for (const gate of gates) {
        const row = gateRows.get(gate.z) ?? [];
        row.push(gate);
        gateRows.set(gate.z, row);
    }
    for (const [z, row] of gateRows) {
        const [start, end] = row[0].run ?? [-width / 2, width / 2];
        let left = start;
        for (const gate of row.sort((a, b) => a.x - b.x)) {
            const { joins } = gate.kind === "estate" ? planEstateGatehouse(gate)
                : gate.kind === "wutou" ? planWutouGate(gate) : planCourtyardGate(gate.kind, gate);
            walls.push({ x1: left, x2: gate.x + joins.left, z1: z, z2: z });
            left = gate.x + joins.right;
        }
        walls.push({ x1: left, x2: end, z1: z, z2: z });
    }
    return { ...spec, walls: walls.concat(spec.partitions ?? []), entries: gates.length };
}

function courtScale(kind: ResidentialCourtKind, { width, depth }: ResidentialCourtDimensions) {
    const preset = RESIDENTIAL_COURTS[kind];
    const sx = (width ?? preset.width) / preset.width;
    const sz = (depth ?? preset.depth) / preset.depth;
    if (!Number.isFinite(sx) || !Number.isFinite(sz) || sx <= 0 || sz <= 0) {
        throw new RangeError("Court width and depth must be finite and positive");
    }
    return { sx, sz };
}

export function planResidentialCourt(kind: ResidentialCourtKind, dimensions: ResidentialCourtDimensions = {}) {
    const plan = nominalPlan(kind);
    const { sx, sz } = courtScale(kind, dimensions);
    const position = <T extends { x: number; z: number }>(entry: T): T => ({ ...entry, x: entry.x * sx, z: entry.z * sz });
    return {
        label: plan.label, width: dimensions.width ?? plan.width, depth: dimensions.depth ?? plan.depth,
        wallHeight: plan.wallHeight, entries: plan.entries,
        gates: plan.gates.map(({ run: _run, ...gate }) => ({ ...position(gate), clearWidth: gate.clearWidth * sx })),
        walls: plan.walls.map(({ x1, x2, z1, z2 }) => ({ x1: x1 * sx, x2: x2 * sx, z1: z1 * sz, z2: z2 * sz })),
        routes: plan.routes.map((route) => route.map(([x, z]): RoadPoint => [x * sx, z * sz])),
        residences: plan.residences.map((entry) => ({
            ...position(entry), width: entry.width === undefined ? undefined : entry.width * (Math.abs(Math.sin(entry.turn ?? 0)) > 0.5 ? sz : sx),
            depth: entry.depth === undefined ? undefined : entry.depth * (Math.abs(Math.sin(entry.turn ?? 0)) > 0.5 ? sx : sz),
        })),
        open: plan.open.map((entry) => ({
            ...position(entry), width: entry.width === undefined ? undefined : entry.width * (entry.turn ? sz : sx),
        })),
        garden: plan.garden && { ...position(plan.garden), width: plan.garden.width * sx, depth: plan.garden.depth * sz },
        plants: (plan.plants ?? []).map(position),
    };
}

const finish = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.96 });
const earth = finish("#ad9779"), soil = finish("#c3b192"), path = finish("#ae9877");

export function buildResidentialCourt(kind: ResidentialCourtKind, tileMaterial?: THREE.MeshStandardMaterial, dimensions: ResidentialCourtDimensions = {}) {
    const { sx, sz } = courtScale(kind, dimensions);
    const plan = nominalPlan(kind);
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
    const halfWidth = plan.width / 2, halfDepth = plan.depth / 2;
    const { garden } = plan;
    if (garden) {
        const left = garden.x - garden.width / 2, right = garden.x + garden.width / 2;
        const back = garden.z - garden.depth / 2, front = garden.z + garden.depth / 2;
        ground("court-earth", left + halfWidth, plan.depth, (left - halfWidth) / 2, 0, 0, soil);
        ground("court-earth", halfWidth - right, plan.depth, (right + halfWidth) / 2, 0, 0, soil);
        ground("court-earth", garden.width, back + halfDepth, garden.x, 0, (back - halfDepth) / 2, soil);
        ground("court-earth", garden.width, halfDepth - front, garden.x, 0, (front + halfDepth) / 2, soil);
        const layout = GARDENS[garden.kind];
        const { group: model } = buildGarden({ kind: garden.kind, groundMaterial: soil, pathMaterial: path });
        model.scale.set(garden.width / layout.width, 1, garden.depth / layout.depth);
        model.position.set(garden.x, 0, garden.z);
        group.add(model);
    } else {
        ground("court-earth", plan.width, plan.depth, 0, 0, 0, soil);
    }
    for (const [index, points] of plan.routes.entries()) {
        const { surface } = buildRoadParts({ points, width: plan.pathWidth ?? 1.34, heightAt: () => 0.019 + index * 0.001 });
        const mesh = new THREE.Mesh(surface, path);
        mesh.name = "packed-earth-path";
        mesh.receiveShadow = true;
        group.add(mesh);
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
        const model = gate.kind === "estate" ? buildEstateGatehouse(gate, tileMaterial)
            : gate.kind === "wutou" ? buildWutouGate(gate) : buildCourtyardGate(gate.kind, gate, tileMaterial);
        model.name = "courtyard-gate";
        model.position.set(gate.x, 0, gate.z);
        group.add(model);
    }
    for (const building of plan.residences) {
        const { width, depth } = building;
        const dimensions = { ...(width === undefined ? {} : { width }), ...(depth === undefined ? {} : { depth }) };
        const model = buildBuilding(building.kind, dimensions, tileMaterial, `${kind}:${building.x}:${building.z}`);
        if (building.use) model.name = building.use;
        model.position.set(building.x, 0, building.z);
        model.rotation.y = building.turn ?? 0;
        group.add(model);
    }
    for (const structure of plan.open) {
        const model = buildOpenBuilding(structure.kind, structure.width === undefined ? {} : { width: structure.width }, tileMaterial);
        if (structure.use) model.name = structure.use;
        model.position.set(structure.x, 0, structure.z);
        model.rotation.y = structure.turn ?? 0;
        group.add(model);
    }
    if (plan.plants) {
        const plants = buildPlantBatch(plan.plants);
        plants.name = "courtyard-plants";
        group.add(plants);
    }
    group.scale.set(sx, 1, sz);
    return group;
}
