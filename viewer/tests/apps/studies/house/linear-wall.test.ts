import assert from "node:assert/strict";
import test from "node:test";
import { Box3, InstancedMesh, Mesh, MeshStandardMaterial, type Object3D, Raycaster, Vector3 } from "three";
import { buildCityWallStudy, buildLongCityWallStudy, LONG_WALL_LENGTH } from "../../../../src/apps/studies/house/city-wall.ts";
import { buildStraightCityRampart } from "../../../../src/world/architecture/components/city-rampart.ts";
import { buildLinearWall } from "../../../../src/world/architecture/components/linear-wall.ts";

const section = { height: 7, exteriorBase: 5.5, exteriorTop: 3.4, interiorBase: 4.5, interiorTop: 3.2 };
const ray = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
    new Raycaster(new Vector3(x, y, z), new Vector3(dx, dy, dz));

test("a straight battered wall narrows at the top and has outward faces on both sides", () => {
    const wall = new Mesh(buildLinearWall([{ x: 0, z: 0, base: 0 }, { x: 20, z: 0, base: 0 }], section));
    const y = section.height / 2;
    const exterior = ray(10, y, 15, 0, 0, -1).intersectObject(wall)[0];
    const interior = ray(10, y, -15, 0, 0, 1).intersectObject(wall)[0];
    assert.ok(Math.abs(exterior.point.z - 4.45) < 1e-6);
    assert.ok(Math.abs(interior.point.z + 3.85) < 1e-6);
    assert.ok(exterior.face!.normal.z > 0 && interior.face!.normal.z < 0);
    assert.equal(ray(-5, y, 0, 1, 0, 0).intersectObject(wall)[0].point.x, 0);
});

test("the corner shares one continuous top and follows the station heights", () => {
    const line = [{ x: 0, z: 0, base: 0 }, { x: 20, z: 0, base: 0.5 }, { x: 20, z: -20, base: 1 }];
    const wall = new Mesh(buildLinearWall(line, section));
    const top = (x: number, z: number) => ray(x, 20, z, 0, -1, 0).intersectObject(wall)[0]?.point.y;
    assert.ok(Math.abs((top(20, 0) ?? 0) - 7.5) < 1e-6);
    assert.ok(top(22, 2.5)! > 7.4);
    assert.ok(top(20, -15)! > 7.8);
    assert.throws(() => buildLinearWall([line[0], line[0]], section), RangeError);
});

test("the preview gate is clear at walking height but closed above, with continuous jamb joins", () => {
    const study = buildCityWallStudy();
    study.updateMatrixWorld(true);
    for (const x of [-2.1, 0, 2.1]) {
        const walk = ray(x, 1.65, 30, 0, 0, -1);
        walk.far = 30;
        assert.equal(walk.intersectObject(study).length, 0);
    }
    assert.equal(ray(0, 5.7, 30, 0, 0, -1).intersectObject(study)[0]?.object.name, "门道上横墙");
    for (const x of [-5, 5]) {
        assert.ok(ray(x, 1.65, 30, 0, 0, -1).intersectObject(study).length > 0);
    }
});

test("the straight wall factory always adds outer crenels and adapts to span length", () => {
    const material = new MeshStandardMaterial();
    for (const length of [2, 18, LONG_WALL_LENGTH]) {
        const wall = buildStraightCityRampart(length, section, material);
        const body = wall.getObjectByName("普通城墙");
        const crown = wall.getObjectByName("外缘垛口");
        assert.ok(body instanceof Mesh && crown && crown.visible);
        assert.equal(body.material, material);
        assert.equal(body.geometry.getAttribute("position").count, 36);
        assert.equal(new Box3().setFromObject(wall).getSize(new Vector3()).x, length);
        const bounds = new Box3().setFromObject(crown);
        assert.ok(bounds.min.z > 2.7 && bounds.max.z < 3.41);
        const merlons = crown.children.find((child) => child instanceof InstancedMesh);
        assert.equal(merlons?.count, Math.max(1, Math.round(length / 4.5)));
    }
    assert.throws(() => buildStraightCityRampart(-1, section, material), RangeError);
});

test("the long wall study keeps the wall foot clear and the inner ramp flush with the wall walk", () => {
    const study = buildLongCityWallStudy();
    study.updateMatrixWorld(true);
    const wall = study.getObjectByName("普通城墙");
    const ramp = study.getObjectByName("城内登城坡道");
    assert.ok(wall && ramp);
    const height = (object: Object3D, x: number, z: number) => ray(x, 20, z, 0, -1, 0).intersectObject(object)[0].point.y;
    assert.equal(ray(0, 20, 5.6, 0, -1, 0).intersectObject(study).length, 0);
    assert.ok(Math.abs(height(ramp, -43, -6)) < 0.02);
    assert.ok(height(ramp, -20, -6) > 3 && height(ramp, -20, -6) < 4);
    assert.ok(Math.abs(height(ramp, 0, -3.21) - height(wall, 0, -3.19)) < 1e-6);
});
