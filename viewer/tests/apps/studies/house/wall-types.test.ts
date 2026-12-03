import assert from "node:assert/strict";
import test from "node:test";
import { InstancedMesh, LineSegments, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { buildWallTypeSamples } from "../../../../src/apps/studies/house/wall-types.ts";

const samples = buildWallTypeSamples(new MeshStandardMaterial());
for (const model of Object.values(samples)) model.updateMatrixWorld(true);

function ray(x: number, y: number, z: number, dx: number, dz: number) {
    return new Raycaster(new Vector3(x, y, z), new Vector3(dx, 0, dz));
}

test("ward wall turns continuously and leaves the separate gate opening clear", () => {
    const ward = samples.wardWall;
    assert.equal(ray(0, 1.65, 8, 0, -1).intersectObject(ward).length, 0);
    assert.equal(ray(10, 1.65, 8, 0, -1).intersectObject(ward)[0]?.object.name, "素夯坊墙");
    assert.equal(ray(17, 1.65, -6, -1, 0).intersectObject(ward)[0]?.object, ward.children[1]);
});

test("plaster covers both faces while the cut end shows the earth core", () => {
    const wall = samples.plasterWall;
    assert.equal(ray(0, 1.65, 8, 0, -1).intersectObject(wall)[0]?.object.name, "外侧白灰面");
    assert.equal(ray(0, 1.65, -8, 0, 1).intersectObject(wall)[0]?.object.name, "内侧白灰面");
    assert.equal(ray(8, 1.65, -0.375, -1, 0).intersectObject(wall)[0]?.object.name, "夯土墙芯");
});

test("brickwork covers only the low part of the standalone battered wall", () => {
    const base = samples.brickFacingWall;
    const face = (x: number, y: number) => ray(x, y, 8, 0, -1).intersectObject(base).find(({ object }) => object instanceof Mesh)!;
    const low = face(-2.7, 0.07);
    const high = face(-2.7, 1.05);
    assert.equal(low.object.name, "门墩局部包砖");
    assert.equal(high.object.name, low.object.name);
    assert.ok(low.point.z > high.point.z);
    assert.equal(face(-2.7, 1.65).object, base.children[0]);
    assert.equal(face(1.5, 0.6).object, base.children[0]);
    assert.equal(base.children.length, 2);
    assert.ok(low.object instanceof Mesh && !(low.object instanceof InstancedMesh));
    assert.ok(low.object.children[0] instanceof LineSegments);
});

test("the gallery remains accessible from the courtyard and its ends", () => {
    const gallery = samples.galleryWall;
    const wall = ray(0.6, 1.65, -8, 0, 1).intersectObject(gallery)[0];
    assert.equal(wall.object.name, "廊外侧实墙");
    for (const x of [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5]) {
        assert.equal(ray(x, 1.65, -8, 0, 1).intersectObject(gallery)[0]?.object, wall.object);
        assert.equal(ray(x, 1.65, 8, 0, -1).intersectObject(gallery)[0]?.object.name, "posts");
    }
    assert.equal(ray(0.6, 1.65, 8, 0, -1).intersectObject(gallery)[0]?.object, wall.object);
    assert.equal(ray(8, 1.65, 0, -1, 0).intersectObject(gallery).length, 0);
});

test("adobe keeps full-depth blocks while fired brick uses a single solid wall and joint lines", () => {
    const adobe = samples.adobeWall.getObjectByName("全厚错缝砌体");
    assert.ok(adobe instanceof InstancedMesh);
    const [body, front, back] = samples.masonryWall.children;
    assert.ok(body instanceof Mesh && !(body instanceof InstancedMesh));
    assert.ok(front instanceof LineSegments && back instanceof LineSegments);
    assert.equal(front.geometry, back.geometry);
    assert.ok(front.position.z > 0 && back.position.z < -0.54);
});

test("the red skirt covers one face of a standalone wall and the fence remains see-through", () => {
    const wall = samples.redSkirtWall;
    assert.equal(ray(0, 0.5, 8, 0, -1).intersectObject(wall)[0]?.object.name, "门道红色墙裙");
    assert.equal(ray(0, 0.5, -8, 0, 1).intersectObject(wall)[0]?.object, wall.children[0]);
    assert.equal(ray(0, 1.5, 8, 0, -1).intersectObject(wall)[0]?.object, wall.children[0]);
    assert.equal(wall.children.length, 2);
    assert.equal(ray(-4.14, 0.9, 8, 0, -1).intersectObject(samples.timberFence)[0]?.object.name, "栅条");
    assert.equal(ray(-4.32, 0.9, 8, 0, -1).intersectObject(samples.timberFence).length, 0);
});
