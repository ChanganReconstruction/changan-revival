import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { getPlinthGeometry, planPlinth, PLINTH_COLOR, type PlinthSpec } from "../../../world/architecture/components/plinth-factory.ts";
import { getRoofParts, planRoof, type RoofSpec } from "../../../world/architecture/components/roof-factory.ts";
import { BUILDING_PRESETS, buildBuilding, type BuildingKind, PALACE_KINDS, planBuilding, RESIDENTIAL_KINDS, SUPPLEMENTAL_KINDS } from "../../../world/architecture/prototypes/building-family.ts";
import { buildCityGate, CITY_GATE_PRESETS, type CityGateKind } from "../../../world/architecture/prototypes/city-gate.ts";
import { BASE_COMMERCE_KINDS, buildCommerce, type CommerceKind, planCommerce, SPECIAL_COMMERCE_KINDS } from "../../../world/architecture/prototypes/commerce.ts";
import { buildGovernment, GOVERNMENT_PRESETS, type GovernmentKind } from "../../../world/architecture/prototypes/government.ts";
import { buildOpenBuilding, OPEN_BUILDING_PRESETS, type OpenBuildingKind, planOpenBuilding } from "../../../world/architecture/prototypes/open-buildings.ts";
import { buildResidentialCourt, RESIDENTIAL_COURTS, type ResidentialCourtKind } from "../../../world/architecture/prototypes/residential-courts.ts";
import { taijiMainDoubleEaves } from "../../../world/landmarks/taiji-mass.ts";
import { buildHouseStudy, buildHouseStudyBlock, makeTilePattern } from "./model.ts";
import { buildPalaceWallStudy } from "./palace-walls.ts";
import { buildCityWallStudy, buildLongCityWallStudy, LONG_WALL_LENGTH } from "./city-wall.ts";
import { buildEnclosureGateSamples, buildEstateGateSamples } from "./enclosure-gates.ts";
import { buildWallTypeSamples, wallTypeRow } from "./wall-types.ts";
import "./style.css";

