import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { WALL_COLORS } from "../../../render/wall-palette.ts";
import { getPlinthGeometry, PLINTH_COLOR, plinthTone } from "../../../world/architecture/components/plinth-factory.ts";
import { getRoofAssembly, planRoof } from "../../../world/architecture/components/roof-factory.ts";
import { getWallGeometry } from "../../../world/architecture/components/wall-factory.ts";

export const HOUSE_WALL_COLORS = WALL_COLORS.house;
const housePlinth = { type: "low", width: 8.94, depth: 5.96, height: 0.36 } as const;
const houseRoof = { type: "gable", eaves: "single", width: 9.38, depth: 6.86, rise: 1.79 } as const;
const eaveY = 3.33;

export function makeTilePattern() {
    // One band across a tile channel, repeated along the ridge and stretched down the slope.
    const shades = [236, 236, 236, 236, 236, 236, 236, 242, 255, 217, 176, 210, 232, 236, 236, 236];
    const pixels = new Uint8Array(shades.length * 4);
    for (const [x, shade] of shades.entries()) {
        pixels.set([shade, shade, shade, 255], x * 4);
    }
    const map = new THREE.DataTexture(pixels, shades.length, 1);
    map.wrapS = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.anisotropy = 4;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
}

// A visual study, not surveyed dimensions. Metres; the entrance faces +Z.
export function buildHouseStudy(detail: "city" | "study" = "city"): THREE.Group {
    const city = detail === "city";
    const house = new THREE.Group();
    house.name = "三开间民房 · 视觉样板";
    const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.91 });
    const clay = mat(HOUSE_WALL_COLORS[0]);
    clay.name = "wall";
    const plinth = mat(PLINTH_COLOR);
    plinth.name = "plinth";
    const wood = mat("#6a4a32");
    const recess = mat("#584536");
    const tile = mat("#626563");
    tile.name = "roof";
    if (city) tile.map = makeTilePattern();
    const tileRib = mat("#626563");
    tileRib.name = "tile-rib";
    const edge = mat("#5c5f5d");
    edge.name = "roof";
    function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
        const part = new THREE.Mesh(geometry, material);
        part.castShadow = true;
        part.receiveShadow = true;
        house.add(part);
        return part;
    }
    const unit = new THREE.BoxGeometry();
    function box(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
        const part = mesh(unit, material);
        part.position.set(x, y, z);
        part.scale.set(w, h, d);
        return part;
    }
    function wall(x: number, base: number, z: number, width: number, height: number, thickness: number) {
        // The merge pass disposes temporary inputs; keep cached wall segments intact.
        mesh(getWallGeometry({ width, height, thickness }).clone(), clay).position.set(x, base, z + thickness / 2);
    }
    const ground = housePlinth.height;
    const wallTop = 3.32;
    const front = 1.88;
    const rear = -2.4;
    const half = 4.15;
    if (!city) {
        mesh(getPlinthGeometry({ ...housePlinth, detail: "trimmed" }).clone(), plinth).position.z = 0.19;
        box(plinth, 0, 0.39, 1.97, 1.4, 0.06, 0.38);
    }
    const wallH = wallTop - ground;
    // The light model's back is one plaster surface, tucked under the rear roof slope.
    const rearTop = city ? 3.67 : wallTop;
    wall(0, ground, rear, 8.3, rearTop - ground, 0.26);
    for (const side of [-1, 1]) {
        const part = mesh(getWallGeometry({ width: front - rear, height: wallH, thickness: 0.24 }).clone(), clay);
        part.position.set(side * half, ground, (front + rear) / 2);
        part.rotation.y = side * Math.PI / 2;
    }
    function frontWall(left: number, right: number, low: number, high: number) {
        wall((left + right) / 2, low, front, right - left, high - low, 0.27);
    }
    // Recessed solid panels retain a shadow line without showing interior or glazing.
    const openings = [[-3.25, -1.97, 1.39, 2.35], [-0.72, 0.72, ground, 2.55], [1.97, 3.25, 1.39, 2.35]];
    const posts = [-4.02, -1.47, 1.47, 4.02];
    if (city) {
        frontWall(-half, half, ground, wallTop);
    } else {
        let left = -half;
        for (const [a, b, lo, hi] of openings) {
            frontWall(left, a, ground, wallTop);
            frontWall(a, b, hi, wallTop);
            if (lo > ground) frontWall(a, b, ground, lo);
            left = b;
            box(recess, (a + b) / 2, (lo + hi) / 2, front, b - a + 0.04, hi - lo + 0.02, 0.08);
            for (const x of [a, b]) box(clay, x, (lo + hi) / 2, front + 0.042, 0.01, hi - lo, 0.183);
            for (const y of [lo, hi]) box(clay, (a + b) / 2, y, front + 0.042, b - a, 0.01, 0.183);
        }
        frontWall(left, half, ground, wallTop);
        for (const x of posts) {
            box(plinth, x, 0.419, 2.61, 0.36, 0.118, 0.36);
            box(wood, x, 1.877, 2.61, 0.22, 2.80, 0.22);
        }
        box(wood, 0, 3.225, 2.61, 8.68, 0.2, 0.24);
    }
    if (!city) box(wood, 0, 3.238, rear, 8.64, 0.17, 0.24);
    wall(0, 3.58 - 0.53 / 2, front - 0.015, 8.08, 0.53, 0.21);
    if (!city) wall(0, 3.46 - 0.29 / 2, rear + 0.01, 8.08, 0.29, 0.21);

    const slope = planRoof(houseRoof).profile.map(([z, y]) => [z, y + eaveY] as const);
    const roofHalf = houseRoof.width / 2;
    function plane(points: number[][], material: THREE.Material) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
        geometry.computeVertexNormals();
        mesh(geometry, material);
    }
    function rail(material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, w: number, d: number) {
        const delta = b.clone().sub(a);
        const center = a.clone().addScaledVector(delta, 0.5);
        const part = box(material, center.x, center.y, center.z, w, delta.length(), d);
        part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    }
    if (city) {
        const [{ parts: { surface, underside, trim, ridge } }] = getRoofAssembly(houseRoof);
        // The local material merge owns its inputs; don't dispose the shared factory parts.
        mesh(surface.clone(), tile).position.y = eaveY;
        mesh(underside.clone(), wood).position.y = eaveY;
        mesh(trim.clone(), edge).position.y = eaveY;
        if (ridge) mesh(ridge.clone(), edge).position.y = eaveY;
    } else {
        for (const side of [-1, 1]) {
            for (let i = 1; i < slope.length; i++) {
                const [a, ya] = slope[i - 1];
                const [b, yb] = slope[i];
                const p = [-roofHalf, ya, side * a], q = [roofHalf, ya, side * a];
                const r = [roofHalf, yb, side * b], s = [-roofHalf, yb, side * b];
                plane(side === 1 ? [p, s, r, p, r, q] : [p, q, r, p, r, s], tile);
                const below = ([x, y, z]: number[]) => [x, y - 0.10, z];
                plane((side === 1 ? [p, q, r, p, r, s] : [p, s, r, p, r, q]).map(below), wood);
                for (const x of [-roofHalf, roofHalf]) {
                    rail(edge, new THREE.Vector3(x, ya - 0.035, side * a), new THREE.Vector3(x, yb - 0.035, side * b), 0.095, 0.13);
                }
                // Low, same-color tile ribs are legible only up close.
                for (let j = -17; j <= 17; j++) {
                    const x = j * 0.26;
                    rail(tileRib, new THREE.Vector3(x, ya + 0.009, side * a), new THREE.Vector3(x, yb + 0.009, side * b), 0.032, 0.033);
                }
            }
            box(edge, 0, 3.284, 3.43 * side, 9.43, 0.116, 0.125);
            // Rafter ends give the long eave an underside without adding decoration.
            for (let j = -11; j <= 11; j++) {
                const x = j * 0.395;
                rail(wood, new THREE.Vector3(x, 3.49, 2.59 * side), new THREE.Vector3(x, 3.215, 3.37 * side), 0.081, 0.092);
            }
        }
        box(edge, 0, 5.16, 0, 9.43, 0.13, 0.18);
    }
    for (const side of [-1, 1]) {
        const x = side * half;
        for (const facing of [-1, 1]) {
            const z = facing === 1 ? front : -rear + (city ? 0.13 : 0);
            // Clip the end wall to the piecewise roof pitch.
            const [a, ya] = slope[1], [b, yb] = slope[2], [c, yc] = slope[3];
            const yAtEdge = z <= b ? ya + (yb - ya) * (z - a) / (b - a) : yb + (yc - yb) * (z - b) / (c - b);
            const profile = [[x, slope[0][1] - 0.12, 0], [x, ya - 0.12, facing * a]];
            if (z > b) profile.push([x, yb - 0.12, facing * b]);
            profile.push([x, yAtEdge - 0.12, facing * z]);
            for (let i = 1; i < profile.length; i++) {
                const a = profile[i - 1], b = profile[i];
                const sill = city ? wallTop : wallTop - 0.004;
                const c = [x, sill, b[2]], d = [x, sill, a[2]];
                plane(side === facing ? [a, b, c, a, c, d] : [a, c, b, a, d, c], clay);
            }
        }
    }
    const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const part of house.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
        part.updateMatrix();
        const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
        if (!city || part.material !== tile) geometry.deleteAttribute("uv");
        geometry.applyMatrix4(part.matrix);
        if (!batches.has(part.material)) batches.set(part.material, []);
        batches.get(part.material)?.push(geometry);
        if (part.geometry !== unit) part.geometry.dispose();
    }
    house.clear();
    unit.dispose();
    for (const [material, parts] of batches) {
        mesh(mergeGeometries(parts), material);
        for (const part of parts) part.dispose();
    }
    if (city) mesh(getPlinthGeometry(housePlinth), plinth).position.z = 0.19;
    return house;
}

