import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { WALL_COLORS } from "../../../src/render/wall-palette.ts";
import { buildPalaceWallStudy } from "../../../src/apps/studies/house/palace-walls.ts";
import { getWallGeometry } from "../../../src/world/architecture/components/wall-factory.ts";

test("solid wall panels are grounded, outward-facing and cached by dimensions", () => {
    const spec = { width: 8, height: 4, thickness: 0.5 };
    const geometry = getWallGeometry(spec);
    assert.equal(getWallGeometry({ ...spec }), geometry);
    assert.notEqual(getWallGeometry({ ...spec, thickness: 1 }), geometry);
    geometry.computeBoundingBox();
    assert.deepEqual(geometry.boundingBox?.min.toArray(), [-4, 0, -0.5]);
    assert.deepEqual(geometry.boundingBox?.max.toArray(), [4, 4, 0]);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 2, 1), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(new THREE.Mesh(geometry))[0]?.point.z, 0);
    assert.equal(geometry.index?.count, 36);
    assert.throws(() => getWallGeometry({ ...spec, width: 0 }), RangeError);
    assert.throws(() => getWallGeometry({ ...spec, height: Infinity }), RangeError);
});

test("palace red is confined to the main front; opposite walls share geometry", () => {
    const [annex, main] = buildPalaceWallStudy().children;
    const walls = (hall: THREE.Object3D) =>
        hall.children.filter(
            (part): part is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
                part instanceof THREE.Mesh && part.material.name.startsWith("palace-"),
        );
    assert.equal(walls(annex).length, 4);
    assert.ok(walls(annex).every((wall) => `#${wall.material.color.getHexString()}` === WALL_COLORS.palace.standard));
    const mainWalls = walls(main);
    assert.equal(mainWalls.length, 4);
    const accent = mainWalls.filter((wall) => `#${wall.material.color.getHexString()}` === WALL_COLORS.palace.mainFront);
    assert.equal(accent.length, 1);
    const [front] = accent;
    assert.ok(front.position.z > 0 && front.rotation.y === 0);
    assert.equal(mainWalls.find((wall) => wall.rotation.y === Math.PI)?.geometry, front.geometry);
    assert.ok(WALL_COLORS.house.every((color) => String(color) !== WALL_COLORS.palace.mainFront));
});
