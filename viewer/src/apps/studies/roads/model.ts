import * as THREE from "three";
import { makeRoadSurfaceMaterial, type RoadFinish } from "../../../render/road-finishes.ts";
import {
    buildRoadParts,
    ROAD_PRESETS,
    type RoadKind,
    type RoadPartName,
    type RoadSpec,
    roadExtents,
} from "../../../world/factories/road-factory.ts";

const axisEdge = { shoulder: 2.5, ditch: { width: 3.8, depth: 1.15 } };
const wardEdge = { shoulder: 0.6, ditch: { width: 1.1, depth: 0.48 } };
const marketEdge = { shoulder: 1, ditch: { width: 1.5, depth: 0.66 } };
// Keep the two excavated soil families readable at overview scale. These are
// display colors, not a match to excavated samples.
const westMarketEarth = { kind: "earth", color: "#ba9555" } as const;
const eastMarketEarth = { kind: "earth", color: "#74756e" } as const;

function straight(halfLength: number) {
    return [[0, -halfLength], [0, halfLength]] as const;
}

type Sample = {
    id: string;
    kind: RoadKind;
    length: number;
    margin: number;
    spec: RoadSpec;
    finish?: RoadFinish;
    continuousGround?: boolean;
};

export const ROAD_STUDY_ROWS: ReadonlyArray<{ scale: number; z: number; samples: readonly Sample[] }> = [
    {
        scale: 0.34,
        z: -13.5,
        samples: [
            { id: "zhuque", kind: "axis", length: 56, margin: 4, spec: { ...ROAD_PRESETS.axis, points: straight(28), left: axisEdge, right: axisEdge } },
            { id: "inter-ward", kind: "interWard", length: 56, margin: 5, spec: { ...ROAD_PRESETS.interWard, points: straight(28) } },
        ],
    },
    {
        scale: 0.73,
        z: 11.5,
        samples: [
            { id: "ward-main", kind: "wardMain", length: 26, margin: 3, spec: { ...ROAD_PRESETS.wardMain, points: straight(13), left: wardEdge } },
            { id: "lane", kind: "lane", length: 26, margin: 5, spec: { ...ROAD_PRESETS.lane, points: [[-1.4, -13], [-1.4, -4], [1.4, 1], [1.4, 13]] } },
            { id: "west-market", kind: "market", length: 26, margin: 4, finish: westMarketEarth, spec: { ...ROAD_PRESETS.market, points: straight(13), left: marketEdge, right: marketEdge } },
            { id: "east-market", kind: "market", length: 26, margin: 4, finish: eastMarketEarth, spec: { ...ROAD_PRESETS.market, width: 29.5, points: straight(13), left: marketEdge, right: marketEdge } },
            { id: "courtyard", kind: "courtyard", length: 26, margin: 6.6, continuousGround: true, spec: { ...ROAD_PRESETS.courtyard, points: [[0, 13], [0, 2], [2.6, 2], [2.6, -8]] } },
            { id: "west-court-brick-walk", kind: "courtyard", length: 26, margin: 3.1, continuousGround: true, finish: { kind: "grayBrick" }, spec: { width: 1.1, points: straight(11), heightAt: () => 0.008 } },
        ],
    },
];

