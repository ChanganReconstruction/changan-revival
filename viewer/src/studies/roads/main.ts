import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildRoadStudy } from "./model.ts";

export function mountRoadPreview(root: HTMLElement) {
    const canvas = root.querySelector("canvas")!;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e8dfcb");
    const sun = new THREE.DirectionalLight("#fff2dd", 1.5);
    sun.position.set(-16, 45, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 32, bottom: -32, near: 1, far: 100 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.035;
    const samples = buildRoadStudy();
    scene.add(samples, new THREE.HemisphereLight("#fff5df", "#afa18e", 1.85), sun);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 220);
    const controls = new OrbitControls(camera, canvas);
    controls.minZoom = 0.7;
    controls.maxZoom = 5;
    controls.maxPolarAngle = Math.PI * 0.49;

    const bounds = new THREE.Box3().setFromObject(samples);
    const center = bounds.getCenter(new THREE.Vector3());
    const span = bounds.getSize(new THREE.Vector3());
    const draw = () => {
        if (canvas.clientWidth && canvas.clientHeight) renderer.render(scene, camera);
    };
    function reset() {
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        camera.position.copy(center).add(new THREE.Vector3(0, 58, 29));
        controls.target.copy(center);
        controls.update();
        draw();
    }
    function resize() {
        const width = canvas.clientWidth, height = canvas.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        const aspect = width / height;
        const halfHeight = Math.max((span.z * 0.9 + span.y * 0.45) / 2 + 2.4, (span.x / 2 + 2.5) / aspect);
        camera.left = -halfHeight * aspect;
        camera.right = halfHeight * aspect;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        camera.updateProjectionMatrix();
        draw();
    }
    root.querySelector("#road-reset")?.addEventListener("click", reset);
    controls.addEventListener("change", draw);
    new ResizeObserver(resize).observe(canvas);
    reset();
    resize();
}
