import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildPlant, getPlantGeometry, PLANTS, PLANT_KINDS, type PlantKind } from "../../../world/vegetation/plant-factory.ts";
import { buildGrove, GROVE_PLACEMENTS } from "./grove.ts";
import "./style.css";

const plantGroups = ["乔木", "花树", "灌木"] as const;
type PlantFilter = "" | typeof plantGroups[number];
const catalogKinds = plantGroups.flatMap((group) => PLANT_KINDS.filter((kind) => PLANTS[kind].group === group));

function preview(root: HTMLElement, canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e5ddc6");
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(420, 420),
        new THREE.MeshStandardMaterial({ color: "#dad0b4", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.025;
    ground.receiveShadow = true;
    const sky = new THREE.HemisphereLight("#fff4d8", "#9e9c7c", 1.8);
    const sun = new THREE.DirectionalLight("#fff0d0", 2.15);
    sun.position.set(-19, 29, 12);
    sun.castShadow = true;
    sun.shadow.camera.left = sun.shadow.camera.bottom = -28;
    sun.shadow.camera.right = sun.shadow.camera.top = 28;
    sun.shadow.camera.far = 80;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.045;
    sun.shadow.bias = -0.0003;
    scene.add(ground, sky, sun);

    const catalog = new THREE.Group();
    const markers = root.querySelector<HTMLDivElement>(".markers")!;
    const samples = catalogKinds.map((kind, i) => {
        const mesh = buildPlant({ kind });
        const label = document.createElement("span");
        label.textContent = String(i + 1).padStart(2, "0");
        markers.append(label);
        catalog.add(mesh);
        return { mesh, label, kind };
    });
    const grove = buildGrove();
    const groveTriangles = GROVE_PLACEMENTS.reduce(
        (sum, plant) => sum + getPlantGeometry(plant.kind, plant.variant).index!.count / 3, 0,
    );
    const groveBatches = new Set(GROVE_PLACEMENTS.map(({ kind, variant }) => `${kind}:${variant ?? 0}`)).size;
    const single = new THREE.Group();
    scene.add(catalog, grove, single);

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 190);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minPolarAngle = 0.18;

    type Mode = "catalog" | "grove" | "single";
    let mode: Mode = "catalog";
    let kind: PlantKind = "elm";
    let variant = 0;
    let filter: PlantFilter = "";
    const matchesFilter = (kind: PlantKind) => !filter || PLANTS[kind].group === filter;

    const list = root.querySelector<HTMLDivElement>("#plant-list")!;
    const variants = root.querySelector<HTMLFieldSetElement>("#variants")!;
    const modeButtons = root.querySelectorAll<HTMLButtonElement>("[data-mode]");
    const variantButtons = root.querySelectorAll<HTMLButtonElement>("[data-variant]");
    const filterButtons = root.querySelectorAll<HTMLButtonElement>("[data-plant-filter]");
    const plantButtons = catalogKinds.map((id, i) => {
        const button = document.createElement("button");
        button.type = "button";
        const number = document.createElement("span");
        number.textContent = String(i + 1).padStart(2, "0");
        number.setAttribute("aria-hidden", "true");
        const name = document.createElement("strong");
        name.textContent = PLANTS[id].name;
        const group = document.createElement("small");
        group.textContent = PLANTS[id].group;
        button.append(number, name, group);
        button.addEventListener("click", () => {
            if (mode !== "single" || kind !== id) variant = 0;
            kind = id;
            show("single", true);
        });
        list.append(button);
        return button;
    });
    const title = root.querySelector<HTMLElement>("#caption-title")!;
    const text = root.querySelector<HTMLElement>("#caption-text")!;
    const stats = root.querySelector<HTMLElement>("#caption-stats")!;
    const heading = root.querySelector<HTMLElement>("#plant-heading")!;
    const projected = new THREE.Vector3();

    function draw() {
        renderer.render(scene, camera);
        if (mode !== "catalog") return;
        for (const { mesh, label } of samples) {
            if (label.hidden) continue;
            projected.set(mesh.position.x, 0.05, mesh.position.z + 2.8).project(camera);
            label.style.left = `${(projected.x + 1) * 50}%`;
            label.style.top = `${(1 - projected.y) * 50}%`;
        }
    }

    function frame(reset: boolean) {
        const box = new THREE.Box3();
        if (mode === "catalog") {
            for (const { mesh } of samples) if (mesh.visible) box.expandByObject(mesh);
        } else {
            box.setFromObject(mode === "grove" ? grove : single);
        }
        if (mode === "catalog") box.max.z += 1.2;
        const center = box.getCenter(new THREE.Vector3());
        const direction = reset ? (
            mode === "catalog" ? new THREE.Vector3(0.05, camera.aspect < 1.15 || !filter ? 1.32 : 0.82, 1)
                : mode === "grove" ? new THREE.Vector3(0.36, 0.93, 1)
                : new THREE.Vector3(0.48, 0.28, 1)
        ).normalize() : camera.position.clone().sub(controls.target).normalize();
        const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
        const up = new THREE.Vector3().crossVectors(direction, right);
        const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        let distance = 0;
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
            const corner = new THREE.Vector3(x, y, z).sub(center);
            distance = Math.max(distance, corner.dot(direction) + Math.max(
                Math.abs(corner.dot(up)) / vertical,
                Math.abs(corner.dot(right)) / (vertical * camera.aspect),
            ));
        }
        controls.target.copy(center);
        controls.minDistance = distance * 0.38;
        controls.maxDistance = distance * 2.5;
        camera.position.copy(center).addScaledVector(direction, distance * 1.08);
        controls.update();
        draw();
    }

    function arrangeCatalog() {
        const visible = samples.filter(({ kind }) => matchesFilter(kind));
        const columns = camera.aspect < 1.15 ? (filter ? 2 : 3) : (filter ? 3 : 4);
        const rows = Math.ceil(visible.length / columns);
        for (const { kind, mesh, label } of samples) {
            mesh.visible = matchesFilter(kind);
            label.hidden = !mesh.visible;
        }
        for (const [i, { mesh }] of visible.entries()) {
            const row = Math.floor(i / columns);
            const rowCount = Math.min(columns, visible.length - row * columns);
            mesh.position.set((i % columns - (rowCount - 1) / 2) * 9.8, 0, (row - (rows - 1) / 2) * 10);
        }
    }

    function show(next: Mode, reset: boolean) {
        mode = next;
        catalog.visible = mode === "catalog";
        markers.hidden = !catalog.visible;
        grove.visible = mode === "grove";
        single.visible = mode === "single";
        variants.hidden = !single.visible;
        for (const button of modeButtons) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
        for (const button of filterButtons) button.setAttribute("aria-pressed", String(button.dataset.plantFilter === filter));
        for (const [i, button] of plantButtons.entries()) {
            button.hidden = !matchesFilter(catalogKinds[i]);
            button.setAttribute("aria-pressed", String(single.visible && catalogKinds[i] === kind));
        }
        const visibleCount = catalogKinds.filter(matchesFilter).length;
        heading.textContent = filter ? `${filter} · ${visibleCount} 种` : `植被目录 · ${visibleCount} 种`;
        for (const button of variantButtons) button.setAttribute("aria-pressed", String(Number(button.dataset.variant) === variant));
        if (single.visible) {
            single.clear();
            const mesh = buildPlant({ kind, variant });
            single.add(mesh);
            const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3());
            title.textContent = PLANTS[kind].name;
            text.textContent = PLANTS[kind].note;
            stats.textContent = `高 ${size.y.toFixed(1)} 米 · 冠幅约 ${Math.max(size.x, size.z).toFixed(1)} 米 · ${mesh.geometry.index!.count / 3} 个三角形`;
        } else if (grove.visible) {
            title.textContent = "曲径两侧";
            text.textContent = "乔木、花树和灌丛沿曲径混栽，中间留出视线和步道。";
            stats.textContent = `${GROVE_PLACEMENTS.length} 株 · ${groveTriangles.toLocaleString("zh-CN")} 个植被三角形 · ${groveBatches} 组实例网格 · 不投影`;
        } else {
            title.textContent = `同一尺度 · ${visibleCount} 种${filter || "轮廓"}`;
            text.textContent = "以相同尺度比较冠幅、高低和轮廓。可按类别筛选，再从目录点选近看。";
            stats.textContent = "";
            arrangeCatalog();
        }
        frame(reset);
    }

    let lastWidth = 0;
    let lastHeight = 0;
    function resize() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height) return;
        if (width === lastWidth && height === lastHeight) {
            draw();
            return;
        }
        lastWidth = width;
        lastHeight = height;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        arrangeCatalog();
        frame(true);
    }

    controls.addEventListener("change", draw);
    for (const button of modeButtons) {
        button.addEventListener("click", () => show(button.dataset.mode === "grove" ? "grove" : "catalog", true));
    }
    for (const button of filterButtons) {
        button.addEventListener("click", () => {
            filter = button.dataset.plantFilter as PlantFilter;
            show("catalog", true);
        });
    }
    for (const button of variantButtons) {
        button.addEventListener("click", () => {
            variant = Number(button.dataset.variant);
            show("single", false);
        });
    }
    root.querySelector("#reset-view")!.addEventListener("click", () => frame(true));
    resize();
    show("catalog", true);
    new ResizeObserver(resize).observe(canvas);
}

export function mountVegetationPreview(root: HTMLElement) {
    const canvas = root.querySelector<HTMLCanvasElement>("canvas")!;
    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
        root.querySelector<HTMLElement>("#webgl-error")!.hidden = false;
        for (const button of root.querySelectorAll<HTMLButtonElement>("button")) button.disabled = true;
        return;
    }
    preview(root, canvas, renderer);
}