export function buildRoadStudy() {
    const matte = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
    const earth = matte("#b9a582"), foundation = matte("#a48d6d"), wall = matte("#a38b69");
    const step = matte("#8c8170"), ditch = matte("#78654d"), shoulder = matte("#ae9775");
    const road = makeRoadSurfaceMaterial(), shop = matte("#9c896e");
    const edgesMaterials: Record<Exclude<RoadPartName, "surface">, THREE.Material> = {
        leftShoulder: shoulder, rightShoulder: shoulder, leftDitch: ditch, rightDitch: ditch,
    };
    const unit = new THREE.BoxGeometry();
    const group = new THREE.Group();
    function box(parent: THREE.Group, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
        const mesh = new THREE.Mesh(unit, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(w, h, d);
        mesh.castShadow = y > 0;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
    function buildTile(sample: Sample, edges: ReturnType<typeof roadExtents>) {
        const { id, kind, length, margin, spec, continuousGround, finish } = sample;
        const tile = new THREE.Group();
        tile.name = id;
        const floor = -Math.max(0.03, (spec.left?.ditch?.depth ?? 0) + 0.03, (spec.right?.ditch?.depth ?? 0) + 0.03);
        const width = edges.left + edges.right + 2 * margin;
        const midX = (edges.left - edges.right) / 2;
        box(tile, foundation, midX, floor - 0.3, 0, width, 0.6, length);
        if (continuousGround) {
            box(tile, earth, midX, floor / 2, 0, width, -floor, length).name = "ground";
        } else if (kind === "lane") {
            box(tile, earth, 0, floor - 0.01, 0, width, 0.02, length);
        } else {
            // Leave the ditch troughs clear of the surrounding terrain.
            box(tile, earth, edges.left + margin / 2, floor / 2 - 0.005, 0, margin, -floor - 0.01, length);
            box(tile, earth, -edges.right - margin / 2, floor / 2 - 0.005, 0, margin, -floor - 0.01, length);
        }
        if (!continuousGround || finish) {
            const surface = finish ? makeRoadSurfaceMaterial(finish) : road;
            for (const [name, geometry] of Object.entries(buildRoadParts(spec))) {
                const mesh = new THREE.Mesh(geometry, name === "surface" ? surface : edgesMaterials[name as keyof typeof edgesMaterials]);
                mesh.name = name;
                mesh.receiveShadow = true;
                tile.add(mesh);
            }
        }
        if (kind === "interWard" || kind === "wardMain") {
            for (const x of [edges.left + margin * 0.7, -edges.right - margin * 0.7]) {
                box(tile, wall, x, 0.95, kind === "wardMain" ? -5.9 : 0, 0.65, 1.9, kind === "wardMain" ? 14 : length - 5);
                if (kind === "wardMain") box(tile, wall, x, 0.95, 9.2, 0.65, 1.9, 7.4);
            }
        }
        if (kind === "market") {
            for (const x of [edges.left + margin * 0.55, -edges.right - margin * 0.55]) {
                for (const z of [-8.4, -2.8, 2.8, 8.4]) box(tile, shop, x, 1.15, z, 3.1, 2.3, 4.7);
            }
        }
        if (kind === "lane") {
            for (const x of [-5.4, 5.4]) {
                for (const z of [-8.85, 0, 8.85]) box(tile, wall, x, 0.8, z, 0.48, 1.6, 6);
            }
        }
        if (id === "courtyard") {
            for (const x of [-6.5, 6.5]) box(tile, wall, x, 0.65, 0, 0.42, 1.3, length - 0.25);
            for (const x of [-3.95, 3.95]) box(tile, wall, x, 0.65, 12.55, 5.1, 1.3, 0.42);
            box(tile, step, 2.6, 0.08, -8.55, 2.5, 0.16, 1.1);
            box(tile, step, 1.05, 0.22, -10.5, 9.4, 0.44, 3.4);
        }
        return tile;
    }
    for (const [i, { scale, z, samples }] of ROAD_STUDY_ROWS.entries()) {
        const row = new THREE.Group();
        row.name = i === 0 ? "city-streets" : "ward-market-courtyard";
        row.position.z = z;
        group.add(row);
        const gap = 2.1;
        const footprints = samples.map((sample) => {
            const edges = roadExtents(sample.spec);
            return { sample, edges, width: (edges.left + edges.right + 2 * sample.margin) * scale };
        });
        let cursor = -(footprints.reduce((total, item) => total + item.width, 0) + gap * (samples.length - 1)) / 2;
        for (const { sample, edges, width } of footprints) {
            const tile = buildTile(sample, edges);
            tile.scale.setScalar(scale);
            tile.position.set(cursor + width / 2 - (edges.left - edges.right) * scale / 2, 0, 0);
            cursor += width + gap;
            row.add(tile);
        }
    }
    return group;
}
