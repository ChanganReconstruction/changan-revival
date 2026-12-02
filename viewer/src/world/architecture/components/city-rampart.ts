import { BoxGeometry, Group, InstancedMesh, type Material, Matrix4, Mesh } from "three";
import { buildLinearWall, type LinearWallSection } from "./linear-wall.ts";

// A complete ordinary straight span in local metres, with the exterior on +Z.
export function buildStraightCityRampart(length: number, section: LinearWallSection, material: Material): Group {
    if (!Number.isFinite(length) || length <= 0) throw new RangeError("Wall length must be positive");
    const half = length / 2;
    const wall = new Mesh(buildLinearWall([{ x: -half, z: 0, base: 0 }, { x: half, z: 0, base: 0 }], section), material);
    wall.name = "普通城墙";
    wall.castShadow = wall.receiveShadow = true;

    const crown = new Group();
    crown.name = "外缘垛口";
    const thickness = Math.min(0.65, section.exteriorTop);
    const z = section.exteriorTop - thickness / 2;
    const sillHeight = 0.38;
    const merlonHeight = 0.62;
    const sill = new Mesh(new BoxGeometry(length, sillHeight, thickness), material);
    sill.position.set(0, section.height + sillHeight / 2, z);

    const count = Math.max(1, Math.round(length / 4.5));
    const spacing = length / count;
    const merlons = new InstancedMesh(new BoxGeometry(Math.min(2.35, spacing * 0.65), merlonHeight, thickness), material, count);
    const matrix = new Matrix4();
    for (let i = 0; i < count; i++) {
        merlons.setMatrixAt(i, matrix.makeTranslation(-half + (i + 0.5) * spacing, section.height + sillHeight + merlonHeight / 2, z));
    }
    merlons.instanceMatrix.needsUpdate = true;
    sill.castShadow = sill.receiveShadow = merlons.castShadow = merlons.receiveShadow = true;
    crown.add(sill, merlons);
    const group = new Group();
    group.add(wall, crown);
    return group;
}
