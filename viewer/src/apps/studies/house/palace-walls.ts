import * as THREE from "three";
import { WALL_COLORS } from "../../../render/wall-palette.ts";
import { getPlinthGeometry, PLINTH_COLOR } from "../../../world/architecture/components/plinth-factory.ts";
import { getRoofParts } from "../../../world/architecture/components/roof-factory.ts";
import { getWallGeometry } from "../../../world/architecture/components/wall-factory.ts";

// Display samples, not reconstructions of particular halls.
export function buildPalaceWallStudy() {
    const samples = new THREE.Group();
    const material = (name: string, color: string) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.91 });
    const standard = material("palace-wall", WALL_COLORS.palace.standard);
    const mainFront = material("palace-main-front", WALL_COLORS.palace.mainFront);
    const wood = material("columns", "#805344");
    const tile = material("roof", "#626563");
    const soffit = material("soffit", "#504d44");
    const stone = material("plinth", PLINTH_COLOR);
    const column = new THREE.CylinderGeometry(0.17, 0.2, 1, 10).translate(0, 0.5, 0);
    for (const main of [false, true]) {
        const hall = new THREE.Group();
        hall.name = main ? "主殿" : "配殿";
        hall.position.x = main ? 6.25 : -7.25;
        samples.add(hall);
        const width = main ? 11.6 : 8;
        const depth = main ? 5.4 : 4.5;
        const height = main ? 4.3 : 3.2;
        const base = main ? 1.08 : 0.72;
        const inset = main ? 1.25 : 0.65;
        const thickness = 0.3;
        function add(geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, turn = 0) {
            const mesh = new THREE.Mesh(geometry, mat);
            mesh.position.set(x, y, z);
            mesh.rotation.y = turn;
            mesh.castShadow = mesh.receiveShadow = true;
            hall.add(mesh);
            return mesh;
        }
        const longWall = getWallGeometry({ width, height, thickness });
        const endWall = getWallGeometry({ width: depth - 2 * thickness, height, thickness });
        add(longWall, main ? mainFront : standard, 0, base, depth / 2);
        add(longWall, standard, 0, base, -depth / 2, Math.PI);
        for (const side of [-1, 1]) {
            add(endWall, standard, side * width / 2, base, 0, side * Math.PI / 2);
        }
        const bays = main ? 5 : 3;
        for (let i = 0; i <= bays; i++) {
            add(column, wood, width * (i / bays - 0.5), base, depth / 2 + inset).scale.y = height;
        }
        const plinth = getPlinthGeometry({ type: main ? "terrace" : "faced", width: width + 1.15, depth: depth + 2 * inset + 0.65, height: base });
        add(plinth, stone, 0, 0, 0);
        const roofWidth = width + 2.05;
        const roofDepth = depth + 2 * inset + 1.25;
        const roof = getRoofParts({ type: "hip", width: roofWidth, depth: roofDepth, rise: main ? 2.05 : 1.6 });
        // Close the top at the eaves without extending the walls into the slope.
        const ceiling = new THREE.BoxGeometry(roofWidth - 0.24, 0.08, roofDepth - 0.24);
        add(ceiling, soffit, 0, base + height - 0.04, 0);
        add(roof.surface, tile, 0, base + height, 0);
        add(roof.underside, soffit, 0, base + height, 0);
        add(roof.trim, tile, 0, base + height, 0);
        if (roof.ridge) add(roof.ridge, tile, 0, base + height, 0);
    }
    return samples;
}
