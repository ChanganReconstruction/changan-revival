import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type RoofType = "gable" | "shed" | "hipgable" | "hip" | "pyramid";
type RoofDimensions = { width: number; depth: number; rise: number; eaveBands?: boolean };
export type RoofSpec = RoofDimensions & (
    | { type: Exclude<RoofType, "hip">; opening?: never }
    | { type: "hip"; opening?: { width: number; depth: number } }
);
export type RoofAssemblySpec =
    | (RoofDimensions & { type: RoofType; eaves: "single" })
    | (RoofDimensions & {
        type: "hip";
        eaves: "double";
        opening: { width: number; depth: number };
        upper: RoofDimensions & { eaveOffset: number };
    });
type Point = readonly [x: number, y: number, z: number];
type ProfilePoint = readonly [distance: number, height: number];

const thickness = 0.10;
const eaveBand = { extension: 0.025, depth: 0.125, height: 0.116, centerY: -0.046 };
const ridgeBand = { depth: 0.18, height: 0.13, lift: 0.04 };
const foldedPitch = [[0.96 / 3.43, 1.20 / 1.79], [2.16 / 3.43, 0.51 / 1.79]] as const;
const prototypes = new Map<string, ReturnType<typeof buildRoofParts>>();

// Metres; the low eave is at y=0, the ridge runs along X, and the front is +Z.
export function planRoof(spec: RoofSpec) {
    const { type, width, depth, rise, opening } = spec;
    if (![width, depth, rise].every((value) => Number.isFinite(value) && value > 0)) {
        throw new RangeError("Roof dimensions must be positive finite metres");
    }
    if (opening && !(
        type === "hip" && opening.width > 0 && opening.width < width && opening.depth > 0 && opening.depth < depth
    )) {
        throw new RangeError("A hipped lower roof needs an opening strictly inside its outer eaves");
    }
    // Single-slope covers retain the thin sloping edge. A lower ring must
    // stay open so the upper building can pass through it.
    const wrapped = type !== "shed" && !opening;
    const half = depth / 2;
    // Offset is measured along Z from the high edge/ridge toward the low eave.
    const run = type === "shed" ? depth : half - (opening?.depth ?? 0) / 2;
    const profile: readonly ProfilePoint[] = [
        [0, rise],
        ...foldedPitch.map(([distance, height]) => [distance * run, height * rise] as const),
        [run, 0],
    ];
    const ridgeHalf = type === "hip" ? width * 0.275 : type === "hipgable" ? width * 0.34 : width / 2;
    const hasEaveBands = type === "gable" && spec.eaveBands !== false;
    return {
        profile,
        thickness,
        mountingY: wrapped ? -thickness : undefined,
        hasEaveBands,
        ridgeHalf: opening || type === "shed" || type === "pyramid" ? 0 : ridgeHalf,
        footprint: type === "gable"
            ? { width: width + 2 * eaveBand.extension, depth: Math.max(depth + (hasEaveBands ? eaveBand.depth : 0), ridgeBand.depth) }
            : { width, depth },
    };
}

