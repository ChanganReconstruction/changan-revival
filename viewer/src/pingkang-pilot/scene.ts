import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { doorPath, landColors, type Rect, SITES, WARD, type planWard } from "./plan.ts";

export type SceneView = "overview" | "lane";
type Shape = "box" | "roof" | "leaf";

function roofGeometry() {
    // A wide, thin eave with a flatter lower pitch, and a short ridge.
    const p = [
        [-0.5, 0, 0.5], [0.5, 0, 0.5], [-0.5, 0, -0.5], [0.5, 0, -0.5],
        [-0.43, 0.32, 0.33], [0.43, 0.32, 0.33], [-0.43, 0.32, -0.33], [0.43, 0.32, -0.33],
        [-0.37, 1, 0], [0.37, 1, 0],
    ];
    const faces = [
        0, 1, 5, 0, 5, 4, 4, 5, 9, 4, 9, 8,
        3, 2, 6, 3, 6, 7, 7, 6, 8, 7, 8, 9,
        2, 0, 4, 2, 4, 8, 2, 8, 6, 1, 3, 7, 1, 7, 9, 1, 9, 5,
    ];
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.Float32BufferAttribute(faces.flatMap((i) => p[i]), 3));
    mesh.computeVertexNormals();
    return mesh;
}

export function createScene(canvas: HTMLCanvasElement, plan: ReturnType<typeof planWard>) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#d7ddce");
    scene.add(new THREE.HemisphereLight("#fff5da", "#797b68", 2.05));
    const sun = new THREE.DirectionalLight("#fff0d7", 2.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00012;
    sun.shadow.normalBias = 0.15;
    sun.shadow.autoUpdate = false;
    scene.add(sun, sun.target);

    const shapes = {
        box: new THREE.BoxGeometry(),
        roof: roofGeometry(),
        leaf: new THREE.IcosahedronGeometry(0.5, 0),
    };
    type Item = { r: Rect; y: number; h: number; color: string; turn: boolean };
    const batches = new Map<string, { shape: Shape; shadow: boolean; items: Item[] }>();
    function piece(r: Rect, y: number, h: number, color: string, shape: Shape = "box", shadow = true, turn = false) {
        if (r.w <= 0 || r.h <= 0) return;
        const key = `${shape}-${shadow}`;
        let batch = batches.get(key);
        if (!batch) {
            batch = { shape, shadow, items: [] };
            batches.set(key, batch);
        }
        batch.items.push({ r, y, h, color, turn });
    }
    const box = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
    const expand = (r: Rect, t: number) => box(r.x - t, r.y - t, r.w + 2 * t, r.h + 2 * t);
    const roofs = ["#414d4e", "#535b56", "#676355", "#515e55", "#746457"];
    const walls = ["#bea483", "#c8b394", "#b59674", "#cbb696", "#bda58a"];
    function hall(r: Rect, ht: number, variant: number, base = 0.28, turn = false) {
        piece(expand(r, 0.32), 0, base, "#9c8e75");
        piece(r, base, ht, walls[variant]);
        piece(expand(r, 0.65), ht + base, Math.max(1.05, Math.min((turn ? r.w : r.h) * 0.38, ht * 0.78)), roofs[variant], "roof", true, turn);
    }
    function tree(x: number, y: number, size: number, tone: number) {
        piece(box(x - 0.19, y - 0.19, 0.38, 0.38), 0, size * 0.67, "#73604d");
        piece(box(x - size / 2, y - size / 2, size, size), size * 0.42, size, tone < 0.33 ? "#6e835c" : tone < 0.66 ? "#85956b" : "#596d51", "leaf");
    }
    piece(box(-3200, -3200, 7355.5, 6914.5), -4, 3.7, "#ada68d", "box", false);
    for (const { rect: r, kind } of plan.ground) {
        piece(r, -0.21, 0.20, landColors[kind], "box", false);
        if (kind === "wall") {
            const thin = r.w > r.h
                ? box(r.x, r.y + 2.7, r.w, 2.6)
                : box(r.x + 2.7, r.y, 2.6, r.h);
            piece(thin, 0, 4.2, "#aa8a67");
            piece(expand(thin, 0.24), 4.2, 0.35, "#665c4b");
        }
        if (kind === "open" && r.w >= 8 && r.h >= 14) {
            const columns = Math.min(7, Math.ceil(r.w / 22));
            const rows = Math.min(6, Math.ceil(r.h / 26));
            for (let i = 0; i < columns; i++) {
                for (let j = 0; j < rows; j++) {
                    const t = (i * 3 + j * 7) % 8;
                    tree(r.x + ((i + 0.27 + t * 0.055) * r.w) / columns, r.y + ((j + 0.66 - t * 0.06) * r.h) / rows, 3.2 + t * 0.44, t / 8);
                }
            }
        }
    }
    const wall = (r: Rect, height: number) => piece(r, 0, height, "#ac9171");
    // Schematic pavilions span only the center of the wall openings.
    for (const [x, y, turn] of [[489, 4, false], [489, 510.5, false], [4, 238, true], [951.5, 238, true]] as const) {
        for (const side of [-1, 1]) {
            const dx = turn ? 0 : side * 9;
            const dy = turn ? side * 9 : 0;
            piece(box(x + dx - 0.55, y + dy - 0.55, 1.1, 1.1), 0, 5.5, "#82634d");
        }
        const w = turn ? 9 : 22;
        const h = turn ? 22 : 9;
        piece(box(x - w / 2, y - h / 2, w, h), 5.35, 3, "#525b51", "roof", true, turn);
    }
    const path = (x: number, y: number, x2: number, y2: number, width: number) =>
        piece(box(Math.min(x, x2) - width / 2, Math.min(y, y2) - width / 2, Math.abs(x - x2) + width, Math.abs(y - y2) + width), 0, 0.025, "#dbc9a8", "box", false);
    for (const court of plan.courts) {
        const { x, y, w, h } = court.rect;
        const frontY = court.gate.y;
        const backY = court.front === "south" ? y + h - 0.72 : y + 0.36;
        wall(box(x + 0.22, y + 0.45, 0.38, h - 0.9), 1.55);
        wall(box(x + w - 0.6, y + 0.45, 0.38, h - 0.9), 1.55);
        wall(box(x + 0.32, backY, w - 0.64, 0.38), 1.45);
        wall(box(x + 0.32, frontY - 0.19, court.gate.x - x - 1.6, 0.38), 1.65);
        wall(box(court.gate.x + 1.28, frontY - 0.19, x + w - court.gate.x - 1.6, 0.38), 1.65);
        for (const side of [-1, 1]) {
            piece(box(court.gate.x + side * 1.25 - 0.14, frontY - 0.24, 0.28, 0.48), 0, 2.25, "#775743");
        }
        piece(box(court.gate.x - 1.65, frontY - 0.65, 3.3, 1.3), 2.12, 0.66, "#626151", "roof");
        for (const home of court.homes) {
            hall(home.house, home.height, Math.floor(home.tone * roofs.length));
            const side = court.front === "south" ? -1 : 1;
            piece(box(home.door.x - 0.55, home.door.y + side * 0.09 - 0.09, 1.1, 0.18), 0.28, 1.85, "#654d3b");
            const points = doorPath(court, home);
            for (let i = 1; i < points.length; i++) {
                const [a, b] = [points[i - 1], points[i]];
                path(a.x, a.y, b.x, b.y, 0.8);
            }
        }
        if (court.form === "garden") {
            const yTree = frontY + (court.front === "south" ? 1 : -1) * 5.5;
            const firstDoor = court.homes[0].door.x;
            tree(x + Math.min(2.25, (firstDoor - x) * 0.42), yTree, 3.7, 0.6);
        } else if (court.form === "shared") {
            const last = court.homes.at(-1);
            if (last && x + w - last.door.x > 4.9) {
                const sign = court.front === "south" ? 1 : -1;
                const edge = court.gate.y + sign * 3.8;
                const far = last.door.y - sign * 1.45;
                const length = Math.min(5.2, (far - edge) * sign);
                if (length > 2.9) {
                    hall(box(x + w - 3.9, court.front === "south" ? edge : edge - length, 2.8, length), 2.3, 3, 0.16, true);
                }
            }
        }
    }

    for (const [i, { rect: r }] of SITES.entries()) {
        const x = r.x + r.w / 2;
        const gateY = r.y + r.h - 1.2;
        const nextLane = [156, 139, 207][i];
        path(x, r.y + 0.44 * r.h, x, nextLane, 3);
        wall(box(r.x, r.y, 1.3, r.h), 3);
        wall(box(r.x + r.w - 1.3, r.y, 1.3, r.h), 3);
        wall(box(r.x, r.y, r.w, 1.3), 3);
        wall(box(r.x, gateY, r.w / 2 - 4, 1.2), 3);
        wall(box(x + 4, gateY, r.w / 2 - 4, 1.2), 3);
        piece(box(x - 4.8, gateY - 1.4, 9.6, 4.2), 4.15, 2.1, "#55594e", "roof");
        for (const side of [-1, 1]) {
            piece(box(x + side * 3.95 - 0.3, gateY - 0.8, 0.6, 1.8), 0, 4.25, "#755645");
        }
        hall(box(x - r.w * 0.21, r.y + r.h * 0.23, r.w * 0.42, r.h * 0.2), 6.7 + i * 0.8, 0, 1.0);
        hall(box(x - r.w * 0.17, r.y + r.h * 0.075, r.w * 0.34, r.h * 0.12), 5.5, 1, 0.7);
        if (i === 2) hall(box(x - r.w * 0.16, r.y + r.h * 0.54, r.w * 0.32, r.h * 0.14), 6.2, 1, 0.75);
        for (const side of [-1, 1]) {
            for (const step of [0.26, 0.51, 0.74]) {
                const cx = x + r.w * 0.37 * side;
                hall(box(cx - r.w * 0.045, r.y + r.h * step, r.w * 0.09, r.h * 0.15), 4.2, side === -1 ? 2 : 3, 0.4, true);
                tree(cx + side * 3, r.y + r.h * (step + 0.15), 5.8, 0.65);
            }
        }
    }

    const palette = new THREE.Color();
    const object = new THREE.Object3D();
    for (const { shape, shadow, items } of batches.values()) {
        const material = new THREE.MeshLambertMaterial({ side: shape === "roof" ? THREE.DoubleSide : THREE.FrontSide });
        const mesh = new THREE.InstancedMesh(shapes[shape], material, items.length);
        for (const [i, { r, y, h, color, turn }] of items.entries()) {
            object.position.set(r.x + r.w / 2, y + (shape === "roof" ? 0 : h / 2), -(r.y + r.h / 2));
            object.rotation.y = turn ? Math.PI / 2 : 0;
            object.scale.set(turn ? r.h : r.w, h, turn ? r.w : r.h);
            object.updateMatrix();
            mesh.setMatrixAt(i, object.matrix);
            mesh.setColorAt(i, palette.set(color));
        }
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        scene.add(mesh);
    }

    const camera = new THREE.PerspectiveCamera(42, 1, 0.25, 4500);
    const controls = new OrbitControls(camera, canvas);
    controls.maxPolarAngle = Math.PI / 2 - 0.006;
    controls.minDistance = 4;
    controls.maxDistance = 1800;
    controls.zoomToCursor = true;
    let active = false;
    function render() {
        if (!active || canvas.clientWidth === 0) return;
        renderer.render(scene, camera);
    }
    function resize() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (!active || !w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        render();
    }
    controls.addEventListener("change", render);
    new ResizeObserver(resize).observe(canvas);
    return {
        show(view: SceneView) {
            active = true;
            const near = view === "lane";
            const center = near ? new THREE.Vector3(592, 0, -156) : new THREE.Vector3(WARD.w / 2, 0, -WARD.h / 2);
            sun.target.position.copy(center);
            sun.position.copy(center).add(new THREE.Vector3(-390, 400, 325));
            const extent = near ? 135 : 610;
            sun.shadow.camera.left = -extent;
            sun.shadow.camera.right = extent;
            sun.shadow.camera.top = extent;
            sun.shadow.camera.bottom = -extent;
            sun.shadow.camera.far = 1700;
            sun.shadow.camera.updateProjectionMatrix();
            sun.shadow.needsUpdate = true;
            if (near) {
                const r = plan.roads.find((r) => r.x === 505 && r.w === 151 && r.h === 6 && r.y < 202);
                const mid = r ? r.y + r.h / 2 : 173;
                camera.position.set(649, 2.25, -mid);
                controls.target.set(592, 2.7, -(mid + 0.35));
            } else {
                camera.position.copy(center).add(new THREE.Vector3(205, 820, 710));
                controls.target.copy(center).add(new THREE.Vector3(12, 0, 49));
            }
            resize();
            controls.update();
            render();
        },
        hide() { active = false; },
    };
}
