import { BufferGeometry, Float32BufferAttribute } from "three";

export type WallStation = { x: number; z: number; base: number };
export type LinearWallSection = {
    height: number;
    exteriorBase: number;
    exteriorTop: number;
    interiorBase: number;
    interiorTop: number;
};

// Metres. The exterior is to the left of the directed wall line in X/Z coordinates.
// The caller supplies a non-self-intersecting line and splits it at gates.
export function buildLinearWall(line: readonly WallStation[], section: LinearWallSection): BufferGeometry {
    const { height, exteriorBase, exteriorTop, interiorBase, interiorTop } = section;
    if (
        ![height, exteriorBase, exteriorTop, interiorBase, interiorTop].every((value) => Number.isFinite(value) && value > 0) ||
        exteriorTop > exteriorBase || interiorTop > interiorBase || line.length < 2 ||
        !line.every(({ x, z, base }) => [x, z, base].every(Number.isFinite))
    ) {
        throw new RangeError("Invalid wall section or line");
    }
    const normals = line.slice(1).map((end, i) => {
        const start = line[i];
        const dx = end.x - start.x, dz = end.z - start.z;
        const length = Math.hypot(dx, dz);
        if (length === 0) throw new RangeError("Wall stations must not repeat");
        return { x: -dz / length, z: dx / length };
    });
    type Point = [number, number, number];
    const rings = line.map(({ x, z, base }, i) => {
        const a = normals[i - 1] ?? normals[0];
        const b = normals[i] ?? normals[normals.length - 1];
        const scale = 1 + a.x * b.x + a.z * b.z;
        if (scale < 1 - 1e-9) throw new RangeError("Wall turns must not exceed 90 degrees");
        const at = (offset: number, y: number): Point => [x + offset * (a.x + b.x) / scale, y, z + offset * (a.z + b.z) / scale];
        return [at(exteriorBase, base), at(exteriorTop, base + height), at(-interiorTop, base + height), at(-interiorBase, base)];
    });
    const positions: number[] = [];
    const quad = (a: Point, b: Point, c: Point, d: Point) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < normals.length; i++) {
        const a = rings[i], b = rings[i + 1], n = normals[i];
        for (let j = 0; j < 4; j++) {
            if ((b[j][0] - a[j][0]) * n.z - (b[j][2] - a[j][2]) * n.x <= 0) {
                throw new RangeError("Wall segment is too short for its corner offsets");
            }
            const k = (j + 1) % 4;
            quad(a[j], b[j], b[k], a[k]);
        }
    }
    quad(rings[0][0], rings[0][1], rings[0][2], rings[0][3]);
    const end = rings[rings.length - 1];
    quad(end[3], end[2], end[1], end[0]);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
}
