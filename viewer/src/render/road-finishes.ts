import * as THREE from "three";
import { ROAD_UV_METRES } from "../world/factories/road-factory.ts";

export type RoadFinish =
    | { kind: "earth"; color?: THREE.ColorRepresentation }
    | { kind: "grayBrick" };

export function makeRoadSurfaceMaterial(finish: RoadFinish = { kind: "earth" }) {
    if (finish.kind === "earth") {
        return new THREE.MeshStandardMaterial({ color: finish.color ?? "#9e8662", roughness: 1 });
    }

    const pixels = 32;
    const data = new Uint8Array(pixels * pixels * 4);
    for (let y = 0; y < pixels; y++) {
        for (let x = 0; x < pixels; x++) {
            const joint = x === 0 || y === 0;
            const i = (y * pixels + x) * 4;
            const variation = ((x * 13 + y * 19 + x * y * 7) % 7) - 3;
            data.set(joint ? [63, 70, 76, 255] : [83 + variation, 94 + variation, 104 + variation, 255], i);
        }
    }
    const map = new THREE.DataTexture(data, pixels, pixels);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    // A display module, not an excavated brick measurement.
    map.repeat.setScalar(ROAD_UV_METRES / 0.275);
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.96 });
}
