import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildStreetCanal, STREET_CANALS, STREET_CANAL_KINDS, type StreetCanalKind } from "../../../world/factories/street-canal-factory.ts";

export function mountStreetCanalPreview(root: HTMLElement) {
    const canvas = root.querySelector("canvas")!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e8dfcb");
    const sun = new THREE.DirectionalLight("#fff1d5", 1.55);
    sun.position.set(-18, 32, 15);
    const display = new THREE.Group();
    scene.add(new THREE.HemisphereLight("#fff5e4", "#9c9079", 1.8), sun, display);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 230);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minZoom = 0.6;
    controls.maxZoom = 4.5;

    const options = root.querySelector("#street-canal-options")!;
    const caption = root.querySelector("#street-canal-caption")!;
    const angles = root.querySelectorAll<HTMLButtonElement>("[data-street-canal-angle]");
    let selected: StreetCanalKind | "" = "";
    let angle = "oblique";
    const samples = STREET_CANAL_KINDS.map((kind) => {
        const sample = buildStreetCanal({ kind });
        let triangles = 0;
        sample.group.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3
                * (object instanceof THREE.InstancedMesh ? object.count : 1);
        });
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.streetCanal = kind;
        button.textContent = `${STREET_CANALS[kind].name} · ${sample.plan.length} 米`;
        options.append(button);
        return { ...sample, triangles };
    });
    const choices = options.querySelectorAll<HTMLButtonElement>("[data-street-canal]");
    let lastWidth = 0, lastHeight = 0;
    const draw = () => {
        if (canvas.clientWidth && canvas.clientHeight) renderer.render(scene, camera);
    };
    function frame() {
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        lastWidth = width;
        lastHeight = height;
        renderer.setSize(width, height, false);
        const aspect = width / height;
        const shown = selected ? samples.filter(({ plan }) => plan.kind === selected) : samples;
        const columns = aspect < 1 ? 3 : shown.length;
        display.clear();
        let z = 0;
        for (let i = 0; i < shown.length; i += columns) {
            const row = shown.slice(i, i + columns);
            const rowDepth = Math.max(...row.map(({ plan }) => plan.depth));
            const gap = 2.7;
            let x = -(row.reduce((sum, { plan }) => sum + plan.width, 0) + gap * (row.length - 1)) / 2;
            for (const { group, plan } of row) {
                group.position.set(x + plan.width / 2, 0, z + rowDepth / 2);
                display.add(group);
                x += plan.width + gap;
            }
            z += rowDepth + gap;
        }
        const direction = angle === "plan" ? new THREE.Vector3(0, 1, 0.008)
            : angle === "bank" ? new THREE.Vector3(0.42, 0.34, -1) : new THREE.Vector3(0.32, 0.96, 1);
        direction.normalize();
        const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
        const up = new THREE.Vector3().crossVectors(direction, right);
        const center = new THREE.Box3().setFromObject(display).getCenter(new THREE.Vector3());
        let extent = 1;
        const corner = new THREE.Vector3();
        for (const { group } of shown) {
            const { min, max } = new THREE.Box3().setFromObject(group);
            for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
                corner.set(x, y, z).sub(center);
                extent = Math.max(extent, Math.abs(corner.dot(up)), Math.abs(corner.dot(right)) / aspect);
            }
        }
        extent *= 1.1;
        Object.assign(camera, { left: -extent * aspect, right: extent * aspect, top: extent, bottom: -extent, zoom: 1 });
        camera.position.copy(center).addScaledVector(direction, 115);
        camera.updateProjectionMatrix();
        controls.target.copy(center);
        controls.update();
        draw();
    }
    function show() {
        const active = samples.find(({ plan }) => plan.kind === selected);
        for (const button of choices) button.setAttribute("aria-pressed", String(button.dataset.streetCanal === selected));
        for (const button of angles) button.setAttribute("aria-pressed", String(button.dataset.streetCanalAngle === angle));
        caption.textContent = active
            ? `${STREET_CANALS[active.plan.kind].note} 渠线 ${active.plan.length} 米 · 路宽 ${active.plan.roadWidth} 米 · 渠宽 ${active.plan.canalWidth} 米 · ${active.triangles.toLocaleString("zh-CN")} 个三角形。`
            : "五款完整街渠按各自尺寸同尺度排列：三种直段、一个转角和一个盖渠路口。点选任一款近看。";
        frame();
    }
    for (const button of choices) button.addEventListener("click", () => {
        selected = button.dataset.streetCanal as typeof selected;
        show();
    });
    for (const button of angles) button.addEventListener("click", () => {
        angle = button.dataset.streetCanalAngle!;
        show();
    });
    controls.addEventListener("change", draw);
    new ResizeObserver(() => {
        if (lastWidth !== canvas.clientWidth || lastHeight !== canvas.clientHeight) frame();
    }).observe(canvas);
    show();
}
