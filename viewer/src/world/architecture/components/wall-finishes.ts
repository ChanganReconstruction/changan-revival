import { BoxGeometry, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";

const brick = new MeshStandardMaterial({ color: "#78736b", roughness: 0.91 });
const red = new MeshStandardMaterial({ color: "#a0503a", roughness: 0.91 });
const mortarLine = new LineBasicMaterial({ color: "#565249", transparent: true, opacity: 0.38 });

// Centred in X, with the first course at y=0. Horizontal joints are continuous.
export function buildBrickJointLines(width: number, height: number, columns: number, courses: number) {
    const positions: number[] = [];
    const half = width / 2;
    const pitch = width / columns;
    for (let row = 0; row < courses; row++) {
        const bottom = height * row / courses;
        const top = height * (row + 1) / courses;
        if (row > 0) positions.push(-half, bottom, 0, half, bottom, 0);
        for (let column = row % 2 === 0 ? 1 : 0.5; column < columns; column++) {
            const x = column * pitch - half;
            positions.push(x, bottom, 0, x, top, 0);
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const lines = new LineSegments(geometry, mortarLine);
    lines.name = "砖缝线";
    return lines;
}

// Front is +Z. The patch starts at x=0 and follows the wall batter upwards.
export function buildBrickFacing(width: number, height: number, thickness: number, batter: number) {
    const slope = new Matrix4().makeShear(0, 0, 0, batter, 0, 0);
    const geometry = new BoxGeometry(width, height, thickness).translate(width / 2, height / 2, thickness * 0.4);
    geometry.applyMatrix4(slope);
    const patch = new Mesh(geometry, brick);
    patch.name = "门墩局部包砖";
    patch.castShadow = patch.receiveShadow = true;
    const joints = buildBrickJointLines(width, height, Math.max(2, Math.ceil(width / 0.36)), 8);
    joints.geometry.translate(width / 2, 0, thickness * 0.91).applyMatrix4(slope);
    patch.add(joints);
    return patch;
}

export function buildRedWallSkirt(width: number, height: number) {
    const mesh = new Mesh(new PlaneGeometry(width, height), red);
    mesh.name = "门道红色墙裙";
    mesh.receiveShadow = true;
    mesh.position.y = height / 2;
    return mesh;
}
