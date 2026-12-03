import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, type Intersection, Mesh, MeshStandardMaterial, Raycaster, Texture, Vector3 } from "three";
import { planPlinth } from "../../../src/world/architecture/components/plinth-factory.ts";
import { planRoof } from "../../../src/world/architecture/components/roof-factory.ts";
import { BUILDING_PRESETS, buildBuilding, buildingVariation, type BuildingKind, PALACE_KINDS, planBuilding, RESIDENTIAL_KINDS, SUPPLEMENTAL_KINDS } from "../../../src/world/architecture/prototypes/building-family.ts";

const kinds = Object.keys(BUILDING_PRESETS) as BuildingKind[];
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.001, `${a} != ${b}`);

test("all low-poly buildings are grounded and keep a solid wall behind any applied marks", () => {
    for (const kind of kinds) {
        const plan = planBuilding(kind);
        const building = buildBuilding(kind);
        const box = new Box3().setFromObject(building);
        near(box.min.y, 0);
        near(box.max.z, plan.bounds.front);
        const walls = building.children.filter(({ name }) => name === "wall");
        assert.equal(walls.length, 1);
        const [wall] = walls;
        assert.ok(wall instanceof Mesh);
        assert.equal(wall.geometry.getIndex()?.count, 36);
        near(new Box3().setFromObject(wall).max.y, plan.wallTop);
        if (plan.roof.eaves === "single") {
            const { mountingY } = planRoof(plan.roof);
            assert.ok(mountingY !== undefined);
            assert.ok(plan.eaveY + mountingY < plan.wallTop);
        }
        const { flights } = planPlinth(plan.plinth);
        assert.deepEqual(plan.doors.map(({ x }) => x), flights.map(({ x }) => x));
        assert.ok(plan.doors.every(({ x, width }, i) => width < flights[i].width && Math.abs(x) + width / 2 < plan.width / 2));
        for (const { x } of [...plan.doors, ...plan.windows]) {
            const hit: Intersection | undefined = new Raycaster(new Vector3(x, plan.plinth.height + plan.wallHeight * 0.5, 50), new Vector3(0, 0, -1)).intersectObject(wall)[0];
            assert.equal(hit?.object.name, "wall");
            near(hit.point.z, plan.depth / 2);
        }
    }
});

test("single-storey residences increase in scale; the two-storey loft is a separate form", () => {
    assert.deepEqual([...RESIDENTIAL_KINDS, ...SUPPLEMENTAL_KINDS, ...PALACE_KINDS].sort(), [...kinds].sort());
    const marks = ["doorstep-jar", "wood-door", "entry-canopy", "entry-canopy", "veranda-post", "upper-shutter"];
    let height = 0;
    for (const [i, kind] of RESIDENTIAL_KINDS.entries()) {
        const model = buildBuilding(kind);
        const plan = planBuilding(kind);
        const bounds = new Box3().setFromObject(model);
        if (kind !== "courtLoft") {
            assert.ok(bounds.max.y > height + 0.5, kind);
            height = bounds.max.y;
        }
        const marker = model.getObjectByName(marks[i]);
        assert.ok(marker);
        assert.equal(plan.roof.eaves, "single");
        if (kind === "courtLoft") {
            assert.ok(plan.floorY !== null && plan.floorY > plan.plinth.height && plan.floorY < plan.wallTop);
            assert.ok(new Box3().setFromObject(marker).min.y > plan.floorY);
            assert.equal(model.children.filter(({ name }) => name === "upper-shutter").length, 2);
        } else {
            assert.equal(plan.floorY, null);
        }
    }
});

test("a shallow porch, a central veranda and a full-width veranda have distinct footprints", () => {
    const porch = planBuilding("mainHouse");
    const official = planBuilding("officialHouse");
    const noble = planBuilding("nobleHouse");
    assert.ok(porch.coveredEntry && official.coveredEntry);
    assert.ok(porch.coveredEntry.depth < official.coveredEntry.depth && official.coveredEntry.depth < noble.verandaDepth);
    assert.ok(official.coveredEntry.width > official.width / 2 && official.coveredEntry.width < official.width * 0.7);
    assert.equal(noble.coveredEntry, null);
    const model = buildBuilding("nobleHouse");
    const posts = model.children.filter(({ name }) => name === "veranda-post");
    assert.ok(posts.length >= 4);
    assert.ok(posts.at(-1)!.position.x - posts[0].position.x > noble.width * 0.8);
    assert.ok(posts.every((post) => post.position.z > noble.depth / 2 + noble.verandaDepth * 0.8));
});

