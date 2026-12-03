import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial } from "three";
import { getWallGeometry, type WallSpec } from "./wall-factory.ts";
import { buildBrickJointLines } from "./wall-finishes.ts";

const matte = (color: string) => new MeshStandardMaterial({ color, roughness: 0.97 });
const bonds = {
    adobe: { label: "土坯墙", unit: matte("#b18e66"), joint: matte("#947456"), length: 0.57, course: 0.21, seam: 0.016 },
    brick: { label: "整砌砖墙", unit: matte("#79736a"), length: 0.34, course: 0.10 },
};
const cube = new BoxGeometry();

// Like getWallGeometry, both wall types extend towards -Z.
export function buildMasonryWall(kind: keyof typeof bonds, spec: WallSpec) {
    const bond = bonds[kind];
    const { width, height, thickness } = spec;
    const wall = new Group();
    wall.name = bond.label;
    const count = Math.max(1, Math.round(width / bond.length));
    const rows = Math.max(1, Math.round(height / bond.course));
    if (kind === "brick") {
        const body = new Mesh(getWallGeometry(spec), bond.unit);
        body.name = "整砌砖墙墙身";
        body.castShadow = body.receiveShadow = true;
        const front = buildBrickJointLines(width, height, count, rows);
        const back = front.clone();
        const offset = Math.min(0.001, thickness * 0.01);
        front.position.z = offset;
        back.position.z = -thickness - offset;
        wall.add(body, front, back);
        return wall;
    }

    // Mortar fills the joints, recessed slightly on all exposed faces.
    const { seam: gap, joint } = bonds.adobe;
    const inset = Math.min(gap / 2, width / 8, height / 8, thickness / 8);
    const mortar = new Mesh(getWallGeometry({ width: width - 2 * inset, height: height - 2 * inset, thickness: thickness - 2 * inset }), joint);
    mortar.name = "砌缝";
    mortar.position.set(0, inset, -inset);
    mortar.castShadow = mortar.receiveShadow = true;
    wall.add(mortar);

    const unit = width / count;
    const course = height / rows;
    const seam = Math.min(gap, unit / 4, course / 4);
    const units = new InstancedMesh(cube, bond.unit, count * rows + Math.floor(rows / 2));
    units.name = "全厚错缝砌体";
    const matrix = new Matrix4();
    let index = 0;
    for (let row = 0; row < rows; row++) {
        const shift = (row % 2) / 2;
        const bottom = row * course + (row === 0 ? 0 : seam / 2);
        const top = (row + 1) * course - (row === rows - 1 ? 0 : seam / 2);
        for (let column = 0; column < count + shift; column++) {
            const left = column === 0 ? 0 : (column - shift) * unit + seam / 2;
            const right = column + 1 >= count + shift ? width : (column + 1 - shift) * unit - seam / 2;
            matrix.makeScale(right - left, top - bottom, thickness).setPosition((left + right - width) / 2, (bottom + top) / 2, -thickness / 2);
            units.setMatrixAt(index++, matrix);
        }
    }
    units.instanceMatrix.needsUpdate = true;
    units.castShadow = units.receiveShadow = true;
    wall.add(units);
    return wall;
}
