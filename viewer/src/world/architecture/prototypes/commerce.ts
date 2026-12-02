import * as THREE from "three";
import { getRoofParts, planRoof, type RoofSpec } from "../components/roof-factory.ts";

// Scene prototypes, not archaeological claims about Chang'an shop types or individual sites.
export const COMMERCE_PRESETS = {
    shop: { label: "窄面小铺", width: 5.6, depth: 7.8, bays: 1, height: 2.85, rise: 1.52 },
    rowShops: { label: "通面连铺", width: 15.6, depth: 8.2, bays: 4, height: 3.12, rise: 1.78 },
    shopCourt: { label: "前铺后院", width: 11.2, depth: 19, bays: 3, height: 3.05, rise: 1.60 },
    marketShed: { label: "开敞市棚", width: 10.2, depth: 5.2, bays: 3, height: 2.32, rise: 0.93 },
    musicHouse: { label: "宴饮乐坊", width: 13.6, depth: 9.8, bays: 3, height: 3.35, rise: 2.3 },
    wineShop: { label: "青旗酒铺", width: 7.1, depth: 7.4, bays: 2, height: 2.95, rise: 1.48 },
    textileShop: { label: "彩缬铺", width: 10.3, depth: 7.2, bays: 3, height: 2.96, rise: 1.57 },
    teaHall: { label: "煎茶铺", width: 9.4, depth: 9.8, bays: 2, height: 2.78, rise: 1.59 },
    musicCourt: { label: "庭院听乐堂", width: 14.0, depth: 22, bays: 3, height: 2.9, rise: 1.73 },
} as const;
export type CommerceKind = keyof typeof COMMERCE_PRESETS;
export const BASE_COMMERCE_KINDS = ["shop", "rowShops", "shopCourt", "marketShed", "musicHouse"] as const;
export const SPECIAL_COMMERCE_KINDS = ["wineShop", "textileShop", "teaHall", "musicCourt"] as const;
const floorY = 0.20;

type Volume = { name: string; x: number; z: number; bottom: number; width: number; depth: number; height: number; finish: "base" | "earth" | "plaster" | "timber" };
type Cover = { z: number; seat: number; spec: RoofSpec };
type Cloth = { name: string; x: number; z: number; top: number; width: number; height: number; color: "teal" | "indigo" | "red" | "ochre" };

