import * as THREE from "three";
import { getPlinthGeometry, planPlinth, PLINTH_COLOR, type PlinthSpec } from "../components/plinth-factory.ts";
import { getRoofParts, planRoof, type RoofSpec } from "../components/roof-factory.ts";

// Display sizes in metres, not surveyed Tang buildings. Width and depth are post centre spans.
export const OPEN_BUILDING_PRESETS = {
    narrowGallery: { label: "窄直廊", width: 13.5, depth: 2.6, clearHeight: 2.45, rise: 0.86, lengthBays: 5, endBays: 1, roof: "gable", base: "walk" },
    wideGallery: { label: "宽直廊", width: 16, depth: 4.6, clearHeight: 3.2, rise: 1.33, lengthBays: 4, endBays: 1, roof: "gable", base: "walk" },
    squarePavilion: { label: "四柱方亭", width: 4.3, depth: 4.3, clearHeight: 2.8, rise: 2.05, lengthBays: 1, endBays: 1, roof: "pyramid", base: "low" },
    longPavilion: { label: "六柱长亭", width: 7.4, depth: 4.8, clearHeight: 3.15, rise: 2.15, lengthBays: 2, endBays: 1, roof: "hipgable", base: "faced" },
    openHall: { label: "三开间敞厅", width: 13, depth: 8, clearHeight: 4.3, rise: 3.1, lengthBays: 3, endBays: 2, roof: "hip", base: "terrace" },
} as const;

export type OpenBuildingKind = keyof typeof OPEN_BUILDING_PRESETS;
type Dimensions = { width: number; depth: number; clearHeight: number; rise: number };

export function planOpenBuilding(kind: OpenBuildingKind, dimensions: Partial<Dimensions> = {}) {
    const preset = OPEN_BUILDING_PRESETS[kind];
    const { width, depth, clearHeight, rise } = { ...preset, ...dimensions };
    if (![width, depth, clearHeight, rise].every((size) => Number.isFinite(size) && size > 0)) {
        throw new RangeError("Open building dimensions must be positive finite metres");
    }
    const postSize = Math.min(width / preset.lengthBays, depth / preset.endBays, clearHeight) * 0.092;
    const gallery = preset.base === "walk";
    const roof: RoofSpec = {
        type: preset.roof, width: width * (gallery ? 1.06 : 1.24), depth: depth * (gallery ? 1.40 : 1.24), rise,
    };
    const roofPlan = planRoof(roof);
    const platform = { width: width * (gallery ? 1.04 : 1.23), depth: depth * 1.24, height: gallery ? 0.12 : preset.base === "low" ? 0.36 : preset.base === "faced" ? 0.66 : 0.9 };
    const plinth: PlinthSpec | undefined = preset.base === "walk" ? undefined : { ...platform, type: preset.base };
    const front = platform.depth / 2 + (plinth ? planPlinth(plinth).projection : 0);
    const posts: { x: number; z: number }[] = [];
    for (let i = 0; i <= preset.lengthBays; i++) {
        const x = width * (i / preset.lengthBays - 0.5);
        for (const z of [-depth / 2, depth / 2]) posts.push({ x, z });
    }
    // Include only the interior stations of the end rows, never duplicate the corners.
    for (let i = 1; i < preset.endBays; i++) {
        const z = depth * (i / preset.endBays - 0.5);
        for (const x of [-width / 2, width / 2]) posts.push({ x, z });
    }
    return {
        roof, platform, plinth, posts, postSize, clearHeight,
        eaveY: platform.height + clearHeight - (roofPlan.mountingY ?? 0),
        bounds: { width: Math.max(platform.width, roofPlan.footprint.width), front: Math.max(front, roofPlan.footprint.depth / 2) },
    };
}

const finish = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.91 });
const finishes = { floor: finish(PLINTH_COLOR), timber: finish("#74513b"), tile: finish("#626563"), soffit: finish("#51473b") };
const cube = new THREE.BoxGeometry();

export function buildOpenBuilding(kind: OpenBuildingKind, dimensions: Partial<Dimensions> = {}, tileMaterial = finishes.tile) {
    const { roof, platform, plinth, posts, postSize, clearHeight, eaveY } = planOpenBuilding(kind, dimensions);
    const building = new THREE.Group();
    building.name = OPEN_BUILDING_PRESETS[kind].label;
    function part<T extends THREE.Mesh>(mesh: T, name: string): T {
        mesh.name = name;
        mesh.castShadow = mesh.receiveShadow = true;
        building.add(mesh);
        return mesh;
    }
    const floor = part(new THREE.Mesh(plinth ? getPlinthGeometry(plinth) : cube, finishes.floor), "platform");
    if (!plinth) {
        floor.scale.set(platform.width, platform.height, platform.depth);
        floor.position.y = platform.height / 2;
    }
    const columns = part(new THREE.InstancedMesh(cube, finishes.timber, posts.length), "posts");
    const matrix = new THREE.Matrix4().makeScale(postSize, clearHeight + 0.008, postSize);
    for (const [i, { x, z }] of posts.entries()) {
        matrix.setPosition(x, platform.height + clearHeight / 2, z);
        columns.setMatrixAt(i, matrix);
    }
    columns.instanceMatrix.needsUpdate = true;
    const { surface, underside, trim, ridge } = getRoofParts(roof);
    for (const [name, geometry, material] of [
        ["roof-surface", surface, tileMaterial], ["roof-soffit", underside, finishes.soffit],
        ["roof-edge", trim, finishes.tile], ["roof-ridge", ridge, finishes.tile],
    ] as const) {
        if (geometry) part(new THREE.Mesh(geometry, material), name).position.y = eaveY;
    }
    return building;
}
