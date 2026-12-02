import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Raycaster, Vector3 } from "three";
import { buildResidentialCourt, planResidentialCourt, RESIDENTIAL_COURTS, type ResidentialCourtKind } from "../src/world/architecture/prototypes/residential-courts.ts";

const kinds = Object.keys(RESIDENTIAL_COURTS) as ResidentialCourtKind[];

test("one-, two- and three-entry residential layouts have real openings connected by usable routes", () => {
    for (const [i, kind] of kinds.entries()) {
        const plan = planResidentialCourt(kind);
        const court = buildResidentialCourt(kind);
        court.updateMatrixWorld(true);
        assert.equal(plan.entries, i + 1);
        for (const { x, z, clearWidth } of plan.gates) {
            for (const offset of [-0.4, 0, 0.4]) {
                const ray = new Raycaster(new Vector3(x + offset * clearWidth, 1.15, z + 0.8), new Vector3(0, 0, -1), 0, 1.6);
                assert.equal(ray.intersectObject(court).length, 0, `${kind}: gate at ${x}, ${z}`);
            }
        }
        for (const route of plan.routes) {
            for (let j = 1; j < route.length; j++) {
                const [x, z] = route[j - 1];
                const [nextX, nextZ] = route[j];
                const direction = new Vector3(nextX - x, 0, nextZ - z);
                const length = direction.length();
                direction.normalize();
                for (const offset of [-0.55, 0, 0.55]) {
                    const ray = new Raycaster(new Vector3(x - offset * direction.z, 1.15, z + offset * direction.x), direction, 0, length);
                    const [hit] = ray.intersectObject(court);
                    assert.ok(!hit, `${kind}: route ${x},${z} to ${nextX},${nextZ} hits ${hit?.object.name}`);
                }
            }
        }
    }
});

test("yard buildings stay within their lots; only the noble estate adds a gallery, pavilion and rear loft", () => {
    for (const kind of kinds) {
        const plan = planResidentialCourt(kind);
        const court = buildResidentialCourt(kind);
        const occupied: Box3[] = [];
        for (const model of court.children.filter(({ type, name }) => type === "Group" && name !== "courtyard-gate")) {
            const bounds = new Box3().setFromObject(model);
            assert.ok(bounds.min.x > -plan.width / 2 && bounds.max.x < plan.width / 2, model.name);
            assert.ok(bounds.min.z > -plan.depth / 2 && bounds.max.z < plan.depth / 2, model.name);
            assert.ok(occupied.every((other) => !bounds.intersectsBox(other)), `${kind}: ${model.name} overlaps another structure`);
            occupied.push(bounds);
        }
        assert.equal(plan.open.length, kind === "noble" ? 2 : 0);
        assert.equal(plan.residences.some(({ kind }) => kind === "courtLoft"), kind === "noble");
    }
});
