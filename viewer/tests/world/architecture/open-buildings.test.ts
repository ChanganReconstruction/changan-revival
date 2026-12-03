import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, InstancedMesh, Raycaster, Vector3 } from "three";
import { buildOpenBuilding, OPEN_BUILDING_PRESETS, type OpenBuildingKind, planOpenBuilding } from "../../../src/world/architecture/prototypes/open-buildings.ts";

test("five open buildings have grounded platforms, column grids and unobstructed bays", () => {
    const counts = [12, 10, 4, 6, 10];
    for (const [i, kind] of (Object.keys(OPEN_BUILDING_PRESETS) as OpenBuildingKind[]).entries()) {
        const plan = planOpenBuilding(kind);
        const building = buildOpenBuilding(kind);
        building.updateMatrixWorld(true);
        const bounds = new Box3().setFromObject(building);
        assert.ok(Math.abs(bounds.min.y) < 0.001);
        assert.ok(Math.abs(bounds.max.z - plan.bounds.front) < 0.001);
        const posts = building.getObjectByName("posts");
        assert.ok(posts instanceof InstancedMesh);
        assert.equal(posts.count, counts[i]);
        const [first, second] = [plan.posts[0], plan.posts[2]];
        const x = (first.x + second.x) / 2;
        const y = plan.platform.height + plan.clearHeight / 2;
        const through = new Raycaster(new Vector3(x, y, 30), new Vector3(0, 0, -1));
        assert.equal(through.intersectObject(building).length, 0, kind);
        const along = new Raycaster(new Vector3(30, y, first.z / 2), new Vector3(-1, 0, 0));
        assert.equal(along.intersectObject(building).length, 0, kind);
    }
});

test("changing open assembly dimensions preserves its roof type and column grid", () => {
    const base = planOpenBuilding("longPavilion");
    const wider = planOpenBuilding("longPavilion", { width: 14.8 });
    assert.equal(wider.roof.type, base.roof.type);
    assert.equal(wider.roof.width, base.roof.width * 2);
    assert.equal(wider.eaveY, base.eaveY);
    assert.deepEqual(wider.posts, base.posts.map(({ x, z }) => ({ x: 2 * x, z })));
    assert.throws(() => planOpenBuilding("narrowGallery", { width: 0 }), RangeError);
});
