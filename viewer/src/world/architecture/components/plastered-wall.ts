import { Group, Mesh, MeshStandardMaterial } from "three";
import { getWallGeometry, type WallSpec } from "./wall-factory.ts";

const earth = new MeshStandardMaterial({ color: "#b2916a", roughness: 0.97 });
const lime = new MeshStandardMaterial({ color: "#ede9df", roughness: 0.94 });

// Thickness specifies the core; the finish adds to the two long faces. The ends are cut faces.
export function buildPlasteredWall(core: WallSpec, coat = 0.025) {
    const wall = new Group();
    wall.name = "白灰殿墙";
    const body = new Mesh(getWallGeometry(core), earth);
    body.name = "夯土墙芯";
    const face = getWallGeometry({ ...core, thickness: coat });
    const outside = new Mesh(face, lime);
    outside.name = "外侧白灰面";
    outside.position.z = coat;
    const inside = new Mesh(face, lime);
    inside.name = "内侧白灰面";
    inside.position.z = -core.thickness;
    for (const mesh of [body, outside, inside]) {
        mesh.castShadow = mesh.receiveShadow = true;
        wall.add(mesh);
    }
    return wall;
}
