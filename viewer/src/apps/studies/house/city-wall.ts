import * as THREE from "three";
import { buildStraightCityRampart } from "../../../world/architecture/components/city-rampart.ts";
import { buildLinearWall } from "../../../world/architecture/components/linear-wall.ts";

const section = { height: 7, exteriorBase: 5.5, exteriorTop: 3.4, interiorBase: 4.5, interiorTop: 3.2 };
export const LONG_WALL_LENGTH = 144;

type EarthPoint = [number, number, number];

// Sections run along +X, and the points in each section run from -Z to +Z.
function rampGeometry(rows: readonly EarthPoint[][]) {
    const positions: number[] = [];
    for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1], b = rows[i];
        for (let j = 1; j < a.length; j++) {
            positions.push(...a[j - 1], ...a[j], ...b[j], ...a[j - 1], ...b[j], ...b[j - 1]);
        }
    }
    const [a, b, c, d] = rows[rows.length - 1];
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
}

export function buildLongCityWallStudy() {
    const group = new THREE.Group();
    const base = -0.06;
    const top = base + section.height;
    const soil = new THREE.MeshStandardMaterial({ color: "#ab8a62", roughness: 1 });
    const wall = buildStraightCityRampart(LONG_WALL_LENGTH, section, soil);
    wall.position.y = base;
    group.add(wall);

    // Parallel to the inner face; the top landing meets the wall walk at the same height.
    const rampRow = (x: number, y: number): EarthPoint[] => [
        [x, -0.04, -7.25 - Math.max(0.05, y * 0.5)], [x, y, -7.25],
        [x, y, -section.interiorTop], [x, -0.04, -2.8],
    ];
    const ramp = new THREE.Mesh(rampGeometry([rampRow(-43, -0.01), rampRow(-1, top), rampRow(4, top)]), soil);
    ramp.name = "城内登城坡道";
    ramp.castShadow = ramp.receiveShadow = true;
    group.add(ramp);
    return group;
}

// A sample junction, not a surveyed section or a reconstruction of a named gate.
export function buildCityWallStudy() {
    const group = new THREE.Group();
    const grade = (z: number) => 0.025 * (7 - z);
    const soil = new THREE.MeshStandardMaterial({ color: "#ab8a62", roughness: 1 });
    const pier = new THREE.MeshStandardMaterial({ color: "#9a7856", roughness: 1 });
    function add(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, castShadow = true) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }
    function ground(width: number, depth: number, offset: number) {
        const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
        const points = geometry.getAttribute("position");
        for (let i = 0; i < points.count; i++) points.setY(i, grade(points.getZ(i)) + offset);
        geometry.computeVertexNormals();
        return geometry;
    }
    add("场地", ground(180, 160, 0), new THREE.MeshStandardMaterial({ color: "#c2b59c", roughness: 1 }), false);
    add("门道地面", ground(4.6, 45, 0.012), new THREE.MeshStandardMaterial({ color: "#a89a82", roughness: 1 }), false);
    // Slight embedment keeps the battered foot seated across the sloping ground.
    const station = (x: number, z: number) => ({ x, z, base: grade(z) - 0.24 });
    add("直墙", buildLinearWall([station(-27, 7), station(-5, 7)], section), soil);
    add("转角墙", buildLinearWall([station(5, 7), station(24, 7), station(24, -17)], section), soil);
    const jamb = { height: 7.5, exteriorBase: 5.8, exteriorTop: 4.1, interiorBase: 4.8, interiorTop: 3.7 };
    // Overlap the bearing ends slightly so there is no slit at the change of section.
    add("左门墩", buildLinearWall([station(-5.06, 7), station(-2.3, 7)], jamb), pier);
    add("右门墩", buildLinearWall([station(2.3, 7), station(5.06, 7)], jamb), pier);
    add("门道上横墙", new THREE.BoxGeometry(4.72, 1.2, 7.8), pier).position.set(0, 5.7, 7.2);
    return group;
}