// A color test fixture, not a reconstruction or an estimate of households.
export function buildHouseStudyBlock(model: THREE.Group) {
    const block = new THREE.Group();
    const homes = Array.from({ length: 24 }, (_, i) => {
        const court = Math.floor(i / 4);
        const side = court < 3 ? -1 : 1;
        return {
            id: `house-study-${i + 1}`,
            court,
            x: (court % 3 - 1) * 26 + (i % 2 === 0 ? -5.5 : 5.5),
            z: side * (i % 4 < 2 ? 7.8 : 18.6),
            rotation: side === 1 ? Math.PI : 0,
        };
    });
    const wallVariant = [0, 1, 0, 0, 2, 1];
    const roofTone = [1, 0.94, 1.055, 1.025, 0.97, 1];
    const transform = new THREE.Object3D();
    const batches: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
    model.traverse((part) => {
        if (!(part instanceof THREE.Mesh) || part.material.name === "tile-rib") return;
        const batch = new THREE.InstancedMesh(part.geometry, part.material, homes.length);
        part.updateMatrix();
        batch.castShadow = part.castShadow;
        batch.receiveShadow = true;
        for (const [i, home] of homes.entries()) {
            transform.position.set(home.x, 0, home.z);
            transform.rotation.y = home.rotation;
            transform.updateMatrix();
            batch.setMatrixAt(i, transform.matrix.multiply(part.matrix));
        }
        batch.instanceMatrix.needsUpdate = true;
        block.add(batch);
        batches.push(batch);
    });
    function setGroupedColors(grouped: boolean) {
        const color = new THREE.Color();
        const baseWall = new THREE.Color(HOUSE_WALL_COLORS[0]);
        for (const batch of batches) {
            const name = batch.material.name;
            if (name !== "wall" && name !== "roof" && name !== "plinth") continue;
            for (const [i, { id, court }] of homes.entries()) {
                color.setRGB(1, 1, 1);
                if (grouped && name === "wall") {
                    color.set(HOUSE_WALL_COLORS[wallVariant[court]]);
                    color.setRGB(color.r / baseWall.r, color.g / baseWall.g, color.b / baseWall.b);
                } else if (grouped) {
                    color.multiplyScalar(name === "plinth" ? plinthTone(id) : roofTone[court]);
                }
                batch.setColorAt(i, color);
            }
            if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
        }
    }
    setGroupedColors(true);
    return { block, setGroupedColors };
}
