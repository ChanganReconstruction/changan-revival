import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, InstancedMesh, Matrix4, Raycaster, Vector3 } from "three";
import { buildResidentialCourt, planResidentialCourt, RESIDENTIAL_COURTS, type ResidentialCourtKind } from "../../../src/world/architecture/prototypes/residential-courts.ts";
import { GARDENS } from "../../../src/world/factories/garden-factory.ts";

const kinds = Object.keys(RESIDENTIAL_COURTS) as ResidentialCourtKind[];

test("ten residential layouts have real openings connected by usable routes", () => {
    assert.equal(kinds.length, 10);
    for (const kind of kinds) {
        const plan = planResidentialCourt(kind);
        const court = buildResidentialCourt(kind);
        court.updateMatrixWorld(true);
        assert.equal(plan.entries, plan.gates.length);
        for (const { x, z, clearWidth } of plan.gates) {
            for (const offset of [-0.4, 0, 0.4]) {
                const ray = new Raycaster(new Vector3(x + offset * clearWidth, 1.15, z + 0.8), new Vector3(0, 0, -1), 0, 1.6);
                assert.equal(ray.intersectObject(court).length, 0, `${kind}: gate at ${x}, ${z}`);
            }
        }
        for (const route of plan.routes) {
            for (let j = 1; j < route.length; j++) {
                const [x, z] = route[j - 1];
                const [nextX, nextZ] = route[j];
                const direction = new Vector3(nextX - x, 0, nextZ - z);
                const length = direction.length();
                direction.normalize();
                for (const offset of [-0.55, 0, 0.55]) {
                    const ray = new Raycaster(new Vector3(x - offset * direction.z, 1.15, z + offset * direction.x), direction, 0, length);
                    const [hit] = ray.intersectObject(court);
                    assert.ok(!hit, `${kind}: route ${x},${z} to ${nextX},${nextZ} hits ${hit?.object.name}`);
                }
            }
        }
    }
});

test("yard buildings and gardens stay within their lots without overlaps", () => {
    for (const kind of kinds) {
        const plan = planResidentialCourt(kind);
        const court = buildResidentialCourt(kind);
        const occupied: Box3[] = [];
        for (const model of court.children.filter(({ type, name }) => type === "Group" && name !== "courtyard-gate" && name !== "courtyard-plants")) {
            const bounds = new Box3().setFromObject(model);
            assert.ok(bounds.min.x > -plan.width / 2 && bounds.max.x < plan.width / 2, `${kind}: ${model.name} crosses a side`);
            assert.ok(bounds.min.z > -plan.depth / 2 && bounds.max.z < plan.depth / 2, `${kind}: ${model.name} crosses an end`);
            assert.ok(occupied.every((other) => !bounds.intersectsBox(other)), `${kind}: ${model.name} overlaps another structure`);
            occupied.push(bounds);
        }
    }
});

test("garden routes join the garden edge and the courtyard ground does not cover the water", () => {
    for (const kind of ["sideGarden", "rearGarden", "doubleCourt", "multiRouteEstate"] as const) {
        const plan = planResidentialCourt(kind);
        const garden = plan.garden!;
        const source = GARDENS[garden.kind];
        const [entryX, entryZ] = source.routes[0].points[0];
        assert.ok(plan.routes.some((route) => route.some(([x, z]) =>
            Math.abs(x - (garden.x + entryX * garden.width / source.width)) < 1e-8 &&
            Math.abs(z - (garden.z + entryZ * garden.depth / source.depth)) < 1e-8)));
        const court = buildResidentialCourt(kind);
        court.updateMatrixWorld(true);
        const ground = court.getObjectByName("garden-ground")!;
        assert.deepEqual(ground.parent!.scale.toArray(), [garden.width / source.width, 1, garden.depth / source.depth]);
        assert.ok(garden.width > source.width || garden.depth > source.depth);
        const ray = new Raycaster(new Vector3(garden.x, 4, garden.z), new Vector3(0, -1, 0));
        assert.equal(ray.intersectObjects(court.children.filter(({ name }) => name === "court-earth")).length, 0);
        const water = court.getObjectByName("garden-water")!;
        assert.ok(ray.intersectObject(water).length > 0);
    }
});

test("each courtyard has edge planting clear of building envelopes and the garden footprint", () => {
    for (const kind of kinds) {
        const plan = planResidentialCourt(kind);
        const court = buildResidentialCourt(kind);
        court.updateMatrixWorld(true);
        const planting = court.getObjectByName("courtyard-plants")!;
        const structures = court.children.filter((part) => part.type === "Group" && part !== planting)
            .map((part) => ({ name: part.name, bounds: new Box3().setFromObject(part) }));
        const lot = new Box3(new Vector3(-plan.width / 2, -Infinity, -plan.depth / 2),
            new Vector3(plan.width / 2, Infinity, plan.depth / 2));
        let count = 0;
        for (const mesh of planting.children) {
            assert.ok(mesh instanceof InstancedMesh);
            for (let i = 0; i < mesh.count; i++) {
                const matrix = new Matrix4();
                mesh.getMatrixAt(i, matrix);
                const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
                assert.ok(lot.containsBox(bounds), `${kind}: planting crosses lot edge`);
                for (const structure of structures) {
                    assert.ok(!structure.bounds.intersectsBox(bounds), `${kind}: planting overlaps ${structure.name}`);
                }
                count++;
            }
        }
        assert.ok(count > 0);
        assert.equal(count, plan.plants.length);
    }
});