function preview(canvas: HTMLCanvasElement) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e0d9c8");
    const surface = new THREE.Mesh(
        new THREE.PlaneGeometry(400, 400),
        new THREE.MeshStandardMaterial({ color: "#c2b59c", roughness: 1 }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = -0.01;
    surface.receiveShadow = true;
    const blocks = {
        city: buildHouseStudyBlock(buildHouseStudy("city")),
        study: buildHouseStudyBlock(buildHouseStudy("study")),
    };
    const lane = new THREE.Mesh(
        new THREE.PlaneGeometry(79, 7),
        new THREE.MeshStandardMaterial({ color: "#aa9b81", roughness: 1 }),
    );
    lane.rotation.x = -Math.PI / 2;
    lane.receiveShadow = true;
    const plinths = new THREE.Group();
    const palacePlinths = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: PLINTH_COLOR, roughness: 0.91 });
    function plinthSample(group: THREE.Group, spec: PlinthSpec, x: number) {
        const sample = new THREE.Mesh(getPlinthGeometry(spec), stone);
        sample.position.x = x;
        sample.castShadow = true;
        sample.receiveShadow = true;
        group.add(sample);
    }
    // Match the footprints and finish, but show different caller-selected heights.
    for (const [type, height, x] of [
        ["low", 0.36, -20], ["faced", 0.72, -10], ["terrace", 1.08, 0],
        ["terrace-paired", 1.32, 10], ["terrace-triple", 1.56, 20],
    ] as const) {
        plinthSample(plinths, { type, width: 8.94, depth: 5.96, height }, x);
    }
    const palacePlinthSpecs = [
        { type: "terrace", width: 18, depth: 10, height: 1.08 },
        { type: "terrace-paired", width: 24, depth: 10, height: 1.32 },
        { type: "terrace-triple", width: 24, depth: 10, height: 1.56 },
    ] as const;
    for (const [i, spec] of palacePlinthSpecs.entries()) {
        plinthSample(palacePlinths, spec, [-26, -2, 25][i]);
    }
    function stepGap(spec: PlinthSpec) {
        const [left, right] = planPlinth(spec).flights;
        return (right.x - left.x - (left.width + right.width) / 2).toFixed(2);
    }
    const roofs = new THREE.Group();
    const layeredRoofs = new THREE.Group();
    const tiledRoofMaterial = new THREE.MeshStandardMaterial({ color: "#6b6d69", roughness: 0.91, map: makeTilePattern() });
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#ae9c82", roughness: 0.91 });
    // Preview finishes only. A darker edge and soffit give the larger eaves more weight
    // without changing their thickness or relying on brighter colors.
    function roofFinish(face: string, edge: string, bottom: string, crest: string) {
        const matte = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.91 });
        return {
            face: matte(face),
            edge: matte(edge),
            bottom: matte(bottom),
            crest: matte(crest),
        };
    }
    const roofFinishes: Record<RoofSpec["type"], ReturnType<typeof roofFinish>> = {
        gable: roofFinish("#777973", "#6b6d67", "#60625c", "#62645e"),
        shed: roofFinish("#7d7f79", "#747670", "#6b6d67", "#6b6d67"),
        hipgable: roofFinish("#737978", "#565d5b", "#484f4e", "#535b59"),
        hip: roofFinish("#606c74", "#424b52", "#353e45", "#48565f"),
        pyramid: roofFinish("#7a7d6c", "#5d6254", "#4f5448", "#5a6051"),
    };
    function roofSample(
        group: THREE.Group, { surface, underside, trim, ridge }: ReturnType<typeof getRoofParts>,
        x: number, y: number, finish: ReturnType<typeof roofFinish>,
    ) {
        for (const [geometry, material] of [
            [surface, finish.face], [underside, finish.bottom],
            [trim, finish.edge], [ridge, finish.crest],
        ] as const) {
            if (!geometry) continue;
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(x, y, 0);
            mesh.castShadow = mesh.receiveShadow = true;
            group.add(mesh);
        }
    }
    function ridgeSample(group: THREE.Group, spec: RoofSpec, x: number, y: number, ridgeMaterial: THREE.Material) {
        if (spec.type !== "hip" && spec.type !== "hipgable" && spec.type !== "pyramid") return;
        const { ridgeHalf } = planRoof(spec);
        const crest = y + spec.rise;
        if (spec.type === "pyramid") {
            const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 4), ridgeMaterial);
            cap.position.set(x, crest + 0.018, 0);
            cap.castShadow = cap.receiveShadow = true;
            group.add(cap);
            return;
        }
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2 * ridgeHalf, 0.07, 0.10), ridgeMaterial);
        cap.position.set(x, crest + 0.015, 0);
        cap.castShadow = cap.receiveShadow = true;
        group.add(cap);
    }
    function singleRoofSample(group: THREE.Group, spec: RoofSpec, x: number, y: number) {
        const finish = roofFinishes[spec.type];
        roofSample(group, getRoofParts(spec), x, y, finish);
        ridgeSample(group, spec, x, y, finish.crest);
    }
    // Visual study dimensions, not measured or prescribed Tang building proportions.
    const hallRoof = { type: "hip", width: 8.8, depth: 5.8, rise: 1.28 } as const;
    const comparisonSpecs = [
        { type: "gable", width: 8, depth: 6, rise: 1.15, eaveBands: false },
        { type: "shed", width: 8, depth: 4.4, rise: 0.95 },
        { type: "hipgable", width: 8.4, depth: 6.1, rise: 1.4 },
        hallRoof,
        { type: "pyramid", width: 6, depth: 6, rise: 1.38 },
    ] as const;
    for (const [i, spec] of comparisonSpecs.entries()) {
        const x = (i - 2.5) * 10, y = 0.25;
        singleRoofSample(roofs, spec, x, y);
    }
    function roofBody(group: THREE.Group, x: number, bottom: number, top: number, width: number, depth: number) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, top - bottom, depth), bodyMaterial);
        mesh.position.set(x, (top + bottom) / 2, 0);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
    }
    function hipSeat(spec: Extract<RoofSpec, { type: "hip" }>) {
        const { ridgeHalf, profile, thickness } = planRoof(spec);
        const [run, height] = profile[2];
        const x = spec.opening?.width ?? 2 * ridgeHalf;
        const z = spec.opening?.depth ?? 0;
        const t = run / ((spec.depth - z) / 2);
        return { width: THREE.MathUtils.lerp(x, spec.width, t), depth: z + 2 * run, height: height - thickness / 2 };
    }
    const taijiRoof = taijiMainDoubleEaves();
    const taijiParts = taijiRoof.parts.map((part) => ({
        ...part, material: new THREE.MeshLambertMaterial({ color: part.tint, side: THREE.DoubleSide }),
    }));
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    function taijiRoofSample(group: THREE.Group, x: number, y: number, width: number) {
        const scale = width / taijiRoof.width;
        const sample = new THREE.Group();
        sample.scale.setScalar(scale);
        sample.position.set(x, y - taijiRoof.eaveY * scale, 0);
        for (const part of taijiParts) {
            const mesh = new THREE.Mesh(part.geometry ?? unitBox, part.material);
            mesh.position.y = part.y;
            mesh.scale.set(part.width, part.height, part.depth);
            mesh.castShadow = mesh.receiveShadow = true;
            sample.add(mesh);
        }
        group.add(sample);
        return scale;
    }
    taijiRoofSample(roofs, 25, 0.25, hallRoof.width);
    const single = { ...hallRoof, width: hallRoof.width * 1.3, depth: hallRoof.depth * 1.3, rise: hallRoof.rise * 1.3 };
    const singleSeat = hipSeat(single);
    roofBody(layeredRoofs, -7, 0, 3.5 + singleSeat.height, singleSeat.width, singleSeat.depth);
    singleRoofSample(layeredRoofs, single, -7, 3.5);
    const taijiScale = taijiRoofSample(layeredRoofs, 7, 3.5, single.width);
    const { body } = taijiRoof;
    roofBody(layeredRoofs, 7, 0, 3.5 + (body.top - taijiRoof.eaveY) * taijiScale, body.width * taijiScale, body.depth * taijiScale);
    const palaceWalls = buildPalaceWallStudy();
    const cityWall = buildCityWallStudy();
    const longWall = buildLongCityWallStudy();
    const wallSamples = buildWallTypeSamples(tiledRoofMaterial);
    const wallTypes = new THREE.Group();
    const buildings = new THREE.Group(), moreBuildings = new THREE.Group(), palaceBuildings = new THREE.Group(), houseLane = new THREE.Group();
    const buildingKinds = Object.keys(BUILDING_PRESETS) as BuildingKind[];
    const familyPlans = new Map(buildingKinds.map((kind) => [kind, planBuilding(kind)]));
    const familyModels = new Map(buildingKinds.map((kind) => [kind, buildBuilding(kind, {}, tiledRoofMaterial)]));
    const lineupKinds = { buildings: RESIDENTIAL_KINDS, moreBuildings: SUPPLEMENTAL_KINDS, palaceBuildings: PALACE_KINDS };
    function alignRow(group: THREE.Group, entries: { model: THREE.Group; width: number; front: number }[], gap: number, front: number) {
        const width = entries.reduce((sum, entry) => sum + entry.width, (entries.length - 1) * gap);
        let left = -width / 2;
        for (const entry of entries) {
            entry.model.position.set(left + entry.width / 2, 0, front - entry.front);
            group.add(entry.model);
            left += entry.width + gap;
        }
        return width;
    }
    const { wardWall, plasterWall, brickFacingWall, galleryWall, adobeWall, masonryWall, redSkirtWall, timberFence } = wallSamples;
    alignRow(wallTypes, wallTypeRow([wardWall, plasterWall, brickFacingWall, galleryWall]), 3.5, 10);
    alignRow(wallTypes, wallTypeRow([adobeWall, masonryWall, redSkirtWall, timberFence]), 3.5, -9);
    for (const [key, group] of Object.entries({ buildings, moreBuildings, palaceBuildings })) {
        const kinds = lineupKinds[key as keyof typeof lineupKinds];
        alignRow(group, kinds.map((kind) => ({ model: familyModels.get(kind)!, ...familyPlans.get(kind)!.bounds })), 2.7, 4);
    }
    const houseCourts = new THREE.Group();
    const courtModels = new Map<ResidentialCourtKind, THREE.Group>();
    function courtEntries(kinds: readonly ResidentialCourtKind[], models?: typeof courtModels) {
        return kinds.map((kind) => {
            const model = buildResidentialCourt(kind, tiledRoofMaterial);
            models?.set(kind, model);
            return { model, width: RESIDENTIAL_COURTS[kind].width, front: RESIDENTIAL_COURTS[kind].depth / 2 };
        });
    }
    const courtFront = 59, estatesFront = -6;
    const frontCourtRow = alignRow(houseCourts, courtEntries(["small", "offset", "paired", "workCourt", "prosperous", "sideGarden", "noble"], courtModels), 5, courtFront);
    const backCourtRow = alignRow(houseCourts, courtEntries(["rearGarden", "doubleCourt", "multiRouteEstate"], courtModels), 7, estatesFront);
    const courtRoads = new THREE.Group();
    const courtRoadMaterial = new THREE.MeshStandardMaterial({ color: "#aa997d", roughness: 1 });
    for (const [length, front] of [[frontCourtRow, courtFront], [backCourtRow, estatesFront]]) {
        const road = new THREE.Mesh(new THREE.PlaneGeometry(length + 4, 4), courtRoadMaterial);
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, -0.004, front + 2);
        road.receiveShadow = true;
        courtRoads.add(road);
    }
    houseCourts.add(courtRoads);
    const laneLength = alignRow(houseLane, courtEntries(["small", "prosperous", "noble"]), 3.2, 0);
    const alley = new THREE.Mesh(new THREE.PlaneGeometry(laneLength + 49, 7), new THREE.MeshStandardMaterial({ color: "#aa997d", roughness: 1 }));
    alley.rotation.x = -Math.PI / 2;
    alley.position.set(0, 0.005, 3.5);
    alley.receiveShadow = true;
    houseLane.add(alley);
    const variationRows = { uniform: new THREE.Group(), varied: new THREE.Group() };
    for (const [mode, group] of Object.entries(variationRows)) {
        alignRow(group, Array.from({ length: 5 }, (_, i) => ({
            model: buildBuilding("dwelling", {}, tiledRoofMaterial, mode === "varied" ? `row-house-${i + 1}` : undefined),
            ...familyPlans.get("dwelling")!.bounds,
        })), 1.35, 2);
    }
    const openBuildings = new THREE.Group();
    alignRow(openBuildings, (Object.keys(OPEN_BUILDING_PRESETS) as OpenBuildingKind[]).map((kind) => ({
        model: buildOpenBuilding(kind, {}, tiledRoofMaterial),
        ...planOpenBuilding(kind).bounds,
    })), 2.4, 4);
    const cityGates = new THREE.Group();
    alignRow(cityGates, (Object.keys(CITY_GATE_PRESETS) as CityGateKind[]).map((kind) => {
        const model = buildCityGate(kind);
        const bounds = new THREE.Box3().setFromObject(model);
        return { model, width: bounds.max.x - bounds.min.x, front: bounds.max.z };
    }), 4, 4);
    const enclosureGates = new THREE.Group();
    alignRow(enclosureGates, buildEnclosureGateSamples(tiledRoofMaterial), 2.2, 3);
    const estateGates = new THREE.Group();
    alignRow(estateGates, buildEstateGateSamples(tiledRoofMaterial), 2.8, 4);
    const gates = new THREE.Group();
    cityGates.position.z = -28;
    estateGates.position.z = -4;
    enclosureGates.position.z = 19;
    gates.add(cityGates, estateGates, enclosureGates);
    const commerce = new THREE.Group(), commerceSpecial = new THREE.Group(), commerceStreet = new THREE.Group();
    function commerceEntry(kind: CommerceKind) {
        return { model: buildCommerce(kind, tiledRoofMaterial.map), ...planCommerce(kind).bounds };
    }
    alignRow(commerce, BASE_COMMERCE_KINDS.map(commerceEntry), 2.6, 5);
    alignRow(commerceSpecial, SPECIAL_COMMERCE_KINDS.map(commerceEntry), 2.6, 5);
    const commerceCourt = commerceEntry("musicCourt").model;
    const north = new THREE.Group(), south = new THREE.Group();
    const dwellingEntry = { model: buildBuilding("dwelling", {}, tiledRoofMaterial), ...familyPlans.get("dwelling")!.bounds };
    const streetLength = Math.max(
        alignRow(north, [commerceEntry("textileShop"), dwellingEntry, commerceEntry("musicHouse"), commerceEntry("wineShop"), commerceEntry("teaHall")], 1.3, -4.75),
        alignRow(south, (["marketShed", "musicCourt", "shop"] as const).map(commerceEntry), 1.6, -4.75),
    ) + 14;
    south.rotation.y = Math.PI;
    south.position.x = 4.3;
    function streetSurface(width: number, depth: number, z: number, color: string) {
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, 0, z);
        ground.receiveShadow = true;
        commerceStreet.add(ground);
    }
    streetSurface(streetLength, 7.4, 0, "#ad9b7c");
    for (const sign of [-1, 1]) streetSurface(streetLength, 1.6, sign * 4.5, "#c9b89b");
    commerceStreet.add(north, south);
    function governmentEntry(kind: GovernmentKind) {
        const { group: model, width, depth } = buildGovernment({ kind });
        return { model, width, front: depth / 2 };
    }
    const government = new THREE.Group();
    const governmentKinds = Object.keys(GOVERNMENT_PRESETS) as GovernmentKind[];
    alignRow(government, governmentKinds.map(governmentEntry), 5, 5);
    const governmentStreet = new THREE.Group();
    const governmentStreetWidth = alignRow(governmentStreet, [
        { model: buildBuilding("mainHouse", {}, tiledRoofMaterial), ...familyPlans.get("mainHouse")!.bounds },
        governmentEntry("county"),
        { model: buildBuilding("dwelling", {}, tiledRoofMaterial), ...familyPlans.get("dwelling")!.bounds },
    ], 2.8, 0);
    const governmentRoad = new THREE.Mesh(new THREE.PlaneGeometry(governmentStreetWidth + 12, 5.4), alley.material);
    governmentRoad.rotation.x = -Math.PI / 2;
    governmentRoad.position.z = 2.7;
    governmentRoad.receiveShadow = true;
    governmentStreet.add(governmentRoad);
    const governmentGate = governmentEntry("county").model;
    const governmentPrefecture = governmentEntry("prefecture").model;
    const governmentCentral = governmentEntry("central").model;
    const governmentModels = { government, governmentStreet, governmentGate, governmentPrefecture, governmentCentral };
    scene.add(
        surface, lane, blocks.city.block, blocks.study.block,
        plinths, palacePlinths, roofs, layeredRoofs, palaceWalls, buildings, moreBuildings, palaceBuildings, houseCourts, houseLane, openBuildings, ...Object.values(variationRows), cityWall, longWall, wallTypes, gates, commerce, commerceSpecial, commerceStreet, commerceCourt, ...Object.values(governmentModels),
    );
    scene.add(new THREE.HemisphereLight("#fff4e3", "#a9a697", 1.85));
    const sun = new THREE.DirectionalLight("#fff3de", 2);
    sun.position.set(-9, 14, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 42 });
    sun.shadow.normalBias = 0.016;
    sun.shadow.bias = -0.0001;
    scene.add(sun, sun.target);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.08, 350);
    const controls = new OrbitControls(camera, canvas);
    controls.maxPolarAngle = Math.PI / 2 + 0.09;
    controls.minDistance = 3;
    const views = {
        block: [59, 59, 70, 0, 0.7, 0],
        plinths: [0, 11.5, 42, 0, 0.65, 1.25],
        palacePlinths: [-1, 25, 68, -1, 0.7, 2.2],
        roofs: [7, 20, 56, 0, 0.7, 0],
        layeredRoofs: [6, 8.4, 33, 0, 2.9, 0],
        palaceWalls: [8, 8, 35, 0, 3, 0],
        wallTypes: [0, 51, 64, 0, 2, -2],
        wardWall: [11, 14, 31, 0, 2.1, -1.4],
        plasterWall: [9.5, 5, 9, 0, 1.6, -0.4],
        brickGate: [5.5, 3.8, 9.5, 0, 1.4, 0],
        galleryWall: [5, 5, 14, 0, 1.3, 0],
        galleryWallOuter: [5, 5, -14, 0, 1.3, 0],
        adobeWall: [8, 4.5, 10, 0, 1.35, -0.25],
        masonryWall: [8, 5, 10, 0, 1.6, -0.25],
        redSkirtGate: [5, 3.4, 11, 0, 1.4, 0],
        timberFence: [4.5, 3.2, 11.5, 0, 0.9, 0],
        cityWall: [39, 35, 83, 0, 2.2, 0],
        longCityWall: [30, 29, 145, 0, 2.8, 0],
        longCityWallEye: [64, 1.65, 14, -8, 2.6, 5],
        longCityWallInner: [-31, 15, -52, -19, 3.5, -4],
        gates: [0, 80, 73, 0, 4, -7],
        cityGates: [10, 21, 68, 0, 5.2, -26],
        enclosureGates: [10, 13, 81, 0, 2.3, 21],
        estateGates: [7, 14, 32, 0, 2, -3],
        buildings: [0, 16, 82, 0, 3.8, 0],
        buildingSides: [31, 28, 86, 0, 3.8, 0],
        moreBuildings: [0, 20, 65, 0, 3.2, 0],
        palaceBuildings: [0, 21, 79, 0, 4.7, 0],
        houseCourts: [0, 288, 18, 0, 0, -39],
        houseLane: [78, 1.65, 3, 25, 3.4, -24],
        openBuildings: [4, 14, 68, 0, 2.6, 1],
        commerce: [0, 13, 73, 0, 2.7, 0],
        commerceSides: [43, 15, 77, 1, 2.4, 0],
        commerceSpecial: [0, 14, 58, 0, 2.2, 0],
        commerceStreet: [34, 4.9, 4.1, -12, 2.25, -5.7],
        commerceCourt: [20, 25, 26, 0, 1.5, 0],
        government: [0, 120, 88, 0, 0.9, -19],
        governmentStreet: [2, 8.5, 33, 0, 2.2, -3.0],
        governmentGate: [0, 1.66, 22.5, 0, 2.25, -4],
        governmentPrefecture: [22, 45, 45, 0, 1.1, 0],
        governmentCentral: [22, 65, 52, 0, 1.1, 0],
        variations: [0, 9, 55, 0, 2.3, 0],
    } as const;
    function render() {
        renderer.render(scene, camera);
    }
    function size() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Maintain enough horizontal field of view on very narrow screens.
        const buildingOverview = isBuildingView() && !selectedBuilding;
        const framing = view === "cityGates" ? 1.85 : view === "houseCourts" ? 2.15 : isGateView() || view === "wallTypes" || view === "openBuildings" || isCommerceLineup() || isGovernmentView() ? 1.92 : buildingOverview ? (view === "buildings" ? 2.12 : 2.18) : view === "variations" ? 1.9 : view === "plinths" ? 2.25 : view === "palacePlinths" ? 2.05 : view === "longCityWall" ? 1.95 : view === "roofs" ? 1.85 : 1.48;
        const halfFov = view === "houseLane" ? 20 : 17;
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(halfFov)) * Math.max(1, framing / camera.aspect)));
        camera.updateProjectionMatrix();
        render();
    }
    const buttons = document.querySelectorAll<HTMLButtonElement>("[data-view]");
    const paletteButtons = document.querySelectorAll<HTMLButtonElement>("[data-palette]");
    const detailButtons = document.querySelectorAll<HTMLButtonElement>("[data-detail]");
    const blockPalette = document.querySelector<HTMLFieldSetElement>("#block-palette");
    const blockDetail = document.querySelector<HTMLFieldSetElement>("#block-detail");
    const canvasCaption = document.querySelector<HTMLElement>("#study-caption");
    const plinthLegend = document.querySelector<HTMLElement>("#plinth-legend");
    const palacePlinthLegend = document.querySelector<HTMLElement>("#palace-plinth-legend");
    const buildingLegend = document.querySelector<HTMLElement>("#building-legend");
    const buildingButtons = document.querySelectorAll<HTMLButtonElement>("[data-building]");
    const courtControls = document.querySelector<HTMLElement>("#court-controls");
    const courtSelect = document.querySelector<HTMLSelectElement>("#court-select");
    for (const [kind, model] of courtModels) courtSelect?.add(new Option(model.name, kind));
    const variationControls = document.querySelector<HTMLElement>("#variation-controls");
    const variationButtons = document.querySelectorAll<HTMLButtonElement>("[data-variation]");
    const longWallViews = document.querySelector<HTMLElement>("#long-wall-views");
    const wallTypeViews = document.querySelector<HTMLElement>("#wall-type-views");
    const gateViews = document.querySelector<HTMLElement>("#gate-views");
    const governmentViews = document.querySelector<HTMLElement>("#government-views");
    const defaultView = "buildings";
    let view: keyof typeof views = defaultView;
    let detail: keyof typeof blocks = "city";
    let selectedBuilding: BuildingKind | undefined;
    let selectedCourt: ResidentialCourtKind | undefined;
    let variationMode: keyof typeof variationRows = "varied";
    const lineup = (): readonly BuildingKind[] | undefined => {
        const key = view === "buildingSides" ? "buildings" : view;
        return Object.hasOwn(lineupKinds, key) ? lineupKinds[key as keyof typeof lineupKinds] : undefined;
    };
    const isBuildingView = () => Boolean(lineup());
    const isLongWallView = () => view === "longCityWall" || view === "longCityWallEye" || view === "longCityWallInner";
    const wallSampleKey = () => {
        if (view === "galleryWallOuter") return "galleryWall";
        if (view === "brickGate") return "brickFacingWall";
        if (view === "redSkirtGate") return "redSkirtWall";
        return view;
    };
    const isWallTypeView = () => view === "wallTypes" || Object.hasOwn(wallSamples, wallSampleKey());
    const isGateView = () => view === "gates" || view === "cityGates" || view === "enclosureGates" || view === "estateGates";
    const isCommerceLineup = () => view === "commerce" || view === "commerceSides" || view === "commerceSpecial";
    const isCommerceView = () => isCommerceLineup() || view === "commerceStreet" || view === "commerceCourt";
    const isGovernmentView = () => Object.hasOwn(governmentModels, view);
    function updateModel() {
        const isBlock = view === "block";
        const isPlinths = view === "plinths";
        const isPalacePlinths = view === "palacePlinths";
        const isRoofs = view === "roofs";
        const isLayered = view === "layeredRoofs";
        const isPalaceWalls = view === "palaceWalls";
        const isBuildings = isBuildingView();
        const isOpenBuildings = view === "openBuildings";
        const isVariations = view === "variations";
        const isCityWall = view === "cityWall";
        const isCityGates = view === "cityGates";
        const isEnclosureGates = view === "enclosureGates";
        const isEstateGates = view === "estateGates";
        const isLongWall = isLongWallView();
        surface.visible = !isCityWall;
        surface.position.y = view === "houseCourts" ? -2.5 : -0.01;
        surface.scale.setScalar(view === "houseCourts" ? 2 : 1);
        lane.visible = isBlock;
        plinths.visible = isPlinths;
        palacePlinths.visible = isPalacePlinths;
        roofs.visible = isRoofs;
        layeredRoofs.visible = isLayered;
        palaceWalls.visible = isPalaceWalls;
        wallTypes.visible = isWallTypeView();
        for (const [key, model] of Object.entries(wallSamples)) model.visible = view === "wallTypes" || key === wallSampleKey();
        if (wallTypeViews) wallTypeViews.hidden = !wallTypes.visible;
        cityWall.visible = isCityWall;
        gates.visible = isGateView();
        cityGates.visible = view === "gates" || isCityGates;
        enclosureGates.visible = view === "gates" || isEnclosureGates;
        estateGates.visible = view === "gates" || isEstateGates;
        if (gateViews) gateViews.hidden = !gates.visible;
        longWall.visible = isLongWall;
        if (longWallViews) longWallViews.hidden = !isLongWall;
        buildings.visible = view === "buildings" || view === "buildingSides";
        palaceBuildings.visible = view === "palaceBuildings";
        houseCourts.visible = view === "houseCourts";
        if (courtControls) courtControls.hidden = !houseCourts.visible;
        if (courtSelect) courtSelect.value = selectedCourt ?? "";
        courtRoads.visible = !selectedCourt;
        for (const [kind, court] of courtModels) court.visible = !selectedCourt || kind === selectedCourt;
        houseLane.visible = view === "houseLane";
        openBuildings.visible = isOpenBuildings;
        commerce.visible = view === "commerce" || view === "commerceSides";
        commerceSpecial.visible = view === "commerceSpecial";
        commerceStreet.visible = view === "commerceStreet";
        commerceCourt.visible = view === "commerceCourt";
        for (const [key, model] of Object.entries(governmentModels)) model.visible = key === view;
        if (governmentViews) governmentViews.hidden = !isGovernmentView();
        moreBuildings.visible = view === "moreBuildings";
        for (const [mode, group] of Object.entries(variationRows)) group.visible = isVariations && mode === variationMode;
        if (variationControls) variationControls.hidden = !isVariations;
        for (const button of variationButtons) button.setAttribute("aria-pressed", String(button.dataset.variation === variationMode));
        for (const [kind, model] of familyModels) model.visible = !selectedBuilding || kind === selectedBuilding;
        if (plinthLegend) plinthLegend.hidden = !isPlinths;
        if (palacePlinthLegend) palacePlinthLegend.hidden = !isPalacePlinths;
        if (buildingLegend) buildingLegend.hidden = !isBuildings;
        for (const button of buildingButtons) {
            const kind = button.dataset.building as BuildingKind | "";
            button.hidden = Boolean(kind) && !lineup()?.includes(kind as BuildingKind);
            button.setAttribute("aria-pressed", String((kind || undefined) === selectedBuilding));
        }
        if (blockPalette) blockPalette.hidden = !isBlock;
        if (blockDetail) blockDetail.hidden = !isBlock;
        for (const key of ["city", "study"] as const) {
            blocks[key].block.visible = isBlock && detail === key;
        }
        for (const button of detailButtons) {
            button.setAttribute("aria-pressed", String(button.dataset.detail === detail));
        }
        const version = detail === "city" ? "全城轻量版" : "上一版";
        if (canvasCaption) {
            canvasCaption.textContent = isBuildings ? (selectedBuilding
                ? `${BUILDING_PRESETS[selectedBuilding].label} · 墙身 ${BUILDING_PRESETS[selectedBuilding].width} × ${BUILDING_PRESETS[selectedBuilding].depth} 米。`
                : view === "moreBuildings" ? "从左到右：礼仪堂、横长廊屋、攒尖小阁、歇山高阁。观看不同用途的体块和屋顶轮廓。"
                : view === "palaceBuildings" ? "左为宫殿配殿，右为宫殿主殿。此处独立对照既有宫殿样板，不列入民房。"
                : view === "buildingSides" ? "低檐小屋收檐，宽裕正屋的山面深出檐，官宅的短廊用两柱托住，贵族正堂的单檐歇山罩住侧廊。暖土、米灰墙和冷暖灰瓦是展示配色。"
                : "从左到右：低檐小屋、普通民居、宽裕宅院正屋、官宅正堂、贵族宅第正堂、两层院楼。中段前廊与绕到两侧的深廊不同；楼层不代表等级。")
                : isOpenBuildings ? "从左到右：窄直廊、宽直廊、四柱方亭、六柱长亭、三开间敞厅。同尺度横向并排，柱间全开敞。"
                : view === "houseCourts" ? selectedCourt
                    ? selectedCourt === "doubleCourt"
                        ? "前后双主院宅第 · 82 × 105 米。前堂会客、后院起居。东侧巷道通亭庭与家务院，穿侧门可绕过后正屋进入曲池后园。"
                    : selectedCourt === "multiRouteEstate"
                        ? "三路大宅园 · 118 × 136 米。临街三间门屋，内院设乌头门。横巷连起中路主院、西路起居院和东路环池园；后庭另有赏花廊和小亭。"
                    : selectedCourt === "rearGarden"
                        ? "后园跨池宅第 · 61 × 67 米。两门与正堂同轴，横向前院之后是东西厢房相向的主院。东侧另设家务院与起居区，绕正堂可进后园。格局参考洛阳恭安坊住宅遗址。"
                        : `${RESIDENTIAL_COURTS[selectedCourt].label} · ${RESIDENTIAL_COURTS[selectedCourt].width} × ${RESIDENTIAL_COURTS[selectedCourt].depth} 米 · 展示样板`
                    : "十种住宅院落同尺度俯看。近排为七种小院与一般宅第；远排从左到右：后园跨池宅第、前后双主院宅第、三路大宅园。可选单院近看。"
                : view === "houseLane" ? "用行人高度看同三套住宅的沿街一面：门屋和单层檐口形成街边，较大的正堂与两层院楼退到后面。"
                : view === "commerce" ? "从左到右：窄面小铺、通面连铺、前铺后院、开敞市棚、宴饮乐坊。各铺用真实开敞面，乐坊以有顶二层挑廊和栏杆辨识。"
                : view === "commerceSides" ? "墙身四面同色，不再特意刷白侧墙。瓦口保留深陶灰，檐底用素木褐；不是遗址原色。"
                : view === "commerceSpecial" ? "从左到右：青旗酒铺、彩缬铺、煎茶铺、庭院听乐堂。用酒旗、染布、敞面茶席和进院见厅来区分，不靠整面墙上色。"
                : view === "commerceStreet" ? "同街对照：灰瓦土墙民房、挂布的彩缬铺、悬帘的宴饮乐坊、挂青旗的酒铺，以及敞面煎茶铺。"
                : view === "commerceCourt" ? "穿过前铺之间的口子进入留空的庭院，尽头是一座抬高的敞厅。帘子只遮两侧，保留中间视线；布局是展示假设。"
                : view === "government" ? "同尺度从左到右：京县县廨（窄门对厅）、京兆府廨（主院与侧院分入口）、皇城中央署院（前庭分流，两翼厅屋成列）。布局、尺度与配色是展示假设。"
                : view === "governmentStreet" ? "同街同光对照：宅院正堂、京县县廨、普通民房。县廨用围墙夹出独立门屋，深檐和赭红柱架在高石台上；民房仍以临街墙面和低檐为主。"
                : view === "governmentGate" ? "万年县廨有「门窄」的记载，实际宽度和开间不明。这里用深檐、素额和一对墙墩突出窄门；门内铺地展宽，对着正厅的四级踏步。其余均为展示设计。"
                : view === "governmentPrefecture" ? "京兆府设有分曹办事的属官。样板用独立侧门与侧院表达分工，分院位置与数量并无史料证实。"
                : view === "governmentCentral" ? "以尚书省为制度参照：由前庭分流到两翼反复排列的办公厅屋；不是尚书省实测平面，也不把六部直接画成六院。"
                : isVariations ? "五栋民房使用同一规格。轻微变化只改屋面起坡和墙面明暗；机位、光照、占地、台基不变。"
                : isPalacePlinths ? `单踏道保留 18 米宽；双、三踏道台身加宽至 24 米，进深均为 10 米。双踏道中间净距 ${stepGap(palacePlinthSpecs[1])} 米；三踏道两侧净距各 ${stepGap(palacePlinthSpecs[2])} 米。`
                : isPlinths ? "五档展示样板，从普通民房到宫殿主殿。台身同宽同深，高度由调用方分别指定，不是唐代官阶定制。"
                : isRoofs ? "从左至右：悬山两坡、单坡、歇山、单檐庑殿、方攒尖、太极宫正殿重檐。灰陶素色与暖土墙分开，檐底以深浅表现轻重；配色不代表唐代等级。"
                : isLayered ? "左：工厂单檐庑殿；右：等比缩放的太极宫默认正殿屋盖，保留上下檐、檐间墙身、正脊和默认青灰配色。"
                : isPalaceWalls ? "左：配殿暖灰白墙；右：主殿正面暖棕红，侧背仍为暖灰白。都是不开洞的墙身样板，不是遗址复原。"
                : view === "wallTypes" ? "同尺度对照 · 前排：素夯坊墙、白灰殿墙断面、局部包砖墙段、回廊围合院墙。后排：土坯墙、整砌砖墙、红色墙裙试件、木栅栏。可逐项近看。"
                : view === "wardWall" ? "安仁坊西北角发掘见墙基宽 2.85 米。本件用该宽度示意基脚；地上墙高、收分、素土表面及门位均为展示假设。直墙连续转角，坊门另设。"
                : view === "plasterWall" ? "含元殿夯土墙有内外抹白灰的资料。本件两面单独覆灰，端部露出夯土墙芯以说明层次；断面尺寸为展示假设。"
                : view === "brickGate" ? "丹凤门门墩角部见局部砖砌及包砖痕迹。独立墙段只示意墙脚的灰砖覆面，砖缝随收分排列；包砖范围与排法为展示假设。"
                : view === "galleryWall" || view === "galleryWallOuter" ? "参考敦煌壁画中的廊墙关系：院内是开敞柱列，廊端可通行；院外是一面连续实墙，遮住墙后柱列。廊跨、墙厚和屋顶为展示假设。"
                : view === "adobeWall" ? "唐朝墩佛寺遗址所见土坯砌筑的异地参照。土坯块逐层错缝，端头可见全厚砌体。砌法及尺寸为示意；普通长安坊墙没有这一做法的确证。"
                : view === "masonryWall" ? "长安小雁塔提供砖砌建筑的例证。试件展示整厚砖砌断面，与夯土表面的包砖不同；并非塔身实测，也不代表普通坊墙。"
                : view === "redSkirtGate" ? "丹凤门发掘记录一处门道隔墙的红色墙裙。独立试件只展示单侧墙脚的红色饰面；高度、色值和范围为展示假设。"
                : view === "timberFence" ? "敦煌壁画所见木栅的示意：立柱与横枋支承疏排栅条，保持通透。构架尺寸和栅条间距为展示假设。"
                : isCityWall ? "外郭城墙试件：左侧直墙接门墩，右侧墙身连续转角并随地面升高。示意断面基宽 10 米、顶宽 6.6 米、墙身高 7 米；收分、墙高和门道都不是遗址实测。"
                : view === "gates" ? "同尺度对照 · 前排：六款坊门与普通院门；中排：三款高规格宅门；后排：四款城门。可分组近看。均为展示样板，不是唐代等级表。"
                : isCityGates ? "从左到右：小门、普通城门、重要城门、主轴大门。对照门道为 1、1、3、5 条；门道数可独立配置。四档为展示样板，不是唐代城门分级。"
                : isEnclosureGates ? "从左到右：四柱坊门、三开间坊门、简式院门、门罩式院门、门屋式院门、深廊式院门。三开间坊门两侧有值房；深廊式院门的屋脊沿通道走。均为展示样板。"
                : isEstateGates ? "从左到右：三间宅门（只走明间，板门退在檐廊后）、乌头门＋门屋（屋外另立无屋盖柱枋门）、三间宅门＋独立侧门。三间与乌头门见《唐六典》；柱头、前后组合与侧门布局均为展示推演。"
                : isLongWall ? `${LONG_WALL_LENGTH} 米普通直墙：墙顶外沿设垛口，城内坡道接上墙顶。均为展示样板，非遗址实测。`
                : `${version} · 24 栋 · 切换模型或配色不改变机位与光照。`;
        }
    }
    function show(next: keyof typeof views) {
        if (view !== next) {
            selectedBuilding = undefined;
            selectedCourt = undefined;
        }
        view = next;
        if (selectedBuilding && !lineup()?.includes(selectedBuilding)) selectedBuilding = undefined;
        const isBlock = view === "block";
        updateModel();
        const isBuildings = isBuildingView();
        const isLongWall = isLongWallView();
        const wide = isBlock || view === "plinths" || view === "palacePlinths" || view === "roofs" || view === "layeredRoofs" || view === "palaceWalls";
        const isResidentialSite = view === "houseCourts" || view === "houseLane";
        const isWallTypes = isWallTypeView();
        const large = isBlock || view === "palacePlinths" || view === "roofs" || isBuildings || isResidentialSite || view === "openBuildings" || view === "variations" || view === "cityWall" || isGateView() || isLongWall || isWallTypes || isCommerceView() || isGovernmentView();
        const courtPreset = view === "houseCourts" && selectedCourt ? RESIDENTIAL_COURTS[selectedCourt] : undefined;
        const shadowSize = courtPreset ? Math.max(courtPreset.width, courtPreset.depth) * 0.76 : view === "houseCourts" ? 173
            : isLongWall || buildings.visible || view === "government" || isResidentialSite ? 85 : isBuildings || isGateView() ? 68 : large ? 45 : wide ? 32 : 10;
        Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, far: view === "houseCourts" ? 650 : large ? 210 : 42 });
        sun.shadow.camera.updateProjectionMatrix();
        sun.position.set(-9, 14, 9).multiplyScalar(view === "houseCourts" ? (courtPreset ? 9 : 16) : large ? 4 : 1);
        sun.target.position.set(0, 0, 0);
        controls.maxDistance = view === "houseCourts" ? 365 : large ? 170 : wide ? 70 : 38;
        for (const button of paletteButtons) button.disabled = !isBlock;
        const [x, y, z, tx, ty, tz] = views[view];
        camera.position.set(x, y, z);
        controls.target.set(tx, ty, tz);
        if (view === "houseCourts" && !selectedCourt) {
            sun.target.position.z = tz;
            sun.position.z += tz;
        }
        if (view === "houseCourts" && selectedCourt) {
            const center = courtModels.get(selectedCourt)!.position;
            const { width, depth } = RESIDENTIAL_COURTS[selectedCourt];
            const span = Math.max(width, depth);
            camera.position.copy(center).add(new THREE.Vector3(span * 0.45, span * 1.15, span * 1.08));
            controls.target.copy(center);
            sun.target.position.copy(center);
            sun.position.add(center);
        }
        const wallKey = wallSampleKey();
        if (Object.hasOwn(wallSamples, wallKey)) {
            const center = wallSamples[wallKey as keyof typeof wallSamples].position;
            camera.position.add(center);
            controls.target.add(center);
        }
        if (isBuildings && selectedBuilding) {
            const model = familyModels.get(selectedBuilding)!;
            const plan = familyPlans.get(selectedBuilding)!;
            const scale = plan.bounds.width;
            const midY = (plan.wallTop + plan.roof.rise) * 0.43;
            const center = model.getWorldPosition(new THREE.Vector3());
            camera.position.copy(center).add(new THREE.Vector3(scale * 0.72, midY + scale * 0.42, scale * 1.52));
            controls.target.copy(center).add(new THREE.Vector3(0, midY, 0));
        }
        for (const button of buttons) {
            const active = button.dataset.view === view || (isLongWall && button.dataset.wallEntry !== undefined) || (isWallTypes && button.dataset.wallTypeEntry !== undefined) || (isGateView() && button.dataset.gateEntry !== undefined) || (isGovernmentView() && button.dataset.governmentEntry !== undefined);
            button.setAttribute("aria-pressed", String(active));
        }
        controls.update();
        size();
    }
    controls.addEventListener("change", render);
    new ResizeObserver(size).observe(canvas);
    for (const button of buttons) button.addEventListener("click", () => show(button.dataset.view as keyof typeof views));
    for (const button of buildingButtons) button.addEventListener("click", () => {
        selectedBuilding = (button.dataset.building || undefined) as BuildingKind | undefined;
        if (isBuildingView()) show(view);
    });
    courtSelect?.addEventListener("change", () => {
        selectedCourt = (courtSelect.value || undefined) as ResidentialCourtKind | undefined;
        show("houseCourts");
    });
    for (const button of variationButtons) button.addEventListener("click", () => {
        variationMode = button.dataset.variation === "uniform" ? "uniform" : "varied";
        updateModel();
        render();
    });
    for (const button of paletteButtons) {
        button.addEventListener("click", () => {
            for (const block of Object.values(blocks)) block.setGroupedColors(button.dataset.palette === "grouped");
            for (const item of paletteButtons) item.setAttribute("aria-pressed", String(item === button));
            render();
        });
    }
    for (const button of detailButtons) {
        button.addEventListener("click", () => {
            detail = button.dataset.detail === "study" ? "study" : "city";
            updateModel();
            render();
        });
    }
    const initial = new URLSearchParams(location.search).get("view");
    const court = new URLSearchParams(location.search).get("court") as ResidentialCourtKind | null;
    show(initial === "lane" ? "block" : initial && Object.hasOwn(views, initial) ? initial as keyof typeof views : defaultView);
    if (initial === "houseCourts" && court && courtModels.has(court)) {
        selectedCourt = court;
        show("houseCourts");
    }
}

