import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, InstancedMesh, Mesh, Raycaster, Vector3 } from "three";
import { buildGarden, GARDENS, GARDEN_KINDS } from "../../../src/world/factories/garden-factory.ts";
import { planWaterBody } from "../../../src/world/factories/water-body-factory.ts";

type Point = readonly [x: number, z: number];
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-4, `${a} differs from ${b}`);

function area(points: readonly Point[]) {
    return Math.abs(points.reduce((sum, [x, z], i) => {
        const [nx, nz] = points[(i + 1) % points.length];
        return sum + x * nz - z * nx;
    }, 0)) / 2;
}

function inside([x, z]: Point, polygon: readonly Point[]) {
    let found = false;
    for (const [i, [ax, az]] of polygon.entries()) {
        const [bx, bz] = polygon[(i + 1) % polygon.length];
        if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) found = !found;
    }
    return found;
}

test("five finished gardens include cutout ground, planted rockwork and grade-level paths within the low-poly site", () => {
    assert.deepEqual(GARDEN_KINDS.map((kind) => GARDENS[kind].width), [12, 20, 30, 42, 58]);
    for (const kind of GARDEN_KINDS) {
        const { group, width, depth, baseDepth } = buildGarden({ kind });
        const bounds = new Box3().setFromObject(group);
        near(bounds.min.x, -width / 2);
        near(bounds.max.x, width / 2);
        near(bounds.min.z, -depth / 2);
        near(bounds.max.z, depth / 2);
        near(bounds.min.y, -baseDepth);
        const waters = group.getObjectByName("garden-water")!;
        const ground = group.getObjectByName("garden-ground") as Mesh;
        const [pond, x, z, waterWidth, waterDepth] = GARDENS[kind].pond;
        const waterPlan = planWaterBody({ kind: pond, width: waterWidth, depth: waterDepth });
        assert.deepEqual(waters.position.toArray(), [x, 0, z]);
        assert.ok(waters.getObjectByName("water"));
        const shore = waterPlan.footprint.map(([px, pz]): Point => [x + px, z + pz]);

        const pos = ground.geometry.getAttribute("position");
        let surfaceArea = 0;
        for (let i = 0; i < pos.count; i += 3) {
            if ([i, i + 1, i + 2].some((n) => Math.abs(pos.getY(n)) > 1e-5)) continue;
            const points = [i, i + 1, i + 2].map((n): Point => [pos.getX(n), pos.getZ(n)]);
            assert.ok(!inside(points.reduce<Point>(([sx, sz], [px, pz]) => [sx + px / 3, sz + pz / 3], [0, 0]), shore));
            surfaceArea += area(points);
        }
        near(surfaceArea, width * depth - area(shore));

        const path = group.getObjectByName("garden-paths") as Mesh;
        const pathVertices = path.geometry.getAttribute("position");
        const pathNormals = path.geometry.getAttribute("normal");
        let hasEntry = false;
        for (let i = 0; i < pathVertices.count; i++) {
            const point: Point = [pathVertices.getX(i), pathVertices.getZ(i)];
            assert.ok(!inside(point, shore), `${kind} has a path vertex inside its pond`);
            assert.ok(pathNormals.getY(i) > 0.99);
            if (Math.abs(point[1] - depth / 2) < 1e-5) hasEntry = true;
        }
        assert.ok(hasEntry);
        assert.ok(group.getObjectByName("garden-rockwork")!.children.every((child) => child instanceof InstancedMesh));
        assert.ok(group.getObjectByName("garden-plants")!.children.length);
        let triangles = 0;
        group.traverse((child) => {
            if (!(child instanceof Mesh)) return;
            const { geometry } = child;
            triangles += (geometry.index?.count ?? geometry.getAttribute("position").count) / 3
                * (child instanceof InstancedMesh ? child.count : 1);
            assert.equal(child.castShadow, false);
        });
        assert.ok(triangles <= 7600, `${kind} has ${triangles} triangles`);
    }
});

test("planted plots have flowerbeds, dry tree and shrub sites, and lily patches only on water", () => {
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const minimumPlantCounts = [10, 16, 20, 26, 37];
    for (const [i, kind] of GARDEN_KINDS.entries()) {
        const layout = GARDENS[kind];
        const { group } = buildGarden({ kind });
        group.updateMatrixWorld(true);
        const [pond, x, z, width, depth] = layout.pond;
        const { footprint } = planWaterBody({ kind: pond, width, depth });
        const opening = footprint.map(([px, pz]): Point => [x + px, z + pz]);
        assert.ok(layout.plants.length >= minimumPlantCounts[i]);
        for (const [plant, px, pz, , onIsland] of layout.plants) {
            assert.equal(inside([px, pz], opening), Boolean(onIsland), `${kind}: ${plant} at ${px}, ${pz}`);
        }
        const flowers = group.getObjectByName("garden-flowerbeds") as Mesh;
        assert.ok(flowers.geometry.getAttribute("position").count >= 600);
        assert.ok(group.getObjectByName(kind === "courtyard" ? "garden-courtyard-walls" : "garden-pavilion"));
        const lilies = group.getObjectByName("garden-lilies") as Mesh | undefined;
        assert.equal(Boolean(lilies), kind !== "courtyard" && kind !== "bridgeGarden");
        if (!lilies) continue;
        const water = group.getObjectByName("water")!;
        const pos = lilies.geometry.getAttribute("position");
        for (let j = 0; j < pos.count; j++) {
            ray.ray.origin.set(pos.getX(j), 10, pos.getZ(j));
            assert.ok(ray.intersectObject(water).length, `${kind}: lily not above water`);
        }
    }
});

test("the bridge spans both banks and the island garden has raised planting but no bridge", () => {
    const { group } = buildGarden({ kind: "bridgeGarden" });
    const bridge = group.getObjectByName("garden-bridge")!;
    const bounds = new Box3().setFromObject(bridge);
    assert.ok(bounds.min.z < -3 && bounds.max.z > 3 && bounds.max.y > 1);
    const island = buildGarden({ kind: "islandGarden" }).group;
    assert.ok(island.getObjectByName("island"));
    assert.ok(island.getObjectByName("garden-plants")!.children.some((batch) => batch.position.y > 0));
    assert.equal(island.getObjectByName("garden-bridge"), undefined);
});

test("scaling keeps the assembly centered on grade and resizes the output dimensions", () => {
    const { group, width, depth, baseDepth } = buildGarden({ kind: "courtyard", scale: 2 });
    assert.deepEqual([width, depth, baseDepth], [24, 18, 2]);
    const size = new Box3().setFromObject(group).getSize(new Vector3());
    near(size.x, width);
    near(size.z, depth);
    for (const scale of [0, -1, Infinity, NaN]) {
        assert.throws(() => buildGarden({ kind: "courtyard", scale }), RangeError);
    }
});
