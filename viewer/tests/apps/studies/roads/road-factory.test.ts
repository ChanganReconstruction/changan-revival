import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { buildRoadStudy, ROAD_STUDY_ROWS } from "../../../../src/apps/studies/roads/model.ts";
import { buildRoadParts, ROAD_PRESETS, ROAD_UV_METRES, roadExtents } from "../../../../src/world/factories/road-factory.ts";

function bounds(geometry: THREE.BufferGeometry) {
    geometry.computeBoundingBox();
    return geometry.boundingBox!;
}

test("road width excludes asymmetric shoulders and independently placed recessed ditches", () => {
    const spec = {
        points: [[0, 0], [0, 10]] as const,
        width: 8,
        left: { shoulder: 1.5, ditch: { width: 2, depth: 0.75 } },
        right: { ditch: { width: 1, depth: 0.25 } },
    };
    const { surface, leftShoulder, leftDitch, rightDitch, rightShoulder } = buildRoadParts(spec);
    assert.ok(leftShoulder && leftDitch && rightDitch);
    assert.equal(rightShoulder, undefined);
    assert.deepEqual(roadExtents(spec), { left: 7.5, right: 5 });
    assert.equal(bounds(surface).max.x, 4);
    assert.equal(bounds(surface).min.x, -4);
    assert.equal(bounds(leftShoulder).min.x, 4);
    assert.equal(bounds(leftShoulder).max.x, 5.5);
    assert.equal(bounds(leftDitch).max.x, 7.5);
    assert.equal(bounds(leftDitch).min.y, -0.75);
    assert.equal(bounds(rightDitch).min.x, -5);
    assert.equal(bounds(rightDitch).min.y, -0.25);
    assert.equal(leftDitch.index!.count / 3, 6);
    for (const geometry of [surface, leftShoulder, leftDitch, rightDitch]) {
        const normals = geometry.getAttribute("normal");
        for (let i = 0; i < normals.count; i++) assert.ok(normals.getY(i) > 0);
    }
});

test("turns share mitered edges, follow terrain at each edge and skip repeated points", () => {
    const y = (x: number, z: number) => x / 4 + z / 8;
    const { surface } = buildRoadParts({
        width: 2,
        points: [[0, 0], [0, 8], [0, 8], [8, 8]],
        heightAt: y,
    });
    const p = surface.getAttribute("position");
    assert.equal(p.count, 6);
    assert.deepEqual(Array.from(surface.index!.array), [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
    assert.deepEqual([p.getX(2), p.getZ(2), p.getX(3), p.getZ(3)], [-1, 9, 1, 7]);
    for (let i = 0; i < p.count; i++) assert.equal(p.getY(i), y(p.getX(i), p.getZ(i)));
});

test("explicit cuts open both the surface and ditch without stretching adjacent segments", () => {
    const parts = buildRoadParts({
        width: 4,
        points: [[0, 0], [0, 5], [0, 7], [0, 10], [0, 15]],
        left: { ditch: { width: 1, depth: 0.5 } },
        cut: ([, from], [, to]) => from >= 5 && to <= 10,
    });
    assert.ok(parts.leftDitch);
    for (const geometry of [parts.surface, parts.leftDitch]) {
        const p = geometry.getAttribute("position"), index = geometry.index!;
        for (let i = 0; i < index.count; i += 3) {
            const zs = [0, 1, 2].map((j) => p.getZ(index.getX(i + j)));
            assert.ok(Math.max(...zs) <= 5 || Math.min(...zs) >= 10);
        }
    }
    assert.equal(parts.surface.getAttribute("position").count, 8);
});

test("rejects invalid sections and ambiguous reversals; presets do not assume drainage", () => {
    const points = [[0, 0], [0, 4]] as const;
    assert.throws(() => buildRoadParts({ points, width: 0 }), RangeError);
    assert.throws(() => buildRoadParts({ points, width: 2, right: { ditch: { width: 2, depth: 0 } } }), RangeError);
    assert.throws(() => buildRoadParts({ points: [[0, 0], [0, 0]], width: 2 }), RangeError);
    assert.throws(() => buildRoadParts({ points: [...points, [0, 0]], width: 2 }), RangeError);
    for (const section of Object.values(ROAD_PRESETS)) {
        const parts = buildRoadParts({ ...section, points });
        assert.equal(parts.leftDitch, undefined);
        assert.equal(parts.rightDitch, undefined);
    }
});

test("the grouped preview displays eight samples in six kinds, with paving independent of road kind", () => {
    const samples = ROAD_STUDY_ROWS.flatMap(({ samples }) => samples);
    assert.equal(samples.length, 8);
    assert.equal(new Set(samples.map(({ kind }) => kind)).size, 6);
    assert.deepEqual(samples.filter(({ kind }) => kind === "market").map(({ spec }) => spec.width), [16, 29.5]);
    const model = buildRoadStudy();
    assert.deepEqual(model.children.map(({ children }) => children.length), [2, 6]);
    const court = model.getObjectByName("courtyard");
    assert.ok(court);
    assert.ok(court.getObjectByName("ground"));
    assert.equal(court.getObjectByName("surface"), undefined);
    assert.equal(court.getObjectByName("leftDitch"), undefined);
    assert.ok(model.getObjectByName("zhuque")?.getObjectByName("leftDitch"));

    function surface(id: string) {
        const mesh = model.getObjectByName(id)?.getObjectByName("surface");
        assert.ok(mesh instanceof THREE.Mesh && mesh.material instanceof THREE.MeshStandardMaterial);
        return { geometry: mesh.geometry as THREE.BufferGeometry, material: mesh.material };
    }

    const west = surface("west-market").material, east = surface("east-market").material;
    const luminance = ({ r, g, b }: THREE.Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    assert.ok(luminance(west.color) - luminance(east.color) > 0.12);
    assert.ok(west.color.r - west.color.b > 0.3);
    assert.equal(west.map, null);
    assert.equal(east.map, null);
    const walk = surface("west-court-brick-walk");
    const width = bounds(walk.geometry).max.x - bounds(walk.geometry).min.x;
    assert.ok(Math.abs(width - 1.1) < 1e-6);
    assert.ok(walk.material.map instanceof THREE.DataTexture);
    assert.ok(Math.abs(width * walk.material.map.repeat.x / ROAD_UV_METRES - 4) < 1e-6);
});