function buildRoofParts(spec: RoofSpec, plan: ReturnType<typeof planRoof>) {
    const { type, width, depth, opening } = spec;
    const w = width / 2, d = depth / 2;
    const surface: number[] = [], uv: number[] = [], underside: number[] = [], edge: number[] = [];
    const perimeter = new Map<string, readonly [Point, Point]>();
    const below = ([x, y, z]: Point): Point => [x, plan.mountingY ?? y - thickness, z];
    const vertexKey = (point: Point) => point.join(",");
    function trace(a: Point, b: Point, c: Point) {
        for (const [from, to] of [[a, b], [b, c], [c, a]] as const) {
            if (!perimeter.delete(`${vertexKey(to)}:${vertexKey(from)}`)) {
                perimeter.set(`${vertexKey(from)}:${vertexKey(to)}`, [from, to]);
            }
        }
    }
    function triangle(a: Point, b: Point, c: Point, end: boolean) {
        const normalY = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
        if (!normalY) return;
        if (normalY < 0) [b, c] = [c, b];
        trace(a, b, c);
        for (const p of [a, b, c]) {
            surface.push(...p);
            uv.push(
                (end ? p[2] + d : p[0] + w) * (35 / 9.38),
                end ? Math.abs(p[0]) / w : type === "shed" ? (p[2] + d) / depth : Math.abs(p[2]) / d,
            );
        }
        if (type === "gable" || plan.mountingY === undefined) underside.push(...below(a), ...below(c), ...below(b));
    }
    function quad(a: Point, b: Point, c: Point, d: Point, end = false) {
        triangle(a, b, c, end);
        triangle(a, c, d, end);
    }
    if (type === "gable" || type === "shed") {
        for (const side of type === "gable" ? [-1, 1] : [1]) {
            const rows = plan.profile.map(([run, y]) => {
                const z = type === "shed" ? run - d : side * run;
                return [[-w, y, z], [w, y, z]] as const;
            });
            for (let i = 1; i < rows.length; i++) {
                const [a, b] = rows[i - 1], [c, e] = rows[i];
                quad(a, b, e, c);
            }
        }
    } else {
        // From ridge (or open inner rim) to eave. The hip-gable's vertical
        // upper end is filled separately; only its lower end is a slope.
        const rings = plan.profile.map(([run, y], i) => {
            const t = run / plan.profile[plan.profile.length - 1][0];
            const x = opening ? THREE.MathUtils.lerp(opening.width / 2, w, t)
                : type === "hipgable" && i < 2 ? plan.ridgeHalf
                : THREE.MathUtils.lerp(plan.ridgeHalf, w, t);
            const z = opening ? opening.depth / 2 + run : run;
            return [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]] as const;
        });
        for (let i = 1; i < rings.length; i++) {
            for (let side = 0; side < 4; side++) {
                const next = (side + 1) % 4;
                quad(rings[i - 1][side], rings[i - 1][next], rings[i][next], rings[i][side], side % 2 === 1);
            }
        }
        if (type === "hipgable" && plan.mountingY !== undefined) {
            // The two vertical ends don't project to the bottom. Close each
            // window with a triangle before extruding the remaining outer rim.
            for (const side of [1, 3]) {
                const [a, b, c] = [rings[0][side], rings[1][side], rings[1][(side + 1) % 4]];
                trace(a, c, b);
                edge.push(...a, ...c, ...b);
            }
        }
    }
    for (const [a, b] of perimeter.values()) {
        // The existing house uses a slim box along each straight eave.
        if (plan.hasEaveBands && a[1] === 0 && b[1] === 0) continue;
        edge.push(...b, ...a, ...below(a), ...b, ...below(a), ...below(b));
        if (type !== "gable" && plan.mountingY !== undefined) underside.push(...below(b), ...below(a), 0, plan.mountingY, 0);
    }
    function geometry(positions: number[], uvs?: number[]) {
        const result = new THREE.BufferGeometry();
        result.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        if (uvs) result.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        result.computeVertexNormals();
        return result;
    }
    function band(w: number, h: number, d: number, y: number, z: number) {
        const box = new THREE.BoxGeometry(w, h, d).translate(0, y, z);
        const result = box.toNonIndexed();
        result.deleteAttribute("uv");
        result.clearGroups();
        box.dispose();
        return result;
    }
    let trim = geometry(edge);
    const capWidth = width + 2 * eaveBand.extension;
    if (plan.hasEaveBands) {
        const parts = [trim, ...[-d, d].map((z) => band(capWidth, eaveBand.height, eaveBand.depth, eaveBand.centerY, z))];
        trim = mergeGeometries(parts);
        for (const part of parts) part.dispose();
    }
    // On the four-sided forms the ridge is already part of the roof silhouette.
    const ridge = type === "gable"
        ? band(capWidth, ridgeBand.height, ridgeBand.depth, spec.rise + ridgeBand.lift, 0)
        : undefined;
    return { surface: geometry(surface, uv), underside: geometry(underside), trim, ridge };
}

// Borrowed shared geometry. Clone before editing or disposing; material is caller-owned.
export function getRoofParts(spec: RoofSpec) {
    const { type, width, depth, rise, opening } = spec;
    const key = `${type}:${width}:${depth}:${rise}:${opening?.width}:${opening?.depth}:${type === "gable" && spec.eaveBands !== false}`;
    let parts = prototypes.get(key);
    if (!parts) {
        parts = buildRoofParts(spec, planRoof(spec));
        prototypes.set(key, parts);
    }
    return parts;
}

// Offsets are relative to the lower eave. Building walls and materials remain caller-owned.
export function getRoofAssembly(spec: RoofAssemblySpec) {
    if (spec.eaves === "single") {
        return [{ eaveOffset: 0, parts: getRoofParts(spec) }];
    }
    const { type, opening, upper } = spec;
    if (!(
        Number.isFinite(upper.eaveOffset) && upper.eaveOffset > spec.rise
        && opening.width < upper.width && upper.width < spec.width
        && opening.depth < upper.depth && upper.depth < spec.depth
    )) {
        throw new RangeError("The upper eave must be above the lower rim and cover it within the lower footprint");
    }
    return [
        { eaveOffset: 0, parts: getRoofParts(spec) },
        { eaveOffset: upper.eaveOffset, parts: getRoofParts({ ...upper, type }) },
    ];
}
