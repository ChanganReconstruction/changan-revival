// Metres, y increases north. Anchors and the alternative cross-street diagram:
// reconstructions/changan-tianbao/pingkang/data/ward-layout-review.geojson
export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export type Sector = "西北" | "东北" | "西南" | "东南";
export type Land = "housing" | "road" | "site" | "open" | "wall";
export const landColors: Record<Land, string> = {
    housing: "#cead83",
    road: "#e7d2ab",
    site: "#ab7966",
    open: "#acac83",
    wall: "#7a644f",
};
type Ground = { kind: Land; rect: Rect };
export type Home = {
    id: string;
    cell: Rect;
    house: Rect;
    door: Point;
    height: number;
    tone: number;
};
export type Court = {
    id: string;
    sector: Sector;
    form: "compact" | "shared" | "garden";
    rect: Rect;
    front: "north" | "south";
    gate: Point;
    street: Point;
    lane: Rect;
    homes: Home[];
};

export function doorPath(court: Court, home: Home): Point[] {
    const sign = court.front === "south" ? 1 : -1;
    const cross = court.gate.y + sign * 1.5;
    return [home.door, { x: home.door.x, y: cross }, { x: court.gate.x, y: cross }, court.gate, court.street];
}

function rect(west: number, south: number, east: number, north: number): Rect {
    return { x: west, y: south, w: east - west, h: north - south };
}
export const area = (r: Rect) => r.w * r.h;
export const WARD = rect(0, 0, 955.5, 514.5);
export const TARGET = 1000;
export const SITES = [
    { name: "万安观", rect: rect(75, 57, 225, 141) },
    { name: "菩提寺", rect: rect(523, 45, 648, 129) },
    { name: "李林甫宅", rect: rect(687.96, 28, 898.17, 197.885) },
];