export function planCommerce(kind: CommerceKind) {
    const { width, depth, bays, height, rise } = COMMERCE_PRESETS[kind];
    const volumes: Volume[] = [];
    const roofs: Cover[] = [];
    const cloths: Cloth[] = [];
    function box(name: string, x: number, z: number, bottom: number, w: number, d: number, h: number, finish: Volume["finish"]) {
        volumes.push({ name, x, z, bottom, width: w, depth: d, height: h, finish });
    }
    function cover(z: number, seat: number, w: number, d: number, roofRise: number, type: RoofSpec["type"] = "gable") {
        roofs.push({ z, seat, spec: { type, width: w, depth: d, rise: roofRise } });
    }
    function posts(z: number, bottom: number, h: number, setback = 0.32, size = 0.22) {
        const span = width - 2 * setback;
        for (let i = 0; i <= bays; i++) box("post", span * (i / bays - 0.5), z, bottom, size, size, h, "timber");
    }
    function cloth(name: string, x: number, z: number, top: number, w: number, h: number, color: Cloth["color"]) {
        box(`${name}-rod`, x, z, top - 0.025, w + 0.12, 0.08, 0.065, "timber");
        cloths.push({ name, x, z, top, width: w, height: h, color });
    }
    const front = depth / 2;
    box("floor", 0, 0, 0, width, depth, floorY, "base");
    posts(front - 0.34, floorY, height);
    if (kind !== "musicHouse") {
        const bandHeight = kind === "marketShed" ? 0.29 : 0.42;
        // The lintel forms one readable color band without closing any of the bays.
        box("front-lintel", 0, front - 0.34, floorY + height - bandHeight, width - 0.35, 0.27, bandHeight, "timber");
    }
    if (kind === "marketShed") {
        posts(-front + 0.34, floorY, height);
        cover(0, floorY + height, width + 0.72, depth + 0.95, rise);
    } else if (kind === "shopCourt" || kind === "musicCourt") {
        const passage = kind === "musicCourt" ? 2.55 : 1.8, frontDepth = 5.8, rearDepth = kind === "musicCourt" ? 6.0 : 4.6;
        const roomWidth = (width - passage) / 2;
        const frontZ = front - frontDepth / 2;
        const rearZ = -front + rearDepth / 2;
        for (const sign of [-1, 1]) {
            box("front-room", sign * (passage + roomWidth) / 2, front - frontDepth + 1.25, floorY, roomWidth, 2.5, height, "earth");
            const yardDepth = depth - frontDepth - rearDepth;
            box("yard-wall", sign * (width / 2 - 0.14), front - frontDepth - yardDepth / 2, floorY, 0.28, yardDepth + 0.02, 1.72, "earth");
        }
        if (kind === "shopCourt") {
            box("rear-room", 0, rearZ, floorY, width, rearDepth, height, "plaster");
        } else {
            const platform = 0.28;
            const rearFront = rearZ + rearDepth / 2;
            const yardDepth = depth - frontDepth - rearDepth;
            box("yard-surface", 0, rearFront + yardDepth / 2, floorY - 0.02, width - 0.48, yardDepth, 0.03, "plaster");
            box("hall-platform", 0, rearZ, floorY, width, rearDepth, platform, "base");
            box("hall-step", 0, rearFront + 0.16, floorY, 3.1, 0.32, platform / 2, "base");
            posts(rearFront - 0.28, floorY + platform, height - platform);
            box("hall-lintel", 0, rearFront - 0.36, floorY + height - 0.30, width - 0.42, 0.39, 0.28, "timber");
            box("hall-back", 0, rearZ - rearDepth / 2 + 0.28, floorY + platform, width, 0.56, height - platform, "earth");
            cloth("hall-curtain", -width * 0.30, rearFront - 0.45, floorY + height - 0.06, 1.2, 1.42, "red");
            cloth("hall-curtain", width * 0.30, rearFront - 0.45, floorY + height - 0.06, 1.2, 1.42, "red");
        }
        cover(frontZ, floorY + height, width + 1.0, frontDepth + 1.1, rise);
        cover(rearZ, floorY + height, width + 0.75, rearDepth + 0.8, rise * 0.89, kind === "musicCourt" ? "hipgable" : "gable");
    } else if (kind === "musicHouse") {
        const deck = floorY + height, upperH = 2.55;
        const roomFront = front - 2.22, roomDepth = roomFront + front;
        box("lower-room", 0, -front + roomDepth / 2, floorY, width, roomDepth, height, "earth");
        box("balcony-deck", 0, 0, deck - 0.25, width, depth, 0.25, "timber");
        box("upper-room", 0, -front + roomDepth / 2, deck, width, roomDepth, upperH, "plaster");
        posts(front - 0.34, deck, upperH, 0.32, 0.25);
        box("balcony-lintel", 0, front - 0.50, deck + upperH - 0.33, width - 0.38, 0.38, 0.31, "timber");
        // Rail has solid foot and handrails but remains visually open between them.
        const railZ = front - 0.17;
        function rail(x: number, z: number, w: number, d: number) {
            for (const y of [0.12, 0.86]) box("balcony-rail", x, z, deck + y, w, d, 0.105, "timber");
        }
        rail(0, railZ, width - 0.3, 0.12);
        for (const sign of [-1, 1]) {
            const x = sign * (width / 2 - 0.15);
            rail(x, front - 1.19, 0.12, 2.15);
            for (const z of [railZ - 0.64, railZ - 1.28, railZ - 1.92]) {
                box("balcony-baluster", x, z, deck + 0.19, 0.085, 0.085, 0.70, "timber");
            }
        }
        for (let i = 0; i <= 12; i++) {
            const x = (width - 0.3) * (i / 12 - 0.5);
            box("balcony-baluster", x, railZ, deck + 0.19, 0.085, 0.085, 0.70, "timber");
        }
        cloth("balcony-curtain", -width * 0.29, front - 0.65, deck + upperH - 0.08, 1.62, 1.54, "red");
        cloth("balcony-curtain", width * 0.26, front - 0.65, deck + upperH - 0.08, 1.18, 1.31, "teal");
        cover(0, deck + upperH, width + 1.42, depth + 1.78, rise, "hipgable");
    } else {
        const backDepth = depth * (kind === "teaHall" ? 0.42 : 0.57);
        box("rear-room", 0, -front + backDepth / 2, floorY, width, backDepth, height, "earth");
        const openDepth = depth - backDepth;
        for (let i = 1; i < bays && kind === "rowShops"; i++) {
            box("shop-divider", (width - 0.64) * (i / bays - 0.5), front - openDepth * 0.62, floorY, 0.17, openDepth * 0.76, height, "plaster");
        }
        cover(0, floorY + height, width + 0.85, depth + 1.14, rise);
        if (kind === "wineShop") {
            const x = width * 0.31, z = front + 0.34, top = floorY + height - 0.26;
            box("wine-flag-bracket", x, front + 0.01, top - 0.025, 0.08, 0.74, 0.08, "timber");
            cloth("wine-flag", x, z, top, 0.90, 1.30, "teal");
        } else if (kind === "textileShop") {
            cloth("textile-display", -width * 0.32, front - 0.43, floorY + height - 0.23, 1.36, 1.61, "red");
            cloth("textile-display", -width * 0.17, front - 0.43, floorY + height - 0.23, 1.10, 1.34, "indigo");
            cloth("textile-display", width * 0.31, front - 0.43, floorY + height - 0.23, 1.42, 1.44, "ochre");
        } else if (kind === "teaHall") {
            for (const x of [-width * 0.26, width * 0.26]) {
                box("tea-table", x, front - 1.65, floorY, 1.05, 0.75, 0.38, "timber");
                box("seat-mat", x, front - 0.86, floorY, 0.90, 0.50, 0.05, "plaster");
            }
        }
    }
    const frontEdge = Math.max(front, ...roofs.map(({ z, spec }) => z + planRoof(spec).footprint.depth / 2));
    const backEdge = Math.max(front, ...roofs.map(({ z, spec }) => planRoof(spec).footprint.depth / 2 - z));
    return { volumes, roofs, cloths, bounds: { width: Math.max(width, ...roofs.map(({ spec }) => planRoof(spec).footprint.width)), front: frontEdge, back: backEdge } };
}