test("rear garden residence has an axial main court with facing wings and a separate east court", () => {
    const plan = planResidentialCourt("rearGarden");
    const hall = plan.residences.find(({ use }) => use === "正堂")!;
    const west = plan.residences.find(({ use }) => use === "西厢房")!;
    const east = plan.residences.find(({ use }) => use === "东厢房")!;
    const [front, inner, side] = plan.gates;
    assert.equal(front.x, hall.x);
    assert.equal(inner.x, hall.x);
    assert.ok(front.z > inner.z && inner.z > west.z && west.z > hall.z);
    assert.ok(Math.abs((hall.x - west.x) - (east.x - hall.x)) < 1e-8);
    assert.deepEqual([west.width, west.depth, west.z], [east.width, east.depth, east.z]);
    assert.equal(west.turn, Math.PI / 2);
    assert.equal(east.turn, -Math.PI / 2);
    assert.ok(side.x > east.x && side.z === inner.z);
    assert.ok(plan.garden!.z < hall.z);
});

test("the two larger estates add separate courts and routes rather than scaling the original model", () => {
    const double = planResidentialCourt("doubleCourt");
    const estate = planResidentialCourt("multiRouteEstate");
    const halls = double.residences.filter(({ use }) => use === "前院接待正堂" || use === "后院起居正屋");
    assert.equal(halls.length, 2);
    assert.equal(halls[0].x, halls[1].x);
    assert.ok(double.gates.some(({ x, z }) => x === halls[0].x && z < halls[0].z && z > halls[1].z));
    assert.ok(double.routes.some((route) => route[1][0] > halls[0].x && route[1][1] > halls[0].z && route.at(-1)![1] < halls[0].z));
    assert.ok(estate.width > double.width && estate.depth > double.depth);
    const entries = estate.gates.filter(({ z }) => z === estate.depth / 2);
    assert.deepEqual(entries.map(({ x }) => x).sort((a, b) => a - b), [-39, 0, 37]);
    for (const { x } of entries) {
        assert.ok(estate.routes.some(([point]) => point[0] === x && point[1] === estate.depth / 2));
    }
    assert.ok(estate.garden!.x - estate.garden!.width / 2 > 21.5);
});

test("larger entrances use the estate gate factory and side doors remain subordinate", () => {
    assert.equal(planResidentialCourt("small").gates[0].kind, "frame");
    assert.equal(planResidentialCourt("rearGarden").gates[0].kind, "passage");
    const double = planResidentialCourt("doubleCourt");
    assert.equal(double.gates[0].kind, "estate");
    assert.ok(buildResidentialCourt("doubleCourt").getObjectByName("次间封墙"));
    const estate = planResidentialCourt("multiRouteEstate");
    assert.deepEqual(estate.gates.slice(0, 4).map(({ kind }) => kind), ["estate", "canopy", "canopy", "wutou"]);
    const [mainGate, , , innerGate] = buildResidentialCourt("multiRouteEstate").children.filter(({ name }) => name === "courtyard-gate");
    const doubleGate = buildResidentialCourt("doubleCourt").getObjectByName("courtyard-gate")!;
    assert.ok(mainGate.getObjectByName("次间封墙"));
    assert.ok(innerGate.getObjectByName("出头立柱"));
    const mainSize = new Box3().setFromObject(mainGate).getSize(new Vector3());
    const doubleSize = new Box3().setFromObject(doubleGate).getSize(new Vector3());
    assert.ok(mainSize.x > doubleSize.x && mainSize.y > doubleSize.y && mainSize.z > doubleSize.z);
});

test("width and depth scale gates, paths and garden against the same lot while preserving heights", () => {
    const base = planResidentialCourt("rearGarden");
    const dimensions = { width: base.width * 1.5, depth: base.depth * 0.8 };
    const scaled = planResidentialCourt("rearGarden", dimensions);
    assert.equal(scaled.wallHeight, base.wallHeight);
    assert.equal(scaled.gates[0].clearWidth, base.gates[0].clearWidth * 1.5);
    assert.equal(scaled.routes[0][0][1], dimensions.depth / 2);
    assert.equal(scaled.garden?.width, base.garden!.width * 1.5);
    const model = buildResidentialCourt("rearGarden", undefined, dimensions);
    model.updateMatrixWorld(true);
    assert.deepEqual(model.scale.toArray(), [1.5, 1, 0.8]);
    assert.equal(model.getObjectByName("courtyard-gate")!.getWorldPosition(new Vector3()).z, dimensions.depth / 2);
    assert.throws(() => planResidentialCourt("small", { width: 0 }), RangeError);
});
