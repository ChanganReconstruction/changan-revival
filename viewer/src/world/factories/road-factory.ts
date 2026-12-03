import * as THREE from "three";

export type RoadPoint = readonly [x: number, z: number];
export type RoadKind = "axis" | "interWard" | "wardMain" | "lane" | "market" | "courtyard";
export type RoadDitch = Readonly<{ width: number; depth: number }>;
export type RoadEdge = Readonly<{ shoulder?: number; ditch?: RoadDitch }>;
export type RoadSection = Readonly<{
    /** Traffic surface only; shoulders and ditches are measured separately. */
    width: number;
    left?: RoadEdge;
    right?: RoadEdge;
}>;
export type RoadSpec = RoadSection & {
    points: readonly RoadPoint[];
    heightAt?: (x: number, z: number) => number;
    /** Skip a segment at a bridge or other opening; include its endpoints in points. */
    cut?: (from: RoadPoint, to: RoadPoint) => boolean;
};

// Display defaults, not standard dimensions. Drainage is always placed by the
// caller; a documented ditch on one street does not imply a city-wide network.
export const ROAD_PRESETS = {
    axis: { width: 127 },
    interWard: { width: 32, left: { shoulder: 1.5 }, right: { shoulder: 1.5 } },
    wardMain: { width: 11, left: { shoulder: 0.6 }, right: { shoulder: 0.6 } },
    lane: { width: 3.4 },
    market: { width: 16, left: { shoulder: 1 }, right: { shoulder: 1 } },
    courtyard: { width: 2 },
} as const satisfies Record<RoadKind, RoadSection>;

export type RoadPartName = "surface" | "leftShoulder" | "rightShoulder" | "leftDitch" | "rightDitch";
export type RoadParts = Partial<Record<RoadPartName, THREE.BufferGeometry>> & { surface: THREE.BufferGeometry };
type Offset = readonly [distance: number, height: number];
type Strip = readonly [Offset, Offset];
type Frame = { normal: RoadPoint; distance: number };

/** World metres per UV unit on a straight, level road. */
export const ROAD_UV_METRES = 16;

export function roadExtents({ width, left, right }: RoadSection) {
    const edge = (side?: RoadEdge) => width / 2 + (side?.shoulder ?? 0) + (side?.ditch?.width ?? 0);
    return { left: edge(left), right: edge(right) };
}

function profile({ width, left, right }: RoadSection): Map<RoadPartName, Strip[]> {
    if (!Number.isFinite(width) || width <= 0) throw new RangeError("Road width must be positive and finite");
    const sections = new Map<RoadPartName, Strip[]>([["surface", [[[-width / 2, 0], [width / 2, 0]]]]]);
    for (const [edge, sign, shoulderKey, ditchKey] of [
        [left, 1, "leftShoulder", "leftDitch"],
        [right, -1, "rightShoulder", "rightDitch"],
    ] as const) {
        const start = width / 2;
        const shoulder = edge?.shoulder ?? 0;
        if (!Number.isFinite(shoulder) || shoulder < 0) throw new RangeError("Invalid road shoulder");
        const point = (distance: number, height = 0): Offset => [sign * distance, height];
        const strip = (a: Offset, b: Offset): Strip => (sign === 1 ? [a, b] : [b, a]);
        if (shoulder > 0) sections.set(shoulderKey, [strip(point(start), point(start + shoulder))]);
        if (edge?.ditch) {
            const { width, depth } = edge.ditch;
            if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 0 || depth <= 0) {
                throw new RangeError("Ditch width and depth must be positive and finite");
            }
            const lip = start + shoulder;
            const points = [point(lip), point(lip + width * 0.3, -depth), point(lip + width * 0.7, -depth), point(lip + width)];
            sections.set(ditchKey, points.slice(1).map((p, i) => strip(points[i], p)));
        }
    }
    return sections;
}

/**
 * Returns ground surfaces, not solids. Cut terrain at the ditch banks.
 * Left/right follow the direction of points; keep bends sufficiently spaced for the section width.
 */
export function buildRoadParts(spec: RoadSpec): RoadParts {
    const sections = profile(spec);
    const points: RoadPoint[] = [];
    for (const point of spec.points) {
        const [x, z] = point;
        if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError("Road points must be finite");
        const last = points.at(-1);
        if (!last || last[0] !== x || last[1] !== z) points.push(point);
    }
    if (points.length < 2) throw new RangeError("A road needs two distinct points");

    let distance = 0;
    const distances = [distance];
    const normals = points.slice(1).map(([bx, bz], i): RoadPoint => {
        const [ax, az] = points[i];
        const dx = bx - ax, dz = bz - az;
        const length = Math.hypot(dx, dz);
        distance += length;
        distances.push(distance);
        return [dz / length, -dx / length];
    });
    const frames = points.map((_, i): Frame => {
        const prev = normals[i - 1], next = normals[i];
        if (!prev || !next) return { normal: prev ?? next, distance: distances[i] };
        const scale = 1 + prev[0] * next[0] + prev[1] * next[1];
        // Reject turns sharper than 120 degrees rather than generating long
        // spikes; tighter corners/road junctions need a separate transition.
        if (scale < 0.5 - 1e-9) throw new RangeError("Road turn is too sharp for a continuous strip");
        return { normal: [(prev[0] + next[0]) / scale, (prev[1] + next[1]) / scale], distance: distances[i] };
    });
    const cuts = points.slice(1).map((point, i) => spec.cut?.(points[i], point) ?? false);
    const parts = {} as RoadParts;
    for (const [name, strips] of sections) {
        const position: number[] = [], uv: number[] = [], index: number[] = [];
        for (const strip of strips) {
            const starts: number[] = [];
            for (const [i, [x, z]] of points.entries()) {
                if (cuts[i - 1] !== false && cuts[i] !== false) continue;
                starts[i] = position.length / 3;
                const { normal, distance } = frames[i];
                for (const [offset, height] of strip) {
                    const px = x + offset * normal[0], pz = z + offset * normal[1];
                    const y = spec.heightAt?.(px, pz) ?? 0;
                    if (!Number.isFinite(y)) throw new RangeError("Road terrain height must be finite");
                    position.push(px, y + height, pz);
                    uv.push(offset / ROAD_UV_METRES, distance / ROAD_UV_METRES);
                }
            }
            for (const [i, cut] of cuts.entries()) {
                if (cut) continue;
                const a = starts[i], b = starts[i + 1];
                index.push(a, b, a + 1, a + 1, b, b + 1);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        geometry.setIndex(index);
        geometry.computeVertexNormals();
        parts[name] = geometry;
    }
    return parts;
}