const material = (color: string, map: THREE.Texture | null = null) => new THREE.MeshStandardMaterial({ color, map, roughness: 0.91 });
const base = material("#9b968c");
const cube = new THREE.BoxGeometry();
const fabric = new THREE.PlaneGeometry(1, 1, 3, 1).translate(0, -0.5, 0);
const fold = fabric.getAttribute("position");
for (let i = 0; i < fold.count; i++) {
    if (fold.getY(i) < -0.5) fold.setXYZ(i, fold.getX(i) * 0.89, -1 + (i % 2) * 0.09, (i % 2 ? -1 : 1) * 0.085);
}
fabric.computeVertexNormals();
const fabricMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, side: THREE.DoubleSide });
const fabricColors = { teal: "#3d7973", indigo: "#464f77", red: "#aa4540", ochre: "#c38a3f" };

function palette(earth: string, plaster: string, timber: string, tile: string, tileEdge: string, soffit: string) {
    return {
        finishes: { base, earth: material(earth), plaster: material(plaster), timber: material(timber) },
        edge: material(tileEdge),
        soffit: material(soffit),
        plainTile: material(tile),
        mappedTiles: new WeakMap<THREE.Texture, THREE.MeshStandardMaterial>(),
    };
}

// Display finishes only: matte clay, earth/lime surfaces and wood, not excavated paint samples.
const shops = palette("#c7976f", "#d6b994", "#873b31", "#786f65", "#5d534b", "#684a3a");
const market = palette("#b89868", "#c7ab80", "#9a703e", "#696a59", "#535347", "#6c5436");
const music = palette("#c29168", "#d2ac7b", "#9e4e3b", "#566763", "#465450", "#744c3c");

export function buildCommerce(kind: CommerceKind, tileMap: THREE.Texture | null = null) {
    const { volumes, roofs, cloths } = planCommerce(kind);
    const { finishes, edge, soffit, plainTile, mappedTiles } = kind === "musicHouse" || kind === "musicCourt" ? music : kind === "marketShed" ? market : shops;
    let tiles = plainTile;
    if (tileMap) {
        const cached = mappedTiles.get(tileMap);
        tiles = cached ?? material(`#${plainTile.color.getHexString()}`, tileMap);
        if (!cached) mappedTiles.set(tileMap, tiles);
    }
    const building = new THREE.Group();
    building.name = COMMERCE_PRESETS[kind].label;
    const sets = new Map<string, Volume[]>();
    for (const volume of volumes) {
        const key = `${volume.name}:${volume.finish}`;
        const set = sets.get(key);
        if (set) set.push(volume);
        else sets.set(key, [volume]);
    }
    for (const set of sets.values()) {
        const { name, finish } = set[0];
        const batch = new THREE.InstancedMesh(cube, finishes[finish], set.length);
        batch.name = name;
        batch.castShadow = batch.receiveShadow = true;
        const transform = new THREE.Matrix4();
        for (const [i, { x, z, bottom, width, depth, height }] of set.entries()) {
            transform.makeScale(width, height, depth).setPosition(x, bottom + height / 2, z);
            batch.setMatrixAt(i, transform);
        }
        batch.instanceMatrix.needsUpdate = true;
        building.add(batch);
    }
    if (cloths.length) {
        const batch = new THREE.InstancedMesh(fabric, fabricMaterial, cloths.length);
        batch.name = "textiles";
        batch.receiveShadow = true;
        const transform = new THREE.Matrix4();
        for (const [i, cloth] of cloths.entries()) {
            transform.makeScale(cloth.width, cloth.height, 1).setPosition(cloth.x, cloth.top, cloth.z);
            batch.setMatrixAt(i, transform);
            batch.setColorAt(i, new THREE.Color(fabricColors[cloth.color]));
        }
        building.add(batch);
    }
    for (const { z, seat, spec } of roofs) {
        const { surface, underside, trim, ridge } = getRoofParts(spec);
        for (const [name, geometry, finish] of [
            ["roof-surface", surface, tiles], ["roof-underside", underside, soffit],
            ["roof-trim", trim, edge], ["roof-ridge", ridge, edge],
        ] as const) {
            if (!geometry) continue;
            const part = new THREE.Mesh(geometry, finish);
            part.name = name;
            part.position.set(0, seat - (planRoof(spec).mountingY ?? 0) - 0.005, z);
            part.castShadow = part.receiveShadow = true;
            building.add(part);
        }
    }
    return building;
}
