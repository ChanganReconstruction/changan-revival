import { Mesh, MeshStandardMaterial } from "three";
import { buildLinearWall, type LinearWallSection, type WallStation } from "./linear-wall.ts";

// Anren Ward's excavated foundation was 2.85 m wide. The above-ground profile is a study assumption.
const studySection: LinearWallSection = {
    height: 3.25, exteriorBase: 1.425, interiorBase: 1.425, exteriorTop: 1.12, interiorTop: 1.12,
};
const earth = new MeshStandardMaterial({ color: "#ac8962", roughness: 0.98 });

// Each run is independent. Leave a break between runs wherever a gate will be placed.
export function buildWardWall(line: readonly WallStation[], section = studySection) {
    const wall = new Mesh(buildLinearWall(line, section), earth);
    wall.name = "素夯坊墙";
    wall.castShadow = wall.receiveShadow = true;
    return wall;
}
