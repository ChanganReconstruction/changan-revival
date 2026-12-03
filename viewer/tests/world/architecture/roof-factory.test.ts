import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import {
    getRoofAssembly,
    getRoofParts,
    planRoof,
    type RoofSpec,
    type RoofType,
} from "../../../src/world/architecture/components/roof-factory.ts";

const types: RoofType[] = ["gable", "shed", "hipgable", "hip", "pyramid"];
const dimensions = { width: 9.38, depth: 6.86, rise: 1.79 };
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} ≠ ${expected}`);

function heightsAt(geometry: THREE.BufferGeometry, x: number, z: number) {
    return new THREE.Raycaster(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0))
        .intersectObject(new THREE.Mesh(geometry)).map(({ point }) => point.y);
}

test("shared light roof parts have outward faces, tile UVs and the planned bounds", () => {
    for (const type of types) {
        const spec = { type, ...dimensions } as RoofSpec;
        const parts = getRoofParts(spec);
        assert.equal(getRoofParts({ ...spec }), parts);
        assert.notEqual(getRoofParts({ ...spec, rise: 2.3 }), parts);
        const roof = new THREE.Box3();
        let triangles = 0;
        for (const geometry of Object.values(parts)) {
            if (!geometry) continue;
            triangles += geometry.getAttribute("position").count / 3;
            geometry.computeBoundingBox();
            assert.ok(geometry.boundingBox);
            roof.union(geometry.boundingBox);
            const normals = geometry.getAttribute("normal");
            for (let i = 0; i < normals.count; i++) {
                const normal = new THREE.Vector3().fromBufferAttribute(normals, i);
                near(normal.length(), 1);
                if (geometry === parts.surface) assert.ok(normal.y > 0);
                if (geometry === parts.underside) assert.ok(normal.y < 0);
            }
        }
        assert.ok(triangles <= 84, `${type} exceeds the light roof budget`);
        const uv = parts.surface.getAttribute("uv");
        assert.equal(uv.count, parts.surface.getAttribute("position").count);
        assert.ok(Array.from(uv.array).every(Number.isFinite));
        const { footprint } = planRoof(spec);
        near(roof.max.x - roof.min.x, footprint.width);
        near(roof.max.z - roof.min.z, footprint.depth);
    }
});

test("eave count is an assembly specification, independent of roof form and mesh detail", () => {
    const single = { type: "hip", eaves: "single", ...dimensions } as const;
    const double = {
        ...single, eaves: "double", rise: 1,
        opening: { width: 5, depth: 3 },
        upper: { width: 7, depth: 5, rise: 1.5, eaveOffset: 2 },
    } as const;
    assert.deepEqual(getRoofAssembly(single).map(({ eaveOffset }) => eaveOffset), [0]);
    const [lower, upper] = getRoofAssembly(double);
    assert.equal(lower.eaveOffset, 0);
    assert.equal(upper.eaveOffset, 2);
    assert.deepEqual(heightsAt(lower.parts.surface, 0, 0), []);
    near(heightsAt(upper.parts.surface, 0, 0)[0], double.upper.rise);
    assert.equal(upper.parts, getRoofParts({ type: "hip", ...double.upper }));
    assert.throws(() => getRoofAssembly({ ...double, upper: { ...double.upper, eaveOffset: 0.8 } }), RangeError);
    assert.throws(() => getRoofAssembly({ ...double, upper: { ...double.upper, width: 4 } }), RangeError);
});

test("gable keeps the 84-triangle house roof; shape types differ without extra decorative parts", () => {
    const parts = getRoofParts({ type: "gable", ...dimensions });
    assert.equal(Object.values(parts).reduce((n, part) => n + (part?.getAttribute("position").count ?? 0) / 3, 0), 84);
    const roof = (type: RoofType) => getRoofParts({ type, ...dimensions }).surface;
    const x = dimensions.width * 0.43;
    near(heightsAt(roof("gable"), x, 0)[0], dimensions.rise);
    const hip = heightsAt(roof("hip"), x, 0)[0];
    const hipgable = heightsAt(roof("hipgable"), x, 0)[0];
    assert.ok(hip > 0 && hipgable > hip && hipgable < dimensions.rise);
    near(heightsAt(roof("pyramid"), 0, 0)[0], dimensions.rise);
    assert.ok(heightsAt(roof("pyramid"), x, 0)[0] < hip);
    assert.ok(heightsAt(roof("shed"), 0, -2)[0] > heightsAt(roof("shed"), 0, 2)[0]);
});

test("plain gable can keep the ridge while omitting projecting eave bands", () => {
    const spec = { type: "gable", ...dimensions, eaveBands: false } as const;
    const bare = getRoofParts(spec);
    const trimmed = getRoofParts({ ...spec, eaveBands: true });
    assert.notEqual(bare, trimmed);
    assert.ok(bare.ridge);
    const count = (parts: ReturnType<typeof getRoofParts>) => parts.trim.getAttribute("position").count / 3;
    assert.equal(count(trimmed) - count(bare), 20);
    bare.trim.computeBoundingBox();
    assert.ok(bare.trim.boundingBox);
    near(bare.trim.boundingBox.max.z - bare.trim.boundingBox.min.z, dimensions.depth);
    near(planRoof(spec).footprint.depth, dimensions.depth);
});

test("closed roofs are wrapped by default except the single-slope roof", () => {
    for (const type of types.filter((type) => type !== "shed")) {
        const spec = { type, ...dimensions, eaveBands: false } as const;
        const { surface, trim, underside } = getRoofParts(spec);
        const { mountingY } = planRoof(spec);
        assert.equal(mountingY, -0.10);
        const edges = new Map<string, number>();
        for (const piece of [surface, trim, underside]) {
            const a = piece.getAttribute("position");
            const vertex = (i: number) => [a.getX(i), a.getY(i), a.getZ(i)].join(",");
            for (let i = 0; i < a.count; i += 3) {
                for (let j = 0; j < 3; j++) {
                    const u = vertex(i + j), v = vertex(i + (j + 1) % 3);
                    const key = [u, v].sort().join(":");
                    edges.set(key, (edges.get(key) ?? 0) + (u < v ? 1 : -1));
                }
            }
        }
        assert.ok([...edges.values()].every((balance) => balance === 0), `${type} has an unsealed edge`);
        const bottom = underside.getAttribute("position");
        for (let i = 0; i < bottom.count; i++) near(bottom.getY(i), mountingY);
    }
    assert.equal(planRoof({ type: "shed", ...dimensions }).mountingY, undefined);
});

test("a hipped lower eave leaves a real opening and joins the inner and outer rims", () => {
    const spec = { type: "hip", ...dimensions, opening: { width: 5, depth: 3 } } as const;
    const parts = getRoofParts(spec);
    assert.equal(planRoof(spec).mountingY, undefined);
    assert.equal(parts.ridge, undefined);
    assert.notEqual(parts, getRoofParts({ ...spec, opening: { ...spec.opening, depth: 4 } }));
    for (const [x, z] of [[0, 0], [2.49, 1.49]]) {
        assert.deepEqual(heightsAt(parts.surface, x, z), []);
    }
    for (const [x, z] of [[0, 1.51], [0, -1.51], [2.51, 0], [-2.51, 0]]) {
        assert.ok(heightsAt(parts.surface, x, z)[0] > dimensions.rise * 0.95);
    }
    assert.throws(() => planRoof({ ...spec, opening: { width: dimensions.width, depth: 3 } }), RangeError);
    assert.throws(() => planRoof({ ...spec, rise: Infinity }), RangeError);
});
