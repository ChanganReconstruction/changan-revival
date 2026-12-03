import * as THREE from "three";
import { getWallGeometry } from "../../../world/architecture/components/wall-factory.ts";
import { buildCourtyardGate, buildEstateGatehouse, buildEstateGateWithSideGate, buildTwoStageEstateGate, buildWardGate, buildWardHallGate, planCourtyardGate, planWardGate, planWardHallGate } from "../../../world/architecture/prototypes/enclosure-gates.ts";

export function buildEnclosureGateSamples(tileMaterial: THREE.Material) {
    const earth = new THREE.MeshStandardMaterial({ color: "#b09a7a", roughness: 0.94 });
    const samples = [
        { model: buildWardGate({}, tileMaterial), plan: planWardGate(), height: 3.05, width: 2.5 },
        { model: buildWardHallGate({}, tileMaterial), plan: planWardHallGate(), height: 3.05, width: 2.5 },
        { model: buildCourtyardGate("frame"), plan: planCourtyardGate("frame"), height: 2.18, width: 1.65 },
        { model: buildCourtyardGate("canopy", {}, tileMaterial), plan: planCourtyardGate("canopy"), height: 2.18, width: 1.65 },
        { model: buildCourtyardGate("roofed", {}, tileMaterial), plan: planCourtyardGate("roofed"), height: 2.25, width: 1.65 },
        { model: buildCourtyardGate("passage", {}, tileMaterial), plan: planCourtyardGate("passage"), height: 2.25, width: 1.65 },
    ];
    return samples.map(({ model, plan, height, width }) => {
        const thickness = Math.min(plan.postDepth, 0.4);
        for (const [edge, sign] of [[plan.joins.left, -1], [plan.joins.right, 1]] as const) {
            const wall = new THREE.Mesh(getWallGeometry({ width, height, thickness }), earth);
            wall.name = "示意接墙";
            wall.castShadow = wall.receiveShadow = true;
            wall.position.set(edge + sign * width / 2, 0, plan.joins.z + thickness / 2);
            model.add(wall);
        }
        const bounds = new THREE.Box3().setFromObject(model);
        return { model, width: bounds.max.x - bounds.min.x, front: plan.joins.z };
    });
}

export function buildEstateGateSamples(tileMaterial: THREE.Material) {
    return [buildEstateGatehouse, buildTwoStageEstateGate, buildEstateGateWithSideGate].map((build) => {
        const gate = build({}, tileMaterial);
        const bounds = new THREE.Box3().setFromObject(gate);
        const model = new THREE.Group();
        model.name = gate.name;
        // Centre the footprint for the common lineup, including the asymmetric side-gate sample.
        gate.position.x = -(bounds.min.x + bounds.max.x) / 2;
        model.add(gate);
        return { model, width: bounds.max.x - bounds.min.x, front: bounds.max.z };
    });
}
