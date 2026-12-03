import * as THREE from "three";
import { buildPlantBatch, type PlantKind, type PlantPlacement } from "../../../world/vegetation/plant-factory.ts";

// Two irregular tree masses with a loose shrub edge, separated by a curved path.
const rows: ReadonlyArray<readonly [PlantKind, number, number, number]> = [
    ["elm", -10, -5, 1], ["ginkgo", -4, -9, 0.78], ["pine", -11, 2, 0.9],
    ["pine", 9, -9, 0.88], ["cypress", 3.8, -9, 0.87], ["poplar", 7, -10, 0.72],
    ["cypress", 11.1, -5, 0.97], ["willow", 9.3, 2.6, 1.08],
    ["willow", 12, 7.3, 0.76], ["apricot", -6.5, 4.2, 1.16],
    ["plum", -9.4, 7, 0.85], ["crabapple", 5.7, 7.7, 0.91],
    ["rounded", -13.7, -4, 0.9], ["spreading", -11.7, -2, 0.85],
    ["osmanthus", -8, -3, 0.84], ["flowering", -6, -4.1, 0.74],
    ["spreading", -5.2, -5.1, 0.88], ["rounded", -14.3, 3, 0.73],
    ["spreading", -12.9, 4.5, 1], ["purpleShrub", -8.1, 4.7, 0.77],
    ["rounded", -7.1, 6.7, 0.86], ["flowering", -6, 8, 0.74],
    ["spreading", -6.9, 9.2, 0.8], ["rounded", 6.9, -6.8, 0.89],
    ["hedge", 9, -6.1, 0.95], ["rounded", 12.1, -2.7, 0.91],
    ["flowering", 6.6, -0.7, 0.85], ["spreading", 7.6, 1, 0.87],
    ["rounded", 10.9, 0.7, 0.96], ["spreading", 11.9, 3.3, 1],
    ["flowering", 6, 5.9, 0.95], ["blossom", 7.4, 6.6, 0.76],
    ["flowering", 7.9, 8, 0.78], ["spreading", 9.1, 9.1, 0.96],
];

// One variant per form here to demonstrate reuse; the catalog exposes all three.
export const GROVE_PLACEMENTS: PlantPlacement[] = rows.map(([kind, x, z, scale], i) => ({
    kind, x, z, scale, variant: 0, rotation: i * 2.39996,
}));

export function buildGrove() {
    const grove = buildPlantBatch(GROVE_PLACEMENTS);
    const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.1, 0.01, 12),
        new THREE.Vector3(0.3, 0.01, 6),
        new THREE.Vector3(3.1, 0.01, 1),
        new THREE.Vector3(1.3, 0.01, -4),
        new THREE.Vector3(-1.4, 0.01, -12),
    ]);
    const points: number[] = [];
    const index: number[] = [];
    const segments = 40;
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const p = path.getPointAt(t);
        const tangent = path.getTangentAt(t);
        const width = 1.34 + 0.18 * Math.sin(t * 11);
        for (const side of [1, -1]) {
            points.push(p.x + tangent.z * width * side, p.y, p.z - tangent.x * width * side);
        }
        if (i > 0) {
            const j = 2 * i;
            index.push(j - 2, j, j - 1, j - 1, j, j + 1);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const lane = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: "#c9b189", roughness: 1, side: THREE.DoubleSide }));
    lane.receiveShadow = true;
    grove.add(lane);
    return grove;
}