const sections = {
    building: (root: HTMLElement) => preview(root.querySelector("canvas")!),
    vegetation: async (root: HTMLElement) => {
        const { mountVegetationPreview } = await import("../vegetation/main.ts");
        mountVegetationPreview(root);
    },
    water: async (root: HTMLElement) => {
        const { mountWaterPreview } = await import("../water/main.ts");
        mountWaterPreview(root);
    },
    garden: async (root: HTMLElement) => {
        const { mountGardenPreview } = await import("../garden/main.ts");
        mountGardenPreview(root);
    },
    canals: async (root: HTMLElement) => {
        const { mountStreetCanalPreview } = await import("../street-canals/main.ts");
        mountStreetCanalPreview(root);
    },
    roads: async (root: HTMLElement) => {
        const { mountRoadPreview } = await import("../roads/main.ts");
        mountRoadPreview(root);
    },
};
type Section = keyof typeof sections;
type LandscapeView = Exclude<Section, "building" | "roads">;
const panels = (Object.keys(sections) as Section[]).map((id) => ({
    id,
    panel: document.querySelector<HTMLElement>(`#${id}-section`)!,
    button: document.querySelector<HTMLButtonElement>(`#${id}-section-button`)!,
}));
const landscapePanel = document.querySelector<HTMLElement>("#landscape-section")!;
const landscapeButton = document.querySelector<HTMLButtonElement>("#landscape-section-button")!;
const buildingUrl = new URL(location.href);
const initialView = buildingUrl.searchParams.get("view");
const initialSection: Section = initialView === "landscape" ? "garden"
    : initialView && Object.hasOwn(sections, initialView) ? initialView as Section : "building";
