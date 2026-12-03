import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";

const timber = new MeshStandardMaterial({ color: "#78553c", roughness: 0.96 });
const cube = new BoxGeometry();

export function buildTimberFence(width: number, height: number, bays: number) {
    if (![width, height].every((size) => Number.isFinite(size) && size > 0) || !Number.isSafeInteger(bays) || bays < 1) {
        throw new RangeError("Fence dimensions and bay count must be positive");
    }
    const fence = new Group();
    fence.name = "木栅栏";
    const bay = width / bays;
    const post = Math.min(height * 0.095, bay * 0.13);
    function member(name: string, x: number, y: number, z: number, w: number, h: number, d: number) {
        const mesh = new Mesh(cube, timber);
        mesh.name = name;
        mesh.scale.set(w, h, d);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        fence.add(mesh);
    }
    for (let i = 0; i <= bays; i++) {
        member("主立柱", i * bay - width / 2, height / 2, 0, post, height, post);
    }
    for (const level of [0.32, 0.73]) {
        member("横枋", 0, height * level, 0, width, post * 0.55, post * 0.65);
    }
    for (let i = 0; i < bays; i++) {
        for (const station of [0.2, 0.4, 0.6, 0.8]) {
            const x = (i + station) * bay - width / 2;
            member("栅条", x, height * 0.48, post * 0.4, post * 0.47, height * 0.86, post * 0.43);
        }
    }
    return fence;
}
