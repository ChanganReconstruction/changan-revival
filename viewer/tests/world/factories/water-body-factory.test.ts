import assert from "node:assert/strict";
import { test } from "node:test";
import { Mesh, Vector3 } from "three";
import { buildWaterBody, planWaterBody, WATER_BODY_KINDS } from "../../../src/world/factories/water-body-factory.ts";

type Point = readonly [number, number];
function area(ring: readonly Point[]) {
    return Math.abs(ring.reduce((sum, [x, z], i) => {
        const [nextX, nextZ] = ring[(i + 1) % ring.length];
        return sum + x * nextZ - z * nextX;
    }, 0)) / 2;
}

function projectedArea(mesh: Mesh) {
    const { geometry } = mesh;
    const position = geometry.getAttribute("position");
    const index = geometry.index!;
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    let sum = 0;
    for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(position, index.getX(i));
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        const up = b.cross(c).y;
        assert.ok(up > 0, `${mesh.name} has a degenerate or downward face`);
        sum += up / 2;
    }
    return sum;
}

test("each form uses a low-poly water surface and shares its exact shoreline with the bank and any island", () => {
    const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-4, `${a} differs from ${b}`);
    assert.equal(WATER_BODY_KINDS.length, 10);
    for (const kind of WATER_BODY_KINDS) {
        const { group, plan } = buildWaterBody({ kind });
        const [water, bank, ...islands] = group.children as Mesh[];
        const waterPos = water.geometry.getAttribute("position");
        const bankPos = bank.geometry.getAttribute("position");
        const point = (attribute: typeof waterPos, index: number) =>
            [attribute.getX(index), attribute.getY(index), attribute.getZ(index)];
        for (const [i, [x, z]] of plan.shoreline.entries()) {
            const [wx, wy, wz] = point(waterPos, i);
            near(wx, x); near(wy, -plan.drop); near(wz, z);
            assert.deepEqual(point(waterPos, i), point(bankPos, bankPos.count - plan.shoreline.length + i));
        }
        assert.ok(Array.from({ length: waterPos.count }, (_, i) => waterPos.getY(i))
            .every((y) => Math.abs(y + plan.drop) < 1e-6));
        const islandArea = plan.islands.reduce((sum, { shore }) => sum + area(shore), 0);
        near(projectedArea(water), area(plan.shoreline) - islandArea);
        near(projectedArea(bank), area(plan.footprint) - area(plan.shoreline));
        assert.equal(islands.length, kind === "island" ? 1 : kind === "twinIslands" ? 2 : 0);
        let offset = waterPos.count - plan.islands.reduce((sum, { shore }) => sum + shore.length, 0);
        for (const [i, { shore }] of plan.islands.entries()) {
            const island = islands[i];
            near(projectedArea(island), area(shore));
            const land = island.geometry.getAttribute("position");
            for (let j = 0; j < shore.length; j++) {
                assert.deepEqual(point(land, j), point(waterPos, offset + j));
            }
            offset += shore.length;
        }
        const triangles = (group.children as Mesh[]).reduce((sum, mesh) => sum + mesh.geometry.index!.count / 3, 0);
        assert.ok(triangles <= 130, `${kind} exceeds the geometry budget`);
    }
});

test("mirror pool omits the ripple map and the wetland has a wider shallow band", () => {
    const water = (kind: "mirror" | "wetland" | "garden") => {
        const { group, plan } = buildWaterBody({ kind });
        const mesh = group.children[0] as Mesh;
        const p = mesh.geometry.getAttribute("position");
        return { material: mesh.material, bandRatio: p.getX(plan.shoreline.length) / p.getX(0) };
    };
    assert.notEqual(water("mirror").material, water("garden").material);
    assert.equal(water("wetland").material, water("garden").material);
    assert.ok(water("wetland").bandRatio < water("garden").bandRatio);
});

test("independent metric width, depth and drop preserve form and reuse materials", () => {
    const { group, plan } = buildWaterBody({ kind: "bays", width: 40, depth: 12, drop: 1.25 });
    const [water, bank] = group.children as Mesh[];
    bank.geometry.computeBoundingBox();
    assert.deepEqual(bank.geometry.boundingBox!.getSize(new Vector3()).toArray(), [40, 1.25, 12]);
    assert.equal(plan.shoreline.length, planWaterBody({ kind: "bays" }).shoreline.length);
    assert.equal(water.material, (buildWaterBody({ kind: "courtyard" }).group.children[0] as Mesh).material);
    for (const invalid of [{ width: 0 }, { depth: Infinity }, { drop: -1 }]) {
        assert.throws(() => planWaterBody({ kind: "bays", ...invalid }), RangeError);
    }
});
