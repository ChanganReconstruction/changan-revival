import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { buildHouseStudy, buildHouseStudyBlock } from "../../../../src/apps/studies/house/model.ts";
import { getPlinthGeometry, planPlinth, plinthTone } from "../../../../src/world/architecture/components/plinth-factory.ts";

test("house study is grounded and has solid, recessed door and window panels", () => {
    const model = buildHouseStudy("study");
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    assert.ok(Math.abs(bounds.min.y) < 1e-5);
    assert.ok(bounds.max.y > 5 && bounds.max.y < 5.5);
    assert.ok(bounds.max.x - bounds.min.x < 10);
    const shoot = (x: number) =>
        new THREE.Raycaster(new THREE.Vector3(x, 1.5, 6), new THREE.Vector3(0, 0, -1))
            .intersectObject(model)[0]?.point.z;
    const door = shoot(0);
    const window = shoot(2.61);
    const wall = shoot(1.1);
    const post = shoot(1.47);
    assert.ok(door !== undefined && door > 1.8 && door < 1.95);
    assert.ok(window !== undefined && Math.abs(window - door) < 1e-5);
    assert.ok(wall !== undefined && wall > 1.9 && wall < 2.1);
    assert.ok(post !== undefined && post > 2.6);
});

test("24-house color comparison shares geometry and only changes material tints by court", () => {
    const model = buildHouseStudy();
    const { block, setGroupedColors } = buildHouseStudyBlock(model);
    const batches = block.children as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
    const originals = (model.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]).filter(
        (mesh) => mesh.material.name !== "tile-rib",
    );
    assert.equal(model.children.length, originals.length);
    assert.equal(batches.length, originals.length);
    for (const [i, batch] of batches.entries()) {
        assert.equal(batch.count, 24);
        assert.equal(batch.geometry, originals[i].geometry);
    }
    const wall = batches.find((batch) => batch.material.name === "wall");
    assert.ok(wall);
    const plinth = batches.find((batch) => batch.material.name === "plinth");
    assert.ok(plinth);
    const plinthMatrix = new THREE.Matrix4();
    plinth.getMatrixAt(0, plinthMatrix);
    assert.ok(Math.abs(new THREE.Vector3().setFromMatrixPosition(plinthMatrix).z + 7.61) < 1e-5);
    const tint = new THREE.Color();
    for (let i = 0; i < plinth.count; i++) {
        plinth.getColorAt(i, tint);
        assert.ok(Math.abs(tint.r - plinthTone(`house-study-${i + 1}`)) < 1e-6);
        assert.equal(tint.r, tint.g);
        assert.equal(tint.g, tint.b);
    }
    const colors = () =>
        Array.from({ length: wall.count }, (_, i) => {
            const color = new THREE.Color();
            wall.getColorAt(i, color);
            return color.toArray();
        });
    const grouped = colors();
    assert.deepEqual(grouped[4], grouped[7]);
    assert.notDeepEqual(grouped[4], grouped[0]);
    assert.notDeepEqual(grouped[16], grouped[4]);
    const positions = wall.instanceMatrix.array.slice();
    setGroupedColors(false);
    plinth.getColorAt(0, tint);
    assert.deepEqual(tint.toArray(), [1, 1, 1]);
    assert.ok(colors().every((color) => color.every((channel) => channel === 1)));
    assert.deepEqual(wall.instanceMatrix.array, positions);
    setGroupedColors(true);
    assert.deepEqual(colors(), grouped);
});

test("each plinth type keeps its own flights and tread count at any requested size", () => {
    for (const [type, steps, flights] of [
        ["low", 1, 1], ["faced", 3, 1], ["terrace", 5, 1], ["terrace-paired", 5, 2], ["terrace-triple", 5, 3],
    ] as const) {
        for (const [width, depth, height] of [[8.94, 5.96, 0.36], [32, 11, 2.1]]) {
            const spec = { type, width, depth, height };
            const approach = planPlinth(spec);
            assert.equal(approach.steps, steps);
            assert.equal(approach.flights.length, flights);
            const geometry = getPlinthGeometry(spec);
            assert.equal(getPlinthGeometry({ ...spec }), geometry);
            geometry.computeBoundingBox();
            assert.ok(geometry.boundingBox);
            const { min, max } = geometry.boundingBox;
            assert.ok(Math.abs(max.x - min.x - width) < 1e-5);
            assert.ok(Math.abs(max.y - height) < 1e-5);
            assert.ok(Math.abs(max.z - min.z - approach.footprint.depth) < 1e-5);
            const mesh = new THREE.Mesh(geometry);
            const topAt = (x: number, z: number) =>
                new THREE.Raycaster(new THREE.Vector3(x, height + 1, z), new THREE.Vector3(0, -1, 0))
                    .intersectObject(mesh)[0]?.point.y;
            for (let i = 0; i < steps; i++) {
                const z = depth / 2 + (i + 0.5) * approach.treadDepth;
                for (const [j, flight] of approach.flights.entries()) {
                    assert.ok(Math.abs((topAt(flight.x, z) ?? -1) - approach.riserHeight * (steps - i)) < 1e-5);
                    if (j > 0) {
                        const previous = approach.flights[j - 1];
                        const gapStart = previous.x + previous.width / 2;
                        const gapEnd = flight.x - flight.width / 2;
                        assert.ok(gapEnd > gapStart);
                        assert.equal(topAt((gapStart + gapEnd) / 2, z), undefined);
                    }
                }
                assert.equal(topAt(width * 0.48, z), undefined);
            }
            if (type === "terrace-paired") assert.equal(topAt(0, depth / 2 + approach.treadDepth / 2), undefined);
            if (type === "terrace-triple") assert.ok(approach.flights[1].width > approach.flights[0].width);
        }
    }
    assert.throws(() => planPlinth({ type: "low", width: 9, depth: 0, height: 0.36 }), RangeError);
});

