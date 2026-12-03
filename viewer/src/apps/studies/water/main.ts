import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildWaterBody, WATER_BODIES, WATER_BODY_KINDS, type WaterBodyKind } from "../../../world/factories/water-body-factory.ts";

const tileMaterial = new THREE.MeshStandardMaterial({ color: "#a6a57c", roughness: 1 });

function sample(kind: WaterBodyKind) {
    const { group, plan } = buildWaterBody({ kind });
    const triangles = group.children.reduce((sum, mesh) => sum + (mesh as THREE.Mesh).geometry.index!.count / 3, 0);
    const w = plan.width / 2 + 1.6, d = plan.depth / 2 + 1.6;
    const tile = new THREE.Shape([
        new THREE.Vector2(-w, -d), new THREE.Vector2(w, -d), new THREE.Vector2(w, d), new THREE.Vector2(-w, d),
    ]);
    const cutout = new THREE.Path(plan.footprint.map(([x, z]) => new THREE.Vector2(x, -z)));
    cutout.closePath();
    tile.holes.push(cutout);
    const geometry = new THREE.ExtrudeGeometry(tile, { depth: 0.65, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, -0.65, 0);
    // The display tile shows the actual terrain cutout; it is not part of the factory.
    group.add(new THREE.Mesh(geometry, tileMaterial));
    return { kind, group, plan, triangles };
}

export function mountWaterPreview(root: HTMLElement) {
    const canvas = root.querySelector("canvas")!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e8dfcb");
    const sky = new THREE.HemisphereLight("#fff5df", "#aca390", 2.1);
    const sun = new THREE.DirectionalLight("#fff2dd", 1.35);
    sun.position.set(-24, 33, 15);
    const display = new THREE.Group();
    scene.add(sky, sun, display);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minZoom = 0.62;
    controls.maxZoom = 3.4;
    controls.maxPolarAngle = Math.PI * 0.49;
    const samples = WATER_BODY_KINDS.map(sample);
    let selected: WaterBodyKind | "" = "";
    let angle = "oblique";
    let lastWidth = 0, lastHeight = 0;
    const options = root.querySelector("#water-options")!;
    for (const { kind } of samples) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.water = kind;
        button.setAttribute("aria-pressed", "false");
        button.textContent = WATER_BODIES[kind].name;
        options.append(button);
    }
    const buttons = options.querySelectorAll<HTMLButtonElement>("[data-water]");
    const angles = root.querySelectorAll<HTMLButtonElement>("[data-water-angle]");
    const caption = root.querySelector("#water-caption")!;
    const draw = () => {
        if (canvas.clientWidth && canvas.clientHeight) renderer.render(scene, camera);
    };

    function frame() {
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        lastWidth = width;
        lastHeight = height;
        const aspect = width / height;
        renderer.setSize(width, height, false);
        display.clear();
        const visible = samples.filter(({ kind }) => !selected || selected === kind);
        const columns = selected ? 1 : aspect < 1.15 ? 2 : 3;
        const rows = Array.from({ length: Math.ceil(visible.length / columns) }, (_, i) => {
            const items = visible.slice(i * columns, (i + 1) * columns);
            return { items, depth: Math.max(...items.map(({ plan }) => plan.depth)) + 3.2 };
        });
        const gap = 3.5;
        let z = -(rows.reduce((sum, { depth }) => sum + depth, 0) + gap * (rows.length - 1)) / 2;
        for (const { items, depth } of rows) {
            let x = -(items.reduce((sum, { plan }) => sum + plan.width + 3.2, 0) + gap * (items.length - 1)) / 2;
            for (const { group, plan } of items) {
                const tileWidth = plan.width + 3.2;
                group.position.set(x + tileWidth / 2, 0, z + depth / 2);
                x += tileWidth + gap;
                display.add(group);
            }
            z += depth + gap;
        }
        const direction = new THREE.Vector3(...(angle === "plan" ? [0, 1, 0.001] as const : [0.18, 1, 0.91] as const)).normalize();
        const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
        const up = new THREE.Vector3().crossVectors(direction, right);
        const box = new THREE.Box3().setFromObject(display);
        const center = box.getCenter(new THREE.Vector3());
        let extent = 1;
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
            const v = new THREE.Vector3(x, y, z).sub(center);
            extent = Math.max(extent, Math.abs(v.dot(up)), Math.abs(v.dot(right)) / aspect);
        }
        extent *= 1.12;
        camera.left = -extent * aspect;
        camera.right = extent * aspect;
        camera.top = extent;
        camera.bottom = -extent;
        camera.zoom = 1;
        camera.position.copy(center).addScaledVector(direction, 125);
        camera.updateProjectionMatrix();
        controls.target.copy(center);
        controls.update();
        draw();
    }

    function show() {
        const active = samples.find(({ kind }) => kind === selected);
        for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.water === selected));
        for (const button of angles) button.setAttribute("aria-pressed", String(button.dataset.waterAngle === angle));
        caption.textContent = active
            ? `${WATER_BODIES[active.kind].note} 岸地占地 ${active.plan.width} × ${active.plan.depth} 米 · 水面低于岸地 ${active.plan.drop} 米 · ${active.triangles} 个三角形（不含展示底座）。`
            : `${samples.length} 种湖池按按钮顺序同尺度排列。点选任一种近看，或用「看岸线」比较俯视轮廓。`;
        frame();
    }
    // Reading order is unchanged on narrow screens even when the number of columns changes.
    for (const button of buttons) button.addEventListener("click", () => {
        selected = button.dataset.water as typeof selected;
        show();
    });
    for (const button of angles) button.addEventListener("click", () => {
        angle = button.dataset.waterAngle!;
        show();
    });
    controls.addEventListener("change", draw);
    new ResizeObserver(() => {
        if (canvas.clientWidth !== lastWidth || canvas.clientHeight !== lastHeight) frame();
    }).observe(canvas);
    show();
}