if (initialSection !== "building") buildingUrl.searchParams.delete("view");
let lastLandscape: LandscapeView = "garden";
const started = new Set<Section>();

async function selectSection(section: Section) {
    const isLandscape = section !== "building" && section !== "roads";
    if (isLandscape) lastLandscape = section;
    landscapePanel.hidden = !isLandscape;
    landscapeButton.setAttribute("aria-pressed", String(isLandscape));
    for (const { id, panel, button } of panels) {
        panel.hidden = id !== section;
        const pressed = id === section;
        button.setAttribute("aria-pressed", String(pressed));
    }
    const url = new URL(buildingUrl);
    if (section !== "building") url.searchParams.set("view", section === "garden" ? "landscape" : section);
    if (url.href !== location.href) history.replaceState(history.state, "", url);
    if (started.has(section)) return;
    started.add(section);
    const { panel } = panels.find(({ id }) => id === section)!;
    try {
        await sections[section](panel);
    } catch (error) {
        console.warn(`${section} study preview:`, error);
        panel.querySelector<HTMLElement>("[role=status]")!.hidden = false;
    }
}

for (const { id, button } of panels) button.addEventListener("click", () => void selectSection(id));
landscapeButton.addEventListener("click", () => void selectSection(lastLandscape));
void selectSection(initialSection);
