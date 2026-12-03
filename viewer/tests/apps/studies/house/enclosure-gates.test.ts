import assert from "node:assert/strict";
import test from "node:test";
import { Box3, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { buildEnclosureGateSamples } from "../../../../src/apps/studies/house/enclosure-gates.ts";
import { buildCourtyardGate, buildWardGate, buildWardHallGate, planCourtyardGate, planWardGate, planWardHallGate } from "../../../../src/world/architecture/prototypes/enclosure-gates.ts";

const tile = new MeshStandardMaterial();
const samples = [
    { gate: buildWardGate({}, tile), plan: planWardGate(), posts: 4, roof: true, support: "门柱" },
    { gate: buildWardHallGate({}, tile), plan: planWardHallGate(), posts: 4, roof: true, support: "侧房外墙" },
    { gate: buildCourtyardGate("frame"), plan: planCourtyardGate("frame"), posts: 2, roof: false, support: "门框立柱" },
    { gate: buildCourtyardGate("canopy", {}, tile), plan: planCourtyardGate("canopy"), posts: 2, roof: true, support: "门框立柱" },
    { gate: buildCourtyardGate("roofed", {}, tile), plan: planCourtyardGate("roofed"), posts: 4, roof: true, support: "门屋侧墙" },
    { gate: buildCourtyardGate("passage", {}, tile), plan: planCourtyardGate("passage"), posts: 6, roof: true, support: "深廊侧墙" },
];

test("enclosure gates have different assemblies and real through openings", () => {
    for (const { gate, plan, posts, roof } of samples) {
        gate.updateMatrixWorld(true);
        const frame = posts === 2;
        assert.equal(gate.children.filter(({ name }) => name === (frame ? "门框立柱" : "门柱")).length, posts);
        assert.equal(Boolean(gate.getObjectByName("瓦面")), roof);
        const through = (x: number, y: number) =>
            new Raycaster(new Vector3(x, y, plan.depth + 5), new Vector3(0, 0, -1)).intersectObject(gate);
        for (const fraction of [-0.49, 0, 0.49]) {
            assert.equal(through(plan.clearWidth * fraction, plan.clearHeight - 0.01).length, 0);
        }
        assert.equal(through(0, plan.clearHeight + plan.lintel / 2)[0]?.object.name, frame ? "门框横楣" : "门楣");
    }
    assert.equal(planWardGate({ clearWidth: 4 }).clearWidth, 4);
    assert.equal(planCourtyardGate("frame", { clearHeight: 2.2 }).clearHeight, 2.2);
    assert.throws(() => buildCourtyardGate("roofed", { depth: 0 }), RangeError);
});

test("the study walls meet solid jamb, cheek or post faces rather than projecting into the openings", () => {
    const models = buildEnclosureGateSamples(tile);
    assert.equal(models.length, samples.length);
    for (const [i, { model }] of models.entries()) {
        const { plan, support } = samples[i];
        const walls = model.children.filter(({ name }) => name === "示意接墙");
        assert.equal(walls.length, 2);
        for (const [j, wall] of walls.entries()) {
            const sign = j === 0 ? -1 : 1;
            const face = sign < 0 ? plan.joins.left : plan.joins.right;
            const box = new Box3().setFromObject(wall);
            assert.ok(Math.abs((sign < 0 ? box.max.x : box.min.x) - face) < 1e-6);
            assert.ok(box.min.z < plan.joins.z && box.max.z > plan.joins.z);
            const inward = new Raycaster(new Vector3(face + sign * 0.01, 1, plan.joins.z), new Vector3(-sign, 0, 0));
            assert.equal(inward.intersectObjects(model.children.filter(({ name }) => name === support))[0]?.object.name, support);
        }
    }
});

test("new samples add side rooms, a shallow canopy and a roof running along an actual long passage", () => {
    const hall = samples[1];
    assert.equal(hall.gate.children.filter(({ name }) => name === "侧房前墙").length, 2);
    assert.equal(hall.gate.children.filter(({ name }) => name === "侧房内墙").length, 2);
    const roofSize = (i: number) => new Box3().setFromObject(samples[i].gate.getObjectByName("瓦面")!).getSize(new Vector3());
    assert.ok(roofSize(3).z < roofSize(4).z / 2);
    assert.ok(roofSize(5).z > roofSize(5).x);
    assert.equal(samples[5].gate.getObjectByName("正脊")?.rotation.y, Math.PI / 2);
    const walls = samples[5].gate.children.filter(({ name }) => name === "深廊侧墙");
    assert.equal(walls.length, 2);
    for (const wall of walls) assert.ok(Math.abs(new Box3().setFromObject(wall).getSize(new Vector3()).z - samples[5].plan.depth) < 1e-6);
});
