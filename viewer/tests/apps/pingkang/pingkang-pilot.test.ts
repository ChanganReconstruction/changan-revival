import assert from "node:assert/strict";
import test from "node:test";
import { area, doorPath, planWard, type Point, type Rect, SITES, TARGET, WARD } from "../../../src/apps/pingkang/plan.ts";

const { ground, courts, roads } = planWard();
const eps = 1e-7;
const right = (r: Rect) => r.x + r.w;
const top = (r: Rect) => r.y + r.h;
const covers = (r: Rect, p: Point) =>
    p.x >= r.x - eps && p.x <= right(r) + eps && p.y >= r.y - eps && p.y <= top(r) + eps;
const contains = (outer: Rect, inner: Rect) =>
    covers(outer, inner) && covers(outer, { x: right(inner), y: top(inner) });
const contact = (a: Rect, b: Rect) => [
    Math.min(right(a), right(b)) - Math.max(a.x, b.x),
    Math.min(top(a), top(b)) - Math.max(a.y, b.y),
];

test("land ledger partitions the entire uncompressed ward without overlaps", () => {
    assert.ok(Math.abs(ground.reduce((n, g) => n + area(g.rect), 0) - area(WARD)) < eps);
    for (const [i, { rect: a }] of ground.entries()) {
        assert.ok(a.w > 0 && a.h > 0 && contains(WARD, a));
        for (const { rect: b } of ground.slice(i + 1)) {
            const [dx, dy] = contact(a, b);
            assert.ok(dx < eps || dy < eps, "land uses overlap");
        }
    }
    assert.deepEqual(ground.filter((g) => g.kind === "site").map((g) => g.rect), SITES.map((site) => site.rect));
});

test("one thousand households have unique usable cells and paths to their shared court gates", () => {
    const homes = courts.flatMap((court) => court.homes);
    assert.equal(homes.length, TARGET);
    assert.equal(new Set(homes.map((home) => home.id)).size, TARGET);
    assert.ok(courts.some((court) => court.homes.length >= 4));
    assert.equal(new Set(courts.map((court) => court.id)).size, courts.length);
    for (const court of courts) {
        assert.ok(covers(court.lane, court.street));
        assert.ok(roadConnection(court.rect, court.lane));
        const south = court.front === "south";
        for (const [i, home] of court.homes.entries()) {
            assert.ok(contains(court.rect, home.cell) && contains(home.cell, home.house));
            assert.ok(home.cell.w > 6);
            if (i > 0) assert.ok(Math.abs(home.cell.x - right(court.homes[i - 1].cell)) < eps);
            const route = doorPath(court, home);
            assert.deepEqual(route[0], home.door);
            assert.deepEqual(route[3], court.gate);
            assert.deepEqual(route[4], court.street);
            assert.ok(route.slice(0, 4).every((p) => covers(court.rect, p)));
            assert.ok(route[0].x === route[1].x && route[1].y === route[2].y && route[2].x === route[3].x);
            assert.ok(court.homes.every(({ house }) => south ? route[1].y < house.y : route[1].y > top(house)));
        }
    }
});

function roadConnection(a: Rect, b: Rect) {
    const [dx, dy] = contact(a, b);
    return dx >= -eps && dy >= -eps && (dx > eps || dy > eps);
}

test("every household lane reaches the ward network and all schematic wall openings", () => {
    const visited = new Set<Rect>([roads[0]]);
    for (const r of visited) {
        for (const candidate of roads) {
            if (roadConnection(r, candidate)) visited.add(candidate);
        }
    }
    assert.equal(visited.size, roads.length);
    for (const gate of [{ x: 489, y: 0 }, { x: 489, y: 514.5 }, { x: 0, y: 238 }, { x: 955.5, y: 238 }]) {
        assert.ok(roads.some((r) => covers(r, gate)));
    }
    assert.ok(courts.every((court) => visited.has(court.lane)));
});
