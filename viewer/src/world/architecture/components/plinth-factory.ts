import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type PlinthType = "low" | "faced" | "terrace" | "terrace-paired" | "terrace-triple";
export type PlinthSpec = {
    type: PlinthType;
    width: number;
    depth: number;
    height: number;
    detail?: "city" | "trimmed";
};

export const PLINTH_COLOR = "#9b968c";
const tones = [0.94, 0.97, 1, 1.03, 1.06] as const;
const prototypes = new Map<string, THREE.BufferGeometry>();
// Counts are the visible treads below the landing, not Tang building regulations.
const terrace = { steps: 5, treadDepth: 0.075, capHeight: 0.14, inset: 0.028, footHeight: 0.16 } as const;
const presets = {
    low: { steps: 1, flights: [[0, 1.91 / 8.94]], treadDepth: 0.41 / 5.96, capHeight: 0, inset: 0, footHeight: 0 },
    faced: { steps: 3, flights: [[0, 0.29]], treadDepth: 0.065, capHeight: 0.17, inset: 0.017, footHeight: 0 },
    terrace: { ...terrace, flights: [[0, 0.42]] },
    "terrace-paired": { ...terrace, flights: [[-0.24, 0.24], [0.24, 0.24]] },
    "terrace-triple": { ...terrace, flights: [[-0.30, 0.17], [0, 0.26], [0.30, 0.17]] },
} as const;

export function planPlinth({ type, width, depth, height }: PlinthSpec) {
    if (![width, depth, height].every((value) => Number.isFinite(value) && value > 0)) {
        throw new RangeError("Plinth dimensions must be positive finite metres");
    }
    const preset = presets[type];
    const treadDepth = depth * preset.treadDepth;
    const projection = preset.steps * treadDepth;
    return {
        steps: preset.steps,
        riserHeight: height / (preset.steps + 1),
        flights: preset.flights.map(([center, span]) => ({ x: width * center, width: width * span })),
        treadDepth,
        projection,
        footprint: { width, depth: depth + projection },
    };
}

// Metres, entrance +Z. The caller borrows the cached geometry; clone before editing or disposing.
export function getPlinthGeometry(spec: PlinthSpec) {
    const { type, width, depth, height, detail = "city" } = spec;
    const plan = planPlinth(spec);
    const key = `${type}:${width}:${depth}:${height}:${detail}`;
    const cached = prototypes.get(key);
    if (cached) return cached;

    const parts: THREE.BufferGeometry[] = [];
    function box(w: number, h: number, d: number, y: number, z: number, tread = false, covered = false, x = 0) {
        const part = new THREE.BoxGeometry(w, h, d);
        if (detail === "city" || tread) {
            const index = part.getIndex();
            if (!index) throw new Error("Expected indexed box geometry");
            const faces: number[] = [];
            for (const { start, count, materialIndex } of part.groups) {
                if (materialIndex === 3 || (tread && materialIndex === 5) || (covered && materialIndex === 2)) continue;
                for (let i = start; i < start + count; i++) faces.push(index.getX(i));
            }
            part.setIndex(faces);
        }
        part.clearGroups();
        part.deleteAttribute("uv");
        part.translate(x, y, z);
        const triangles = part.toNonIndexed();
        part.dispose();
        parts.push(triangles);
    }

    const preset = presets[type];
    if (preset.capHeight || detail === "trimmed") {
        const cap = height * (preset.capHeight || 0.14);
        const foot = height * preset.footHeight;
        const inset = Math.min(width, depth) * (preset.inset || 0.007);
        // Keep the front face flush with the stair landing, trim the sides and back.
        if (foot) box(width, foot, depth, foot / 2, 0);
        box(width - inset * 2, height - cap - foot, depth - inset, (height - cap + foot) / 2, inset / 2, false, true);
        box(width, cap, depth, height - cap / 2, 0);
        if (detail === "city") {
            function soffit(w: number, d: number, x: number, z: number) {
                const plane = new THREE.PlaneGeometry(w, d);
                plane.deleteAttribute("uv");
                plane.rotateX(Math.PI / 2).translate(x, height - cap, z);
                parts.push(plane.toNonIndexed());
                plane.dispose();
            }
            for (const side of [-1, 1]) soffit(inset, depth - inset, side * (width - inset) / 2, inset / 2);
            soffit(width, inset, 0, (inset - depth) / 2);
        }
    } else {
        box(width, height, depth, height / 2, 0);
    }
    for (const flight of plan.flights) {
        for (let i = 0; i < plan.steps; i++) {
            const h = plan.riserHeight * (plan.steps - i);
            box(flight.width, h, plan.treadDepth, h / 2, depth / 2 + (i + 0.5) * plan.treadDepth, true, false, flight.x);
        }
    }

    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    prototypes.set(key, geometry);
    return geometry;
}

// A small deterministic value shift in linear RGB, intended for InstancedMesh.setColorAt.
export function plinthTone(objectId: string) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < objectId.length; i++) hash = Math.imul(hash ^ objectId.charCodeAt(i), 0x01000193);
    return tones[(hash >>> 0) % tones.length];
}
