import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, InstancedMesh, Mesh, MeshStandardMaterial, Raycaster, Texture, Vector3 } from "three";
import { buildCommerce, COMMERCE_PRESETS, type CommerceKind, planCommerce } from "../../../src/world/architecture/prototypes/commerce.ts";

function prepared(kind: CommerceKind) {
    const model = buildCommerce(kind);
    model.updateMatrixWorld(true);
    return model;
}

function throughFront(model: ReturnType<typeof prepared>, x: number, y: number) {
    return new Raycaster(new Vector3(x, y, 20), new Vector3(0, 0, -1)).intersectObject(model);
}

test("commercial variants are grounded with consistent visual bounds", () => {
    const kinds = Object.keys(COMMERCE_PRESETS) as CommerceKind[];
    assert.equal(kinds.length, 9);
    for (const kind of kinds) {
        const bounds = new Box3().setFromObject(prepared(kind));
        const plan = planCommerce(kind);
        assert.ok(Math.abs(bounds.min.y) < 0.001, kind);
        assert.ok(Math.abs(bounds.max.x - plan.bounds.width / 2) < 0.001, kind);
        assert.ok(Math.abs(bounds.max.z - plan.bounds.front) < 0.001, kind);
        assert.ok(Math.abs(bounds.min.z + plan.bounds.back) < 0.001, kind);
    }
});

test("shop fronts admit rays between posts and the court entrance reaches the rear building", () => {
    assert.equal(throughFront(prepared("shop"), 0, 1.4)[0]?.object.name, "rear-room");
    const row = prepared("rowShops");
    const posts = planCommerce("rowShops").volumes.filter(({ name }) => name === "post");
    for (const [i, post] of posts.slice(1).entries()) {
        assert.equal(throughFront(row, (post.x + posts[i].x) / 2, 1.4)[0]?.object.name, "rear-room");
    }
    const { bottom: lintelBottom, height: lintelHeight } = planCommerce("rowShops").volumes.find(({ name }) => name === "front-lintel")!;
    assert.equal(throughFront(row, 1.5, lintelBottom + lintelHeight / 2)[0]?.object.name, "front-lintel");
    const court = prepared("shopCourt");
    assert.equal(throughFront(court, 0, 1.4)[0]?.object.name, "rear-room");
    assert.equal(throughFront(court, 3.3, 1.4)[0]?.object.name, "front-room");
});

test("market shed is open and the music house balcony has gaps above its street frontage", () => {
    const shed = prepared("marketShed");
    assert.equal(throughFront(shed, 0, 1.4).length, 0);
    assert.equal(new Raycaster(new Vector3(20, 1.4, 0), new Vector3(-1, 0, 0)).intersectObject(shed).length, 0);
    const music = prepared("musicHouse");
    const deck = planCommerce("musicHouse").volumes.find(({ name }) => name === "balcony-deck")!;
    const rail = music.getObjectByName("balcony-baluster");
    assert.ok(rail instanceof InstancedMesh);
    assert.equal(rail.count, 19);
    assert.equal(throughFront(music, 0.6, 1.4)[0]?.object.name, "lower-room");
    assert.equal(throughFront(music, 0.6, deck.bottom + deck.height + 0.5)[0]?.object.name, "upper-room");
    assert.equal(throughFront(music, 0, deck.bottom + deck.height + 0.5)[0]?.object.name, "balcony-baluster");
});

test("commerce roof palettes share the tile map and reuse materials within a color family", () => {
    const map = new Texture();
    function roof(kind: CommerceKind) {
        const mesh = buildCommerce(kind, map).getObjectByName("roof-surface");
        assert.ok(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial);
        assert.equal(mesh.material.map, map);
        return mesh.material;
    }
    const shop = roof("shop");
    assert.equal(shop, roof("rowShops"));
    assert.equal(shop, roof("shopCourt"));
    assert.equal(new Set([shop.color.getHex(), roof("marketShed").color.getHex(), roof("musicHouse").color.getHex()]).size, 3);
});

test("walls use one finish around the whole volume and the roof separates clay from wood", () => {
    const shop = prepared("shop");
    const wall = shop.getObjectByName("rear-room");
    assert.ok(wall instanceof InstancedMesh && wall.material instanceof MeshStandardMaterial);
    assert.equal(wall.material.vertexColors, false);
    assert.equal(wall.geometry.index?.count, 36);
    const edge = shop.getObjectByName("roof-trim"), soffit = shop.getObjectByName("roof-underside");
    assert.ok(edge instanceof Mesh && edge.material instanceof MeshStandardMaterial);
    assert.ok(soffit instanceof Mesh && soffit.material instanceof MeshStandardMaterial);
    assert.notEqual(edge.material.color.getHex(), soffit.material.color.getHex());
});

test("specialty shops use one inexpensive textile batch and keep a clear central opening", () => {
    for (const [kind, count] of [["wineShop", 1], ["textileShop", 3], ["musicHouse", 2], ["musicCourt", 2]] as const) {
        const fabric = prepared(kind).getObjectByName("textiles");
        assert.ok(fabric instanceof InstancedMesh && fabric.instanceColor);
        assert.equal(fabric.count, count);
        assert.equal(fabric.geometry.index?.count, 18);
        assert.equal(fabric.castShadow, false);
    }
    for (const kind of ["wineShop", "textileShop", "teaHall"] as const) {
        const plan = planCommerce(kind);
        const posts = plan.volumes.filter(({ name }) => name === "post");
        const x = (posts[0].x + posts[1].x) / 2;
        assert.equal(throughFront(prepared(kind), x, 0.9).find(({ object }) => object.name !== "textiles")?.object.name, "rear-room");
    }
    assert.equal(planCommerce("teaHall").volumes.filter(({ name }) => name === "tea-table").length, 2);
});

test("the music court keeps a continuous central route into an open rear hall", () => {
    const court = prepared("musicCourt");
    const plan = planCommerce("musicCourt");
    assert.equal(plan.roofs.length, 2);
    assert.equal(throughFront(court, 0, 1.4)[0]?.object.name, "hall-back");
    assert.equal(throughFront(court, 4, 1.4)[0]?.object.name, "front-room");
    const [front, rear] = plan.roofs;
    assert.ok(front.z - front.spec.depth / 2 > rear.z + rear.spec.depth / 2 + 6);
});