function random(seed: number) {
    let s = seed;
    return () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

export function planWard() {
    const rng = random(750);
    const ground: Ground[] = [];
    const courts: Court[] = [];
    const roads: Rect[] = [];
    const pending: { court: Court; count: number; fraction: number }[] = [];
    const add = (kind: Land, r: Rect) => {
        ground.push({ kind, rect: r });
        if (kind === "road") roads.push(r);
        return r;
    };
    const road = (x: number, y: number, east: number, north: number) =>
        add("road", rect(x, y, east, north));

    // Draw the wall strips and the perimeter route as non-overlapping pieces,
    // so the land-use ledger can be summed without double counting junctions.
    for (const [s, n] of [[0, 8], [506.5, 514.5]]) {
        add("wall", rect(0, s, 471, n));
        road(471, s, 507, n);
        add("wall", rect(507, s, 955.5, n));
    }
    for (const [w, e] of [[0, 8], [947.5, 955.5]]) {
        add("wall", rect(w, 8, e, 220));
        road(w, 220, e, 256);
        add("wall", rect(w, 256, e, 506.5));
    }
    road(8, 8, 947.5, 20);
    road(8, 494.5, 947.5, 506.5);
    road(8, 20, 20, 494.5);
    road(935.5, 20, 947.5, 494.5);
    road(473, 20, 505, 494.5);
    road(20, 223, 473, 253);
    road(505, 223, 935.5, 253);

    function precinct(block: Rect, site: Rect) {
        const e = block.x + block.w;
        const n = block.y + block.h;
        const se = site.x + site.w;
        const sn = site.y + site.h;
        add("site", site);
        add("open", rect(block.x, block.y, e, site.y));
        add("open", rect(block.x, sn, e, n));
        add("open", rect(block.x, site.y, site.x, sn));
        add("open", rect(se, site.y, e, sn));
    }

    function housing(sector: Sector, block: Rect) {
        const e = block.x + block.w;
        const bands = Math.max(1, Math.round(block.h / 51));
        const divisions = Array.from({ length: bands + 1 }, (_, i) =>
            block.y + (block.h * i) / bands + (i === 0 || i === bands ? 0 : (rng() - 0.5) * 13));
        for (let band = 0; band < bands; band++) {
            const s = divisions[band];
            const n = divisions[band + 1];
            const m = (s + n) / 2 + (rng() - 0.5) * Math.min(6, (n - s) / 9);
            const lane = road(block.x, m - 3, e, m + 3);
            for (const [south, north, front] of [
                [s, m - 3, "north"],
                [m + 3, n, "south"],
            ] as const) {
                // Offset opposite frontages and vary court widths, without leaving
                // inaccessible landlocked parcels or allocating any homes to roofs.
                const cols = Math.max(1, Math.round(block.w / (29 + rng() * 8)));
                const weights = Array.from({ length: cols }, () => 0.77 + rng() * 0.46);
                const sum = weights.reduce((a, b) => a + b);
                let x = block.x;
                for (const [i, weight] of weights.entries()) {
                    const end = i === cols - 1 ? e : x + (block.w * weight) / sum;
                    if ((sector === "西北" || sector === "东北") && band === 0 && front === "north"
                        && block.y === 253 && ((block.x < 230 && i === 1) || (block.x > 700 && i === cols - 2))) {
                        add("open", rect(x, south, end, north));
                        x = end;
                        continue;
                    }
                    const plot = add("housing", rect(x, south, end, north));
                    const t = rng();
                    const form = t < 0.2 ? "garden" : t < 0.55 ? "compact" : "shared";
                    const gate = {
                        x: x + plot.w * (0.28 + 0.44 * rng()),
                        y: front === "south" ? south + 0.75 : north - 0.75,
                    };
                    const court: Court = {
                        id: `Y${String(courts.length + 1).padStart(3, "0")}`,
                        sector,
                        form,
                        rect: plot,
                        front,
                        gate,
                        street: { x: gate.x, y: m },
                        lane,
                        homes: [],
                    };
                    courts.push(court);
                    const density = sector === "东北" ? 1.12 : sector === "东南" ? 1.06 : 1;
                    pending.push({
                        court,
                        count: 1,
                        fraction: plot.w * Math.sqrt(plot.h) * density * (form === "garden" ? 0.7 : form === "compact" ? 1.08 : 1),
                    });
                    x = end;
                }
            }
        }
    }

    function northern(sector: Sector, west: number, east: number, split: number, mid: number) {
        road(split, 253, split + 11, 494.5);
        for (const [w, e] of [[west, split], [split + 11, east]]) {
            road(w, mid, e, mid + 10);
            housing(sector, rect(w, 253, e, mid));
            housing(sector, rect(w, mid + 10, e, 494.5));
        }
    }
    northern("西北", 20, 473, 204, 367);
    northern("东北", 505, 935.5, 740, 387);

    road(236, 20, 247, 223);
    road(20, 150, 236, 162);
    road(247, 150, 473, 162);
    precinct(rect(20, 20, 236, 150), SITES[0].rect);
    housing("西南", rect(20, 162, 236, 223));
    housing("西南", rect(247, 20, 473, 150));
    housing("西南", rect(247, 162, 473, 223));

    road(656, 20, 678, 223);
    road(505, 202, 656, 213);
    road(678, 202, 935.5, 213);
    precinct(rect(505, 20, 656, 135), SITES[1].rect);
    road(505, 135, 656, 143);
    housing("东南", rect(505, 143, 656, 202));
    add("open", rect(505, 213, 656, 223));
    precinct(rect(678, 20, 905, 202), SITES[2].rect);
    add("open", rect(905, 20, 935.5, 202));
    add("open", rect(678, 213, 935.5, 223));

    // Allocate by frontage, depth and a mild sector weighting, then assign
    // residual households by quota remainder. Every resulting cell gets a door.
    const weight = pending.reduce((sum, item) => sum + item.fraction, 0);
    let spare = TARGET;
    for (const item of pending) {
        const extra = ((TARGET - pending.length) * item.fraction) / weight;
        item.count += Math.floor(extra);
        item.fraction = extra % 1;
        spare -= item.count;
    }
    for (const item of [...pending].sort((a, b) => b.fraction - a.fraction).slice(0, spare)) {
        item.count++;
    }
    let homeId = 0;
    for (const { court, count } of pending) {
        const { x, y, w, h } = court.rect;
        for (let i = 0; i < count; i++) {
            const cell = rect(x + (w * i) / count, y, x + (w * (i + 1)) / count, y + h);
            const width = cell.w * (0.67 + 0.21 * rng());
            const depth = Math.min(11, h * (0.31 + 0.18 * rng()));
            const back = 1.85 + Math.min((h - depth) * 0.3, (court.form === "shared" ? 5 : 3) * rng());
            const house = {
                x: cell.x + (cell.w - width) / 2,
                y: court.front === "south" ? y + h - depth - back : y + back,
                w: width,
                h: depth,
            };
            court.homes.push({
                id: `H${String(++homeId).padStart(4, "0")}`,
                cell,
                house,
                door: { x: house.x + width / 2, y: house.y + (court.front === "south" ? 0 : depth) },
                height: (court.form === "compact" ? 2.6 : 3.0) + 1.9 * rng(),
                tone: rng(),
            });
        }
    }
    return { ground, courts, roads };
}
