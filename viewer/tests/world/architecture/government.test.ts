import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Mesh, Raycaster, Vector3 } from "three";
import { buildGovernment, GOVERNMENT_PRESETS, type GovernmentKind } from "../../../src/world/architecture/prototypes/government.ts";

function near(actual: number, expected: number) {
    assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} differs from ${expected}`);
}

function firstHit(kind: GovernmentKind, origin: [number, number, number], direction: [number, number, number]) {
    const { group } = buildGovernment({ kind });
    group.updateMatrixWorld(true);
    const hit = new Raycaster(new Vector3(...origin), new Vector3(...direction)).intersectObject(group)[0];
    assert.ok(hit);
    return hit.point;
}

test("official compounds stay inside their lot and reuse a single draw mesh per compound", () => {
    for (const kind of Object.keys(GOVERNMENT_PRESETS) as GovernmentKind[]) {
        const model = buildGovernment({ kind });
        const scaled = buildGovernment({ kind, width: model.width * 1.23, depth: model.depth * 0.8, height: model.height * 0.9 });
        assert.equal(model.group.children.length, 1);
        assert.equal(scaled.group.children.length, 1);
        const [mesh] = model.group.children, [scaledMesh] = scaled.group.children;
        assert.ok(mesh instanceof Mesh && scaledMesh instanceof Mesh);
        assert.equal(mesh.geometry, scaledMesh.geometry);
        assert.equal(mesh.material, scaledMesh.material);
        assert.ok(mesh.geometry.getAttribute("position").count / 3 < 2500, kind);
        for (const { group, width, depth, height } of [model, scaled]) {
            const { min, max } = new Box3().setFromObject(group);
            near(min.y, 0);
            near(max.y, height);
            near(min.x, -width / 2);
            near(max.x, width / 2);
            near(min.z, -depth / 2);
            near(max.z, depth / 2);
        }
    }
    for (const spec of [{ width: 0 }, { depth: Infinity }, { height: -2 }]) {
        assert.throws(() => buildGovernment({ kind: "county", ...spec }), RangeError);
    }
});

test("county gate frames the hall with a narrow, genuinely open doorway", () => {
    assert.ok(firstHit("county", [0, 1.45, 20], [0, 0, -1]).z < 0);
    assert.ok(firstHit("county", [0.7, 1.45, 20], [0, 0, -1]).z < 0);
    assert.ok(firstHit("county", [0.96, 1.45, 20], [0, 0, -1]).z > 10);
});

test("county entrance stands above the street wall and leads to a wider paved approach", () => {
    assert.ok(firstHit("county", [0, 3.1, 20], [0, 0, -1]).z > 10);
    assert.ok(firstHit("county", [3.5, 3.1, 20], [0, 0, -1]).z < 0);
    const pavement = (x: number, z: number) => firstHit("county", [x, 10, z], [0, -1, 0]).y;
    near(pavement(1.65, 5), 0.057);
    near(pavement(2.55, 5), 0.04);
});

test("prefecture has two working frontage openings with a wall between them", () => {
    for (const x of [-6.4, 12.9]) assert.ok(firstHit("prefecture", [x, 1.45, 25], [0, 0, -1]).z < 0);
    assert.ok(firstHit("prefecture", [3, 1.45, 25], [0, 0, -1]).z > 16);
    assert.ok(firstHit("prefecture", [5, 1.45, 4.6], [1, 0, 0]).x > 14);
    near(firstHit("prefecture", [5, 1.45, 8], [1, 0, 0]).x, 6.4 - 0.31 / 2);
});

test("central compound has repeated bureau roofs on both wings and an open forecourt", () => {
    for (const x of [-16.9, 16.9]) {
        near(firstHit("central", [x, 20, 3.6], [0, -1, 0]).y, firstHit("central", [x, 20, -13.9], [0, -1, 0]).y);
        assert.ok(firstHit("central", [x, 20, 3.6], [0, -1, 0]).y > 3);
    }
    assert.ok(firstHit("central", [0, 20, 11], [0, -1, 0]).y < 0.10);
});