test("plinth color is bounded and repeatable independently of geometry", () => {
    const ids = Array.from({ length: 24 }, (_, i) => `house-study-${i + 1}`);
    const shades = ids.map(plinthTone);
    assert.ok(new Set(shades).size > 1);
    assert.ok(shades.every((tone) => tone >= 0.94 && tone <= 1.06));
    assert.deepEqual([...ids].reverse().map(plinthTone), [...shades].reverse());
});

test("city house keeps the overhang and a blank front wall", () => {
    const model = buildHouseStudy();
    const meshes = model.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];
    const bounds = new THREE.Box3().setFromObject(model);
    for (const x of [-2.61, 0, 2.61]) {
        const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 1.8, 8), new THREE.Vector3(0, 0, -1)).intersectObject(model);
        assert.ok(hit?.object instanceof THREE.Mesh);
        assert.equal(hit.object.material.name, "wall");
        assert.ok(bounds.max.z - hit.point.z > 1.4);
    }
    const triangleCount = meshes.reduce((sum, mesh) => sum + mesh.geometry.getAttribute("position").count / 3, 0);
    assert.equal(triangleCount, 182);
    const roof = meshes.find((mesh) => mesh.material.map);
    assert.equal(roof?.material.name, "roof");
    assert.ok(roof?.material.map instanceof THREE.DataTexture);
    assert.equal(roof.material.map.generateMipmaps, true);
    const uv = roof.geometry.getAttribute("uv");
    assert.ok(Array.from({ length: uv.count }, (_, i) => uv.getX(i)).some((u) => u === 35));
    const { block } = buildHouseStudyBlock(model);
    assert.ok(block.children.some((mesh) => mesh instanceof THREE.InstancedMesh && mesh.material === roof.material));
    assert.equal(block.children.length, meshes.length);
});

test("city house plinth retains the low entrance step without buried undersides", () => {
    const model = buildHouseStudy();
    model.updateMatrixWorld(true);
    const base = model.children.find(
        (part): part is THREE.Mesh => part instanceof THREE.Mesh && part.material.name === "plinth",
    );
    assert.ok(base);
    assert.equal(base.geometry.getAttribute("position").count / 3, 18);
    const top = (x: number, z: number) =>
        new THREE.Raycaster(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0)).intersectObject(base)[0]?.point.y;
    assert.ok(Math.abs((top(0, 3.3) ?? -1) - 0.18) < 1e-5);
    assert.ok(Math.abs((top(0, 3.1) ?? -1) - 0.36) < 1e-5);
    assert.equal(top(1, 3.3), undefined);
    const normals = base.geometry.getAttribute("normal");
    assert.ok(Array.from({ length: normals.count }, (_, i) => normals.getY(i)).every((y) => y >= 0));
});

test("city house rear is closed beneath the slope without projecting beam ends", () => {
    const model = buildHouseStudy();
    model.updateMatrixWorld(true);
    for (const y of [3.24, 3.4, 3.58]) {
        for (const x of [-4.12, 0, 4.12]) {
            const hits = new THREE.Raycaster(new THREE.Vector3(x, y, -6), new THREE.Vector3(0, 0, 1))
                .intersectObject(model);
            assert.ok(hits.some((hit) => hit.object instanceof THREE.Mesh && hit.object.material.name === "wall" && Math.abs(hit.point.z + 2.53) < 1e-5));
        }
    }
    const beyond = new THREE.Raycaster(new THREE.Vector3(4.24, 3.24, -6), new THREE.Vector3(0, 0, 1));
    assert.equal(beyond.intersectObject(model, true).some((hit) => Math.abs(hit.point.z + 2.4) < 0.15), false);
});
