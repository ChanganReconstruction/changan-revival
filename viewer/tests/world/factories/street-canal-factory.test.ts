import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { buildStreetCanal, planStreetCanal, STREET_CANAL_KINDS } from "../../../src/world/factories/street-canal-factory.ts";

type Plan = ReturnType<typeof planStreetCanal>;
function surfacesAt(group: THREE.Group, plan: Plan, s: number, offset: number) {
    const [x, z] = plan.point(s, offset);
    return new THREE.Raycaster(new THREE.Vector3(x, 6, z), new THREE.Vector3(0, -1, 0))
        .intersectObject(group, true);
}
const almost = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ≈ ${b}`);

test("all five street canals are lightweight complete street sections with open ends", () => {
    assert.equal(STREET_CANAL_KINDS.length, 5);
    for (const kind of STREET_CANAL_KINDS) {
        const { group, plan } = buildStreetCanal({ kind, plantDensity: 0 });
        let triangles = 0;
        group.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                const vertices = ["position", "color", "normal"].map((attribute) => object.geometry.getAttribute(attribute));
                assert.ok(vertices.every((attribute) => Array.from(attribute.array).every(Number.isFinite)), kind);
                assert.equal(object.castShadow, false);
                triangles += object.geometry.index!.count / 3;
            }
        });
        assert.ok(triangles < 1700, kind);
        assert.ok(group.getObjectByName("crossing"), kind);
        const s = plan.length * 0.06;
        const roadHit = surfacesAt(group, plan, s, 0)[0];
        almost(roadHit.point.y, 0);
        const channelHit = surfacesAt(group, plan, s, (plan.near + plan.far) / 2)[0];
        assert.equal(channelHit.object.name, "continuous-water", kind);
        almost(channelHit.point.y, plan.waterY);
        assert.ok(plan.footprint.length >= 4);
    }
});

test("cover has a flush transverse road, an underside and open water on both sides", () => {
    const { group, plan } = buildStreetCanal({ kind: "coveredCanal", plantDensity: 0 });
    const [a, b] = plan.crossingRange;
    const x = (plan.near + plan.far) / 2;
    const points = surfacesAt(group, plan, (a + b) / 2, x);
    assert.equal(points[0].object.name, "crossing");
    almost(points[0].point.y, 0);
    assert.ok(points.some(({ object, point }) => object.name === "crossing" && Math.abs(point.y + 0.23) < 1e-5));
    const underneath = points.find(({ object }) => object.name === "continuous-water")!;
    almost(underneath.point.y, plan.waterY);
    for (const s of [a - 0.3, b + 0.3]) assert.equal(surfacesAt(group, plan, s, x)[0].object.name, "continuous-water");
});

test("stone bridge rises above grade and the separate stair reaches just above the water", () => {
    const { group, plan } = buildStreetCanal({ kind: "stoneCanal", plantDensity: 0, crossing: 0.75 });
    const [a, b] = plan.crossingRange, [s0, s1] = plan.stairs!;
    assert.ok(s1 < a);
    const bridge = surfacesAt(group, plan, (a + b) / 2, (plan.near + plan.far) / 2)[0];
    assert.equal(bridge.object.name, "crossing");
    assert.ok(bridge.point.y > 0.55);
    const elevations = Array.from({ length: 5 }, (_, i) => {
        const x = THREE.MathUtils.lerp(plan.near - 1.35, plan.near + plan.bankAtWater + 0.04, (i + 0.5) / 5);
        return surfacesAt(group, plan, (s0 + s1) / 2, x)[0].point.y;
    });
    assert.ok(elevations.every((y, i) => i === 0 || y < elevations[i - 1]));
    almost(elevations[4], plan.waterY + 0.08);
});

test("corner connects perpendicular arms and moves a requested crossing to the matching arm", () => {
    const { group, plan } = buildStreetCanal({ kind: "cornerCanal", length: 40, roadWidth: 6, crossing: 0.8 });
    const [x0, z0] = plan.point(0), [x1, z1] = plan.point(1);
    const [xe, ze] = plan.point(plan.length), [xb, zb] = plan.point(plan.length - 1);
    almost(x0, x1);
    almost(z1 - z0, 1);
    almost(xb - xe, 1);
    almost(ze, zb);
    assert.ok(plan.crossingRange[0] > plan.length * 0.65);
    const center = (plan.near + plan.far) / 2;
    const waterHit = surfacesAt(group, plan, plan.length / 2, center)[0];
    assert.equal(waterHit.object.name, "continuous-water");
    almost(waterHit.point.y, plan.waterY);
    assert.throws(() => planStreetCanal({ kind: "cornerCanal", length: 10, roadWidth: 24 }), /longer straight arms/);
});

test("straight lengths and road widths are independent; planting can be omitted or repeated deterministically", () => {
    const spec = { kind: "earthCanal", length: 47, roadWidth: 7, crossing: 0.3 } as const;
    const first = buildStreetCanal(spec), second = buildStreetCanal(spec), bare = buildStreetCanal({ ...spec, plantDensity: 0 });
    almost(first.plan.depth, 47);
    almost(first.plan.roadWidth, 7);
    almost(first.plan.canalWidth, 3.5);
    almost((first.plan.crossingRange[0] + first.plan.crossingRange[1]) / 2, 47 * 0.3);
    assert.equal(bare.group.getObjectByName("verge-planting"), undefined);
    const instances = (group: THREE.Group) => group.getObjectByName("verge-planting")!.children
        .map((object) => Array.from((object as THREE.InstancedMesh).instanceMatrix.array));
    const planted = instances(first.group);
    assert.ok(planted.length > 0 && planted.every((values) => values.every(Number.isFinite)));
    assert.deepEqual(planted, instances(second.group));
    assert.throws(() => planStreetCanal({ ...spec, crossing: Number.NaN }), RangeError);
});
