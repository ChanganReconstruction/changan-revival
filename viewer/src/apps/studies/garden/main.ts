import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildGarden, GARDENS, GARDEN_KINDS, type GardenKind } from "../../../world/factories/garden-factory.ts";

export function mountGardenPreview(root: HTMLElement) {
    const canvas = root.querySelector("canvas")!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e8dfcb");
    const light = new THREE.DirectionalLight("#fff1d5", 1.45);
    light.position.set(-22, 30, 15);
    const display = new THREE.Group();
    scene.add(new THREE.HemisphereLight("#fff5e4", "#918775", 1.85), light, display);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 450);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minZoom = 0.62;
    controls.maxZoom = 3.8;

    const options = root.querySelector("#garden-options")!;
    const caption = root.querySelector("#garden-caption")!;
    const samples = GARDEN_KINDS.map((kind) => {
        const sample = buildGarden({ kind });
        let triangles = 0;
        sample.group.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3
                * (object instanceof THREE.InstancedMesh ? object.count : 1);
        });
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.garden = kind;
        button.textContent = `${GARDENS[kind].name} · ${sample.width}×${sample.depth} 米`;
        options.append(button);
        return { ...sample, kind, triangles };
    });
    const choices = options.querySelectorAll<HTMLButtonElement>("[data-garden]");
    const angles = root.querySelectorAll<HTMLButtonElement>("[data-garden-angle]");
    let selected: GardenKind | "" = "";
    let angle = "oblique";
    let lastWidth = 0, lastHeight = 0;

    function draw() {
        if (canvas.clientWidth && canvas.clientHeight) renderer.render(scene, camera);
    }

    function frame() {
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        lastWidth = width;
        lastHeight = height;
        renderer.setSize(width, height, false);
        display.clear();
        const aspect = width / height;
        const shown = selected ? samples.filter(({ kind }) => kind === selected) : samples;
        const columns = selected ? 1 : aspect < 1.15 ? 2 : 3;
        const rows = Array.from({ length: Math.ceil(shown.length / columns) }, (_, i) => shown.slice(i * columns, (i + 1) * columns));
        const gap = 5;
        let z = 0;
        for (const row of rows) {
            const rowDepth = Math.max(...row.map(({ depth }) => depth));
            let x = -(row.reduce((sum, sample) => sum + sample.width, 0) + gap * (row.length - 1)) / 2;
            for (const sample of row) {
                sample.group.position.set(x + sample.width / 2, 0, z + rowDepth / 2);
                display.add(sample.group);
                x += sample.width + gap;
            }
            z += rowDepth + gap;
        }
        const direction = new THREE.Vector3(...(angle === "plan" ? [0, 1, 0.001] as const : [0.26, 0.93, 1] as const)).normalize();
        const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
        const up = new THREE.Vector3().crossVectors(direction, right);
        const box = new THREE.Box3().setFromObject(display);
        const center = box.getCenter(new THREE.Vector3());
        let extent = 1;
        for (const sample of shown) {
            const bounds = new THREE.Box3().setFromObject(sample.group);
            for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
                const v = new THREE.Vector3(x, y, z).sub(center);
                extent = Math.max(extent, Math.abs(v.dot(up)), Math.abs(v.dot(right)) / aspect);
            }
        }
        extent *= 1.1;
        camera.left = -extent * aspect;
        camera.right = extent * aspect;
        camera.top = extent;
        camera.bottom = -extent;
        camera.zoom = 1;
        camera.position.copy(center).addScaledVector(direction, 180);
        camera.updateProjectionMatrix();
        controls.target.copy(center);
        controls.update();
        draw();
    }

    function show() {
        const active = samples.find(({ kind }) => kind === selected);
        for (const button of choices) button.setAttribute("aria-pressed", String(button.dataset.garden === selected));
        for (const button of angles) button.setAttribute("aria-pressed", String(button.dataset.gardenAngle === angle));
        caption.textContent = active
            ? `${GARDENS[active.kind].note} 占地 ${active.width} × ${active.depth} 米 · 整园 ${active.triangles.toLocaleString("zh-CN")} 个三角形。`
            : `${samples.length} 款成品按实际规格、从小到大以同一比例排列。点选单园近看，或切换俯视比较游线。`;
        frame();
    }
    for (const button of choices) button.addEventListener("click", () => {
        selected = button.dataset.garden as typeof selected;
        show();
    });
    for (const button of angles) button.addEventListener("click", () => {
        angle = button.dataset.gardenAngle!;
        show();
    });
    controls.addEventListener("change", draw);
    new ResizeObserver(() => {
        if (canvas.clientWidth !== lastWidth || canvas.clientHeight !== lastHeight) frame();
    }).observe(canvas);
    show();
}
