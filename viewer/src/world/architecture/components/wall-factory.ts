import { type BufferGeometry, BoxGeometry } from "three";

export type WallSpec = {
    width: number;
    height: number;
    thickness: number;
};

const walls = new Map<string, BufferGeometry>();

// Metres: centred along X, base at y=0, exterior at z=0, thickness towards -Z.
// The caller must clone the shared geometry before editing or disposing it.
export function getWallGeometry({ width, height, thickness }: WallSpec): BufferGeometry {
    if (![width, height, thickness].every((size) => Number.isFinite(size) && size > 0)) {
        throw new RangeError("Wall dimensions must be finite and positive");
    }
    const key = `${width}:${height}:${thickness}`;
    let geometry = walls.get(key);
    if (!geometry) {
        geometry = new BoxGeometry(width, height, thickness).translate(0, height / 2, -thickness / 2);
        walls.set(key, geometry);
    }
    return geometry;
}
