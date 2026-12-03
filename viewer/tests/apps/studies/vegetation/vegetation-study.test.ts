import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, InstancedMesh, Matrix4, Vector3 } from "three";
import { buildGrove, GROVE_PLACEMENTS } from "../../../../src/apps/studies/vegetation/grove.ts";
import { buildPlant, getPlantGeometry, MAX_PLANT_TRIANGLES, PLANTS, PLANT_KINDS, PLANT_VARIANTS } from "../../../../src/world/vegetation/plant-factory.ts";

test("sixteen forms each have three distinct reusable low-poly variants rooted at ground level", () => {
    assert.equal(PLANT_KINDS.length, 16);
    assert.equal(PLANT_VARIANTS, 3);
    for (const kind of PLANT_KINDS) {
        const meshes = Array.from({ length: PLANT_VARIANTS }, (_, variant) => buildPlant({ kind, variant }));
        for (const [i, { geometry, material }] of meshes.entries()) {
            assert.equal(geometry, getPlantGeometry(kind, i));
            assert.equal(material, meshes[0].material);
            const positions = geometry.getAttribute("position");
            assert.equal(positions.count, geometry.getAttribute("color").count);
            assert.ok(geometry.index);
            assert.ok(geometry.index.count / 3 <= MAX_PLANT_TRIANGLES, `${kind} exceeds the geometry budget`);
            assert.ok(positions.array.every(Number.isFinite));
            const { min, max } = geometry.boundingBox!;
            assert.ok(min.y > -0.2 && min.y < 0.01, `${kind} is not rooted in the ground`);
            assert.ok(max.y - min.y > 0.65, `${kind} has collapsed vertically`);
            if (i > 0) assert.notDeepEqual(positions.array, meshes[0].geometry.getAttribute("position").array);
        }
    }
    assert.throws(() => getPlantGeometry("elm", PLANT_VARIANTS), RangeError);
});

test("caller dimensions change the plant envelope without rebuilding or respecifying the form", () => {
    const spec = { kind: "pine", variant: 2, width: 4, depth: 3, height: 5 } as const;
    const tree = buildPlant(spec);
    assert.equal(tree.geometry, getPlantGeometry("pine", 2));
    const size = new Box3().setFromObject(tree).getSize(new Vector3());
    assert.ok(size.distanceTo(new Vector3(4, 5, 3)) < 1e-6);
    assert.throws(() => buildPlant({ ...spec, width: 0 }), RangeError);
});

test("display forms separate tall narrow trees from broad canopies and low shrubs", () => {
    const size = (kind: (typeof PLANT_KINDS)[number]) => getPlantGeometry(kind).boundingBox!.getSize(new Vector3());
    assert.ok(size("cypress").y > 2 * size("cypress").x);
    assert.ok(size("elm").x > 2 * size("cypress").x);
    assert.ok(size("blossom").y < size("willow").y);
    assert.ok(size("spreading").x > 3 * size("spreading").y);
    assert.ok(size("rounded").y > size("spreading").y);
    assert.ok(size("poplar").y > 2 * size("poplar").x);
    assert.ok(size("ginkgo").x > size("poplar").x);
    assert.ok(size("hedge").x > 2 * size("hedge").z);
    assert.ok(size("purpleShrub").y > size("flowering").y);
});

test("the five flower-tree forms differ in construction, not just color", () => {
    const kinds = PLANT_KINDS.filter((kind) => PLANTS[kind].group === "花树");
    assert.equal(kinds.length, 5);
    assert.equal(new Set(kinds.map((kind) => getPlantGeometry(kind).index!.count)).size, kinds.length);
});

test("grove batches all 34 transforms into one instance mesh per form", () => {
    const grove = buildGrove();
    const batches = grove.children.filter((child) => child instanceof InstancedMesh);
    assert.equal(batches.length, 16);
    assert.equal(batches.reduce((total, batch) => total + batch.count, 0), 34);
    assert.ok(batches.every((batch) => !batch.castShadow));
    assert.ok(batches.reduce((total, batch) => total + batch.count * batch.geometry.index!.count / 3, 0) < 3000);
    const matrix = new Matrix4();
    for (const kind of PLANT_KINDS) {
        const placements = GROVE_PLACEMENTS.filter((plant) => plant.kind === kind);
        const batch = batches.find((mesh) => mesh.geometry === getPlantGeometry(kind))!;
        assert.equal(batch.count, placements.length);
        for (const [i, { x, z, scale }] of placements.entries()) {
            batch.getMatrixAt(i, matrix);
            assert.ok(new Vector3().setFromMatrixPosition(matrix).distanceTo(new Vector3(x, 0, z)) < 1e-5);
            assert.ok(new Vector3().setFromMatrixScale(matrix).distanceTo(new Vector3(scale, scale, scale)) < 1e-5);
        }
    }
});
