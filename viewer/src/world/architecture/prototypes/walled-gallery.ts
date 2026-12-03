import { Mesh, MeshStandardMaterial } from "three";
import { getWallGeometry } from "../components/wall-factory.ts";
import { buildOpenBuilding, planOpenBuilding } from "./open-buildings.ts";

const earth = new MeshStandardMaterial({ color: "#bcaa8c", roughness: 0.95 });
type Dimensions = Parameters<typeof planOpenBuilding>[1];

// Courtyard and open post row face +Z. The continuous back wall hides the rear posts from outside.
export function buildWalledGallery(dimensions: Dimensions = {}, tileMaterial?: MeshStandardMaterial) {
    const kind = "narrowGallery";
    const gallery = buildOpenBuilding(kind, dimensions, tileMaterial);
    gallery.name = "回廊围合院墙";
    const { platform, posts, clearHeight, postSize } = planOpenBuilding(kind, dimensions);
    const panel = new Mesh(getWallGeometry({ width: platform.width, height: clearHeight, thickness: postSize * 1.15 }), earth);
    panel.name = "廊外侧实墙";
    panel.position.set(0, platform.height, posts[0].z + postSize * 0.15);
    panel.castShadow = panel.receiveShadow = true;
    gallery.add(panel);
    return gallery;
}
