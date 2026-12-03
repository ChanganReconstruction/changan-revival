import assert from "node:assert/strict";
import test from "node:test";
import { Box3, MeshStandardMaterial, type Object3D, Raycaster, Vector3 } from "three";
import { buildEstateGateSamples } from "../../../../src/apps/studies/house/enclosure-gates.ts";
import {
    buildEstateGatehouse,
    buildEstateGateWithSideGate,
    buildTwoStageEstateGate,
    planEstateGatehouse,
} from "../../../../src/world/architecture/prototypes/enclosure-gates.ts";

function through(object: Object3D, x: number, y: number) {
    object.updateWorldMatrix(true, true);
    return new Raycaster(new Vector3(x, y, 25), new Vector3(0, 0, -1)).intersectObject(object);
}

test("the three-bay gatehouse has a recessed pair of leaves and only one passage", () => {
    const dimensions = { clearWidth: 3.8, sideBay: 2.1 };
    const plan = planEstateGatehouse(dimensions);
    const gate = buildEstateGatehouse(dimensions);
    const { clearWidth, clearHeight, innerPostX, outerPostX } = plan;
    assert.equal(gate.children.filter(({ name }) => name === "门柱").length, 8);
    for (const sign of [-1, 1]) {
        assert.equal(through(gate, sign * clearWidth * 0.49, clearHeight * 0.95).length, 0);
        assert.equal(through(gate, sign * (innerPostX + outerPostX) / 2, 1.3)[0]?.object.name, "次间封墙");
    }
    const leaves = gate.children.filter(({ name }) => name === "开启板门");
    assert.equal(leaves.length, 2);
    for (const leaf of leaves) assert.ok(new Box3().setFromObject(leaf).max.z < plan.depth / 2);
    assert.throws(() => planEstateGatehouse({ sideBay: 0 }), RangeError);
});

test("the Wutou gate is roofless, stands clear of the gatehouse, and shares its walk-through axis", () => {
    const assembly = buildTwoStageEstateGate();
    const [hall, frontGate] = assembly.children;
    assert.equal(frontGate.name, "乌头门");
    assert.equal(frontGate.getObjectByName("瓦面"), undefined);
    assert.ok(new Box3().setFromObject(frontGate).min.z > new Box3().setFromObject(hall).max.z);
    const heads = frontGate.children.filter(({ name }) => name === "深色柱头");
    assert.equal(heads.length, 2);
    assert.ok(new Box3().setFromObject(heads[0]).min.y > new Box3().setFromObject(frontGate.getObjectByName("横枋")!).max.y);
    assert.equal(through(assembly, 0, 2.5).length, 0);
});

test("the side gate is a lower, independent entrance that can stand on either side", () => {
    for (const side of ["left", "right"] as const) {
        const assembly = buildEstateGateWithSideGate({}, undefined, side);
        const [main, sideGate] = assembly.children;
        const hall = new Box3().setFromObject(main);
        const small = new Box3().setFromObject(sideGate);
        assert.ok(side === "left" ? small.max.x < hall.min.x : small.min.x > hall.max.x);
        assert.ok(small.max.y < hall.max.y && small.max.z < hall.max.z);
        assert.equal(through(assembly, 0, 1.7).length, 0);
        assert.equal(through(assembly, sideGate.position.x, 1.7).length, 0);
    }
});

test("the study lines up three gate assemblies without enclosure walls", () => {
    const models = buildEstateGateSamples(new MeshStandardMaterial());
    assert.deepEqual(models.map(({ model }) => model.name), ["三间宅门", "乌头门＋门屋", "三间宅门＋单侧小门"]);
    for (const { model, width, front } of models) {
        const bounds = new Box3().setFromObject(model);
        assert.ok(Math.abs(bounds.max.x - width / 2) < 1e-6);
        assert.ok(Math.abs(bounds.min.x + width / 2) < 1e-6);
        assert.equal(bounds.max.z, front);
        assert.equal(model.getObjectByName("示意接墙"), undefined);
    }
});
