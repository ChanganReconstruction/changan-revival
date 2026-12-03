import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Raycaster, Vector3 } from "three";
import { buildCityGate, CITY_GATE_PRESETS, type CityGateKind, planCityGate } from "../../../src/world/architecture/prototypes/city-gate.ts";

const kinds = Object.keys(CITY_GATE_PRESETS) as CityGateKind[];

test("all four city gates leave their full-depth passages clear and provide solid wall joins", () => {
    for (const kind of kinds) {
        const plan = planCityGate(kind);
        const gate = buildCityGate(kind);
        gate.updateMatrixWorld(true);
        const base = gate.getObjectByName("门座")!;
        const bounds = new Box3().setFromObject(base);
        assert.equal(bounds.min.x, plan.joins.left);
        assert.equal(bounds.max.x, plan.joins.right);
        const through = (x: number, y: number, direction: number) =>
            new Raycaster(new Vector3(x, y, -direction * plan.depth), new Vector3(0, 0, direction)).intersectObject(base);
        for (const passage of plan.passages) {
            for (const part of [-0.48, 0, 0.48]) {
                const x = passage.x + passage.width * part;
                assert.equal(through(x, 1.65, 1).length, 0);
                assert.equal(through(x, plan.clearance - 0.02, -1).length, 0);
            }
            assert.equal(through(passage.x, plan.clearance + 0.02, -1)[0]?.object.name, "门道上横墙");
        }
        for (const pier of plan.piers) assert.ok(through(pier.x, 1.65, -1).length > 0);
    }
});

test("city gate grades change tower massing rather than locking the passage count", () => {
    const dimensions = { passageWidths: [3, 4], pierWidth: 2 };
    for (const kind of kinds) {
        const plan = planCityGate(kind, dimensions);
        assert.deepEqual(plan.passages.map((passage) => passage.width), [3, 4]);
        assert.equal(plan.passages[1].x - plan.passages[0].x, 5.5);
        const gate = buildCityGate(kind, dimensions);
        const tower = gate.getObjectByName("门楼")!;
        const central = tower.getObjectByName("主楼")!;
        assert.equal(tower.position.y, plan.deckY);
        assert.equal(Boolean(central.getObjectByName("上层楼身")), kind === "major" || kind === "axial");
        assert.equal(tower.children.length, kind === "axial" ? 3 : 1);
        assert.ok(gate.getObjectByName("门座")!.children.length >= 4);
    }
    const small = planCityGate("small");
    const ordinary = planCityGate("ordinary");
    const coverage = (kind: CityGateKind, width: number) => new Box3().setFromObject(buildCityGate(kind).getObjectByName("门楼")!).getSize(new Vector3()).x / width;
    assert.ok(coverage("ordinary", ordinary.width) > coverage("small", small.width));
    assert.throws(() => planCityGate("small", { passageWidths: [] }), RangeError);
    assert.throws(() => planCityGate("major", { passageWidths: [3, 0] }), RangeError);
});

test("the gate base batters back and the tower has a usable recess behind its front column line", () => {
    for (const kind of kinds) {
        const plan = planCityGate(kind);
        const gate = buildCityGate(kind);
        gate.updateMatrixWorld(true);
        const base = gate.getObjectByName("门座")!;
        const pier = plan.piers[0];
        const face = (y: number) => new Raycaster(new Vector3(pier.x, y, plan.depth), new Vector3(0, 0, -1)).intersectObject(base)[0].point.z;
        assert.ok(face(0.2) - face(plan.clearance - 0.2) > plan.depth * 0.04);
        const tower = gate.getObjectByName("主楼")!;
        const lower = new Box3().setFromObject(tower.getObjectByName("下层楼身")!);
        const front = new Box3().setFromObject(tower.getObjectByName("门楼柱")!);
        assert.ok(Math.abs(front.min.z) - Math.abs(lower.min.z) > 0.45);
        const roof = new Box3().setFromObject(tower.getObjectByName("瓦面")!);
        assert.ok(roof.max.z - Math.abs(front.min.z) > 0.45);
        const upper = tower.getObjectByName("上层楼身");
        if (upper) {
            const upperBody = new Box3().setFromObject(upper);
            assert.ok(upperBody.max.y - upperBody.min.y < (lower.max.y - lower.min.y) / 2);
            assert.ok(Math.abs(upperBody.min.y - roof.max.y) < 1e-5);
        }
    }
});
