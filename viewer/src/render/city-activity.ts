import * as THREE from 'three';
import type { Hour } from './environment';
import { activityHeight, activityPose, activityPresent, makeActivityActors, makeActivityRoutes,
  type ActivityPose } from '../world/city/activity';
import type { Ward } from '../world/layout/layout';

// One draw per shared primitive, independent of the number of actors.
export class CityActivity {
  private readonly actors;
  private readonly pools: THREE.InstancedMesh[] = [];
  private readonly root = new THREE.Object3D();
  private readonly part = new THREE.Object3D();
  private readonly matrix = new THREE.Matrix4();
  private readonly colors = new Map<string, THREE.Color>();
  private readonly frustum = new THREE.Frustum();
  private readonly bounds = new THREE.Sphere();
  private readonly pose: ActivityPose = { x: 0, z: 0, angle: 0, stride: 0, distance: 0, stopped: true };
  private readonly group = new THREE.Group();
  private count = 0;
  private clock = 0;

  constructor(scene: THREE.Scene, wards: Ward[],
    private readonly roadHeight: (x: number, z: number) => number) {
    const routes = makeActivityRoutes(wards);
    this.actors = makeActivityActors(routes);
    const capacity = [0, 0, 0, 0, 0, 0, 0];
    for (const { kind, count } of routes) {
      const parts = kind === 'cart' ? [19, 0, 2, 2, 0, 1, 0]
        : kind === 'pack' ? [10, 0, 2, 0, 0, 1, 0]
        : kind === 'boat' ? [4, 2, 1, 0, 1, 0, 2]
        : [kind === 'porter' ? 7 : 4, 2, 1, 0, 0, 1, 0];
      for (const [i, total] of parts.entries()) capacity[i]! += total * count;
    }
    const material = new THREE.MeshLambertMaterial();
    const shadow = new THREE.MeshBasicMaterial({
      color: '#483a28', transparent: true, opacity: 0.23, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    const wake = new THREE.MeshBasicMaterial({
      color: '#d6dbcf', transparent: true, opacity: 0.44, depthWrite: false,
    });
    const geometries = [
      new THREE.BoxGeometry(),
      new THREE.CylinderGeometry(0.33, 0.5, 1, 6, 1),
      new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateZ(Math.PI / 2),
      new THREE.CylinderGeometry(0.5, 0.35, 1, 6),
      new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2),
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    ];
    for (const [index, geometry] of geometries.entries()) {
      const mesh = new THREE.InstancedMesh(geometry, index === 5 ? shadow : index === 6 ? wake : material,
        capacity[index]!);
      mesh.count = 0;
      mesh.frustumCulled = false; // Individually culled below, including actors from distant wards.
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (index < 5) {
        mesh.setColorAt(0, new THREE.Color());
        mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
      }
      mesh.name = ['衣袖车具', '衣身', '头部', '车轮', '船体', '接地阴影', '船尾水纹'][index]!;
      this.group.add(mesh);
      this.pools.push(mesh);
    }
    this.group.name = '全城动态 · 行人车马与曲江舟船';
    scene.add(this.group);
  }

  get visibleActors() { return this.count; }
  setEnabled(enabled: boolean) {
    this.group.visible = enabled;
    if (!enabled) this.count = 0;
  }

  update(camera: THREE.PerspectiveCamera, dt: number, hour: Hour) {
    if (!this.group.visible) return;
    this.clock += dt;
    for (const mesh of this.pools) mesh.count = 0;
    this.count = 0;
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix);
    const pose = this.pose;
    for (const actor of this.actors) {
      if (!activityPresent(actor, hour)) continue;
      activityPose(actor, this.clock, pose);
      const { surface, kind } = actor.route;
      this.bounds.center.set(pose.x, typeof surface === 'number' ? surface + 1 : surface === 'palace' ? 11 : 2, pose.z);
      this.bounds.radius = kind === 'cart' || kind === 'boat' ? 6 : 3;
      if (!this.frustum.intersectsSphere(this.bounds)) continue;
      const distance = camera.position.distanceTo(this.bounds.center);
      if (distance > 4100) continue;
      const detail = distance < 500;
      const y = activityHeight(surface, pose.x, pose.z, this.roadHeight);
      if (y === undefined) continue;
      const scale = actor.scale * THREE.MathUtils.lerp(1, 1.85,
        THREE.MathUtils.smoothstep(distance, 180, 1800));
      this.root.position.set(pose.x, y, pose.z);
      this.root.rotation.set(0, pose.angle, 0);
      this.root.scale.setScalar(scale);
      this.root.updateMatrix();
      const { stride } = pose;
      if (kind === 'boat') {
        const stroke = pose.stopped ? 0 : Math.sin(this.clock * 2.7 + actor.phase * 6);
        this.emit(4, '#795640', 0, 0.06, 0, 1.5, 0.45, 4.7);
        this.emit(0, '#a98157', 0, 0.3, 0.16, 0.82, 0.12, 2.7);
        this.person(actor.tint, 0, -0.5, 0.28, stroke * 0.24, detail, false, true);
        this.emit(0, '#8d6c4e', 0.77, 0.51, -0.5, 1.9, 0.06, 0.12, 0, stroke * 0.3);
        if (!pose.stopped) for (const sign of [-1, 1]) {
          this.emit(6, '#fff', sign * 0.75, 0.018, -3.5, 0.08, 1, 2.25, 0, -sign * 0.36);
        }
      } else {
        if (detail) this.emit(5, '#fff', 0, 0.026, kind === 'cart' ? -0.8 : 0,
          kind === 'cart' ? 1.9 : 0.88, 1, kind === 'cart' ? 4.9 : kind === 'pack' ? 2.6 : 0.96);
        if (kind === 'pack' || kind === 'cart') {
          this.animal(actor.tint, stride, kind === 'cart', pose.distance, detail);
        } else {
          this.person(kind === 'guard' ? '#65505c' : actor.tint, 0, 0, 0, stride, detail, kind === 'guard');
          if (kind === 'porter') {
            this.emit(0, '#8b6c47', 0, 1.43, -0.13, 1.42, 0.065, 0.055, 0, 0, stride * 0.085);
            for (const sign of [-1, 1]) {
              this.emit(0, '#ac875f', sign * 0.56, 0.92 + sign * stride * 0.06, -0.14, 0.38, 0.39, 0.36);
            }
          }
        }
      }
      this.count++;
    }
    for (const mesh of this.pools) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, mesh.count * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private emit(index: number, tint: string, x: number, y: number, z: number,
    w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    const mesh = this.pools[index]!;
    this.part.position.set(x, y, z);
    this.part.rotation.set(rx, ry, rz);
    this.part.scale.set(w, h, d);
    this.part.updateMatrix();
    this.matrix.multiplyMatrices(this.root.matrix, this.part.matrix);
    mesh.setMatrixAt(mesh.count, this.matrix);
    if (index < 5) {
      let color = this.colors.get(tint);
      if (!color) this.colors.set(tint, color = new THREE.Color(tint));
      mesh.setColorAt(mesh.count, color);
    }
    mesh.count++;
  }

  private person(tint: string, x: number, z: number, y: number,
    stride: number, detail: boolean, guard: boolean, seated = false) {
    const bob = Math.abs(stride) * 0.046;
    const h = seated ? 0.8 : 1.12;
    this.emit(1, tint, x, y + h + bob, z, 0.68, seated ? 0.56 : 1.08, 0.5);
    this.emit(2, '#ba8e70', x, y + h + 0.62 + bob, z + 0.035, 0.35, 0.38, 0.35);
    this.emit(1, guard ? '#393644' : '#413c35', x, y + h + 0.75 + bob, z, 0.37, guard ? 0.24 : 0.14, 0.36);
    if (detail) for (const sign of [-1, 1]) {
      if (!seated) {
        this.emit(0, '#403a38', x + sign * 0.14, y + 0.27, z + sign * stride * 0.13,
          0.15, 0.52, 0.19, -sign * stride * 0.54);
      }
      if (detail) this.emit(0, tint, x + sign * 0.28, y + h + 0.1 + bob, z - sign * stride * 0.1,
        0.16, 0.44, 0.19, sign * stride * 0.62);
    }
  }

  private animal(tint: string, stride: number, cart: boolean, travel: number, detail: boolean) {
    const hide = cart ? '#846449' : '#9d8672';
    this.emit(2, hide, 0, 1.12, 0.34, 0.92, 0.91, 1.67);
    this.emit(0, hide, 0, 1.43, 0.98, 0.32, 0.65, 0.37, 0.35);
    this.emit(2, hide, 0, 1.73, 1.18, 0.37, 0.39, 0.62, -0.25);
    if (detail) this.emit(0, '#51463c', 0, 0.93, -0.54, 0.15, 0.61, 0.13, 0.34 + stride * 0.13);
    for (const side of [-1, 1]) {
      if (detail) this.emit(0, hide, side * 0.11, 1.97, 1.12, 0.10, 0.26, 0.09, -0.16, 0, side * 0.16);
      for (const end of [-1, 1]) {
        const gait = side * end * stride;
        this.emit(0, hide, side * 0.26, 0.46, 0.38 + end * 0.51 + gait * 0.13,
          0.13, 0.86, 0.14, -gait * 0.55);
      }
      if (!cart) this.emit(0, tint, side * 0.41, 1.08, 0.24, 0.39, 0.55, 0.72, 0, 0, side * 0.09);
      else {
        this.emit(0, '#785439', side * 0.39, 0.84, -0.92, 0.1, 0.1, 2.32);
        this.emit(3, '#4d4439', side * 0.88, 0.59, -2.02, 0.18, 1.16, 1.16);
        if (detail) for (let i = 0; i < 3; i++) {
          this.emit(0, '#ae8562', side * 0.978, 0.59, -2.02, 0.022, 0.87, 0.045,
            travel * 1.7 + i * Math.PI / 3);
        }
      }
    }
    if (cart) {
      this.emit(0, '#915e37', 0, 0.87, -2, 1.59, 0.22, 1.65);
      this.emit(0, tint, -0.33, 1.17, -2.28, 0.59, 0.55, 0.72);
      this.emit(0, '#ac8b65', 0.29, 1.23, -1.75, 0.65, 0.66, 0.81);
    }
  }
}
