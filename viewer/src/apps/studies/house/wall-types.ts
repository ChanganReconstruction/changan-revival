import { Box3, Group, Mesh, MeshStandardMaterial } from "three";
import { buildLinearWall } from "../../../world/architecture/components/linear-wall.ts";
import { buildMasonryWall } from "../../../world/architecture/components/masonry-wall.ts";
import { buildPlasteredWall } from "../../../world/architecture/components/plastered-wall.ts";
import { buildTimberFence } from "../../../world/architecture/components/timber-fence.ts";
import { buildWardWall } from "../../../world/architecture/components/ward-wall.ts";
import { getWallGeometry } from "../../../world/architecture/components/wall-factory.ts";
import { buildBrickFacing, buildRedWallSkirt } from "../../../world/architecture/components/wall-finishes.ts";
import { buildWardHallGate, planWardHallGate } from "../../../world/architecture/prototypes/enclosure-gates.ts";
import { buildWalledGallery } from "../../../world/architecture/prototypes/walled-gallery.ts";

const earth = new MeshStandardMaterial({ color: "#ab8a62", roughness: 0.95 });

export function buildWallTypeSamples(tileMaterial: MeshStandardMaterial) {
    const wardWall = new Group();
    const { left, right, z } = planWardHallGate().joins;
    wardWall.add(
        buildWardWall([{ x: -13, z, base: 0 }, { x: left, z, base: 0 }]),
        buildWardWall([{ x: right, z, base: 0 }, { x: 13, z, base: 0 }, { x: 13, z: z - 7.5, base: 0 }]),
        buildWardHallGate({}, tileMaterial),
    );
    const brickFacingWall = new Group();
    const height = 3.1, base = 0.9, top = 0.63;
    const pier = new Mesh(buildLinearWall([{ x: -2.8, z: 0, base: 0 }, { x: 2.8, z: 0, base: 0 }], {
        height, exteriorBase: base, exteriorTop: top, interiorBase: base, interiorTop: top,
    }), earth);
    const facing = buildBrickFacing(3.1, 1.12, 0.055, (top - base) / height);
    facing.position.set(-2.8, 0, base);
    pier.castShadow = pier.receiveShadow = true;
    brickFacingWall.add(pier, facing);

    const redSkirtWall = new Group();
    const panel = new Mesh(getWallGeometry({ width: 7.5, height: 3.4, thickness: 0.8 }), earth);
    panel.castShadow = panel.receiveShadow = true;
    const skirt = buildRedWallSkirt(7.1, 1.05);
    skirt.position.z = 0.003;
    redSkirtWall.add(panel, skirt);
    return {
        wardWall,
        plasterWall: buildPlasteredWall({ width: 7.5, height: 3.4, thickness: 0.75 }),
        brickFacingWall,
        galleryWall: buildWalledGallery({ width: 11, depth: 2.8 }, tileMaterial),
        adobeWall: buildMasonryWall("adobe", { width: 7.5, height: 2.9, thickness: 0.52 }),
        masonryWall: buildMasonryWall("brick", { width: 7.5, height: 3.4, thickness: 0.54 }),
        redSkirtWall,
        timberFence: buildTimberFence(9, 1.8, 5),
    };
}

export function wallTypeRow(samples: Group[]) {
    return samples.map((model) => {
        const bounds = new Box3().setFromObject(model);
        return { model, width: bounds.max.x - bounds.min.x, front: bounds.max.z };
    });
}