test("the residential samples are distinct from the side at the same nominal dimensions", () => {
    const sizes = { width: 12, depth: 7 };
    const small = planBuilding("lowHouse", sizes);
    const house = planBuilding("mainHouse", sizes);
    const official = planBuilding("officialHouse", sizes);
    const noble = planBuilding("nobleHouse", sizes);
    assert.ok(small.roof.width < official.roof.width && official.roof.width < house.roof.width && house.roof.width < noble.roof.width);
    assert.equal(planRoof(small.roof).hasEaveBands, false);
    assert.equal(planRoof(house.roof).hasEaveBands, true);
    assert.equal(noble.roof.type, "hipgable");
    const veranda = buildBuilding("nobleHouse", sizes);
    const sidePosts = veranda.children.filter(({ name }) => name === "veranda-return-post");
    assert.equal(sidePosts.length, 2);
    for (const post of sidePosts) {
        assert.ok(Math.abs(post.position.x) > noble.width / 2);
        assert.ok(Math.abs(post.position.x) + post.scale.x / 2 < noble.roof.width / 2);
        assert.ok(Math.abs(post.position.x) + post.scale.x / 2 < noble.plinth.width / 2);
    }
    assert.equal(veranda.children.filter(({ name }) => name === "veranda-post").length, 4);
    assert.equal(buildBuilding("officialHouse").children.filter(({ name }) => name === "canopy-post").length, 2);
    assert.equal(buildBuilding("courtLoft").children.filter(({ name }) => name === "side-upper-shutter").length, 2);
});

test("residences use different wall and tile colours while reusing one tile map", () => {
    const tile = new MeshStandardMaterial({ color: "#666666", map: new Texture() });
    const walls = new Set<string>(), roofs = new Set<string>();
    for (const kind of RESIDENTIAL_KINDS) {
        const building = buildBuilding(kind, {}, tile);
        const wall = (building.getObjectByName("wall") as Mesh).material as MeshStandardMaterial;
        const roof = (building.getObjectByName("roof-surface") as Mesh).material as MeshStandardMaterial;
        walls.add(wall.color.getHexString());
        roofs.add(roof.color.getHexString());
        assert.equal(roof.map, tile.map);
        assert.equal((buildBuilding(kind, {}, tile).getObjectByName("roof-surface") as Mesh).material, roof);
    }
    assert.equal(walls.size, RESIDENTIAL_KINDS.length);
    assert.equal(roofs.size, RESIDENTIAL_KINDS.length);
    assert.equal(tile.color.getHexString(), "666666");
});

test("stable variations preserve the footprint and reuse a finite set of shapes and finishes", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `house-${i}`);
    assert.deepEqual(buildingVariation(), { roofRiseFactor: 1, wallTone: 1 });
    for (const kind of kinds) {
        const base = planBuilding(kind);
        const roofs = new Set(), finishes = new Set(), walls = new Set();
        for (const id of ids) {
            const plan = planBuilding(kind, {}, id);
            assert.deepEqual(plan.variation, buildingVariation(id));
            assert.deepEqual(plan.bounds, base.bounds);
            assert.deepEqual(plan.plinth, base.plinth);
            assert.equal(plan.wallTop, base.wallTop);
            assert.equal(plan.roof.eaves, base.roof.eaves);
            const model = buildBuilding(kind, {}, undefined, id);
            const roof = model.getObjectByName("roof-surface") as Mesh;
            const wall = model.getObjectByName("wall") as Mesh;
            roofs.add(roof.geometry);
            finishes.add(wall.material);
            walls.add(wall.geometry);
        }
        assert.equal(roofs.size, 3);
        assert.equal(finishes.size, 5);
        assert.equal(walls.size, 1);
    }
});

test("dimensions can vary independently without changing a building's form", () => {
    const original = planBuilding("palaceMain");
    const wider = planBuilding("palaceMain", { width: original.width * 1.5 });
    assert.equal(wider.bays, original.bays);
    assert.equal(wider.roof.eaves, "double");
    assert.equal(wider.roof.type, original.roof.type);
    assert.equal(wider.plinth.type, original.plinth.type);
    assert.equal(wider.plinth.depth, original.plinth.depth);
    assert.equal(wider.eaveY, original.eaveY);
    near(wider.roof.width, original.roof.width * 1.5);
    for (const [i, door] of wider.doors.entries()) {
        near(door.x, original.doors[i].x * 1.5);
        near(door.width, original.doors[i].width * 1.5);
    }
    assert.throws(() => planBuilding("dwelling", { depth: 0 }), RangeError);
});

test("the roof itself wraps the gable ends, and one block spans the palace eaves", () => {
    const dwelling = buildBuilding("dwelling");
    const housePlan = planBuilding("dwelling");
    dwelling.updateMatrixWorld(true);
    for (const sign of [-1, 1]) {
        const ray = new Raycaster(new Vector3(sign * 20, housePlan.wallTop + 0.2, 0.15), new Vector3(-sign, 0, 0));
        assert.equal(ray.intersectObject(dwelling)[0]?.object.name, "roof-edge");
    }
    const palace = buildBuilding("palaceMain");
    const plan = planBuilding("palaceMain");
    const roof = plan.roof;
    assert.equal(roof.eaves, "double");
    palace.updateMatrixWorld(true);
    const between = plan.eaveY + (roof.rise + roof.upper.eaveOffset - 0.1) / 2;
    for (const sign of [-1, 1]) {
        const ray = new Raycaster(new Vector3(0.2, between, sign * 35), new Vector3(0, 0, -sign));
        assert.equal(ray.intersectObject(palace)[0]?.object.name, "upper-wall");
    }
    assert.equal(palace.children.filter(({ name }) => name === "roof-surface").length, 2);
    assert.equal(palace.children.filter(({ name }) => name === "upper-wall").length, 1);
});
