import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createMaterials } from '../../render/materials';
import { hanyuanRoofMaterial } from '../../render/hanyuan-roof';
import { Environment, type Hour } from '../../render/environment';
import { CityActivity } from '../../render/city-activity';
import { createCity } from '../../world/city/city';
import { BASIN_ORBIT_LIMIT, CITY, CITY_ORBIT_LIMIT, VIEWS, type Ward } from '../../world/layout/layout';
import { adjacentView, matchesView, viewGroups, viewKeys } from './view-guide';
import { DAMING_WALL, DANFENG_AVENUE, IMPERIAL, NORTHERN_WARDS, TAIJI } from '../../world/layout/northern-layout';
import { makeSceneLabels } from '../../world/landmarks/landmark-labels';
import { districtFor } from '../../world/wards/districts';
import { parseRenderScale, renderDimensions, type RenderScale } from '../../render/resolution';
import { PAGODAS } from '../../world/landmarks/temple-pagodas';
import { createJianfusiDemo } from './jianfusi-demo';
import { createGroundWalk } from './ground-walk';
import { WALK_ENTRIES } from '../../world/landmarks/hanyuan-walk';

const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`未找到界面元素：${selector}`);
  return element;
};

interface CityStats {
  fps: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  instances: number;
  buildings: number;
  batches: number;
  loadMs: number;
  view: string;
  quality: string;
  renderedFrames: number;
  shadowUpdates: number;
  idle: boolean;
  gpu: string;
  renderScale: number;
  bufferWidth: number;
  bufferHeight: number;
  vegetationTotal: number;
  vegetationNear: number;
  vegetationMiddle: number;
  vegetationFar: number;
  vegetationUploads: number;
  activeActors: number;
}

declare global {
  interface Window {
    __CHANGAN__?: {
      ready: boolean;
      stats: CityStats;
      setView: (id: string, immediate?: boolean) => void;
      setHour: (hour: Hour) => void;
      setRenderScale: (scale: RenderScale) => void;
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
    };
  }
}

async function start() {
  const started = performance.now();
  const params = new URLSearchParams(location.search);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = $<HTMLCanvasElement>('#world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let renderRequested = true;
  const invalidate = () => { renderRequested = true; };
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  // 公里级鸟瞰提高近裁面精度，避免地形、薄路面与院坪远处深度争抢。
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 5, 25000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 20;
  controls.maxDistance = CITY_ORBIT_LIMIT;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.1;
  controls.zoomSpeed = 0.7;
  controls.panSpeed = 0.7;
  controls.target.set(0, 0, -120);
  controls.addEventListener('change', invalidate);
  const materials = createMaterials();
  const look = params.get('taijiLook');
  // 不选对照版本时，使用远观验收的小院版；显式指定版本时保留各试验的原始参数语义。
  const defaultTaiji = look === null;
  const taijiLook = defaultTaiji ? 'mosaic'
    : look === 'study' || look === 'mass' || look === 'dense' || look === 'mosaic' ? look : 'base';
  const environment = new Environment(scene, materials, taijiLook === 'study',
    taijiLook === 'mosaic' && params.get('taijiLight') === 'side');
  // 先让加载界面完成一帧，再生成城市，避免首屏无反馈。
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  materials.hanyuanRoof = await hanyuanRoofMaterial(params.get('hanyuanRoof'), materials.damingRoof);
  const blocks = params.get('taijiBlocks') ?? (defaultTaiji ? 'accent' : null);
  const doubleEaves = (params.get('taijiEaves') ?? (defaultTaiji ? 'double' : null)) === 'double';
  const grayRoofs = (params.get('taijiRoof') ?? (defaultTaiji ? 'gray' : null)) === 'gray';
  const taijiBlocks = (blocks === 'court' || blocks === 'palette' || blocks === 'both' || blocks === 'accent')
    ? blocks : undefined;
  const pingkangLook = params.get('pingkangLook') === 'linear' ? 'linear' : 'grouped';
  const city = createCity(scene, materials, taijiLook, grayRoofs, taijiBlocks, doubleEaves, pingkangLook);
  const activity = new CityActivity(scene, city.wards, city.roadHeight);
  let activityEnabled = params.get('activity') !== '0' && !reducedMotion;
  let activityHour: Hour = environment.hour;
  let lastActivity = 0;
  let activityDelta = 0;
  function syncActivity() {
    activity.setEnabled(activityEnabled);
    $('#toggle-activity').setAttribute('aria-pressed', String(activityEnabled));
    invalidate();
  }
  $('#toggle-activity').addEventListener('click', () => {
    activityEnabled = !activityEnabled;
    syncActivity();
  });
  syncActivity();
  const jianfusi = createJianfusiDemo($('#jianfusi-demo'), invalidate);

  const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 2 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  ao.updateGtaoMaterial({ radius: 5, thickness: 2, samples: 8, distanceExponent: 1 });
  ao.blendIntensity = 0.6;
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  const stats: CityStats = {
    fps: 0, calls: 0, triangles: 0, geometries: 0, textures: 0,
    instances: city.batches.instances, buildings: city.batches.buildings,
    batches: city.batches.meshes.length + city.vegetation.meshes.length,
    loadMs: 0, view: 'city', quality: 'medium',
    renderedFrames: 0, shadowUpdates: 0, idle: false, gpu: '',
    renderScale: parseRenderScale(params.get('scale')),
    bufferWidth: 0, bufferHeight: 0,
    vegetationTotal: city.vegetation.stats.total,
    vegetationNear: 0, vegetationMiddle: 0, vegetationFar: 0, vegetationUploads: 0, activeActors: 0,
  };
  let renderScale = stats.renderScale as RenderScale;
  const qualitySelect = $<HTMLSelectElement>('#quality');
  const scaleSelect = $<HTMLSelectElement>('#render-scale');
  const mobile = matchMedia('(max-width: 700px)').matches;
  const gl = renderer.getContext();
  const debugRenderer = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = debugRenderer ? String(gl.getParameter(debugRenderer.UNMASKED_RENDERER_WEBGL)) : '';
  const software = /swiftshader|llvmpipe|software/i.test(gpu);
  stats.gpu = gpu;
  const benchmark = params.get('benchmark') === '1';
  // 无独立显卡的环境默认降档，避免阴影和环境遮蔽占满软件光栅器。
  let quality = params.get('q') || (mobile || software ? 'low' : 'medium');
  if (!['low', 'medium', 'high'].includes(quality)) quality = 'medium';

  function resize() {
    invalidate();
    const dprCap = quality === 'high' ? 1.75 : quality === 'medium' ? 1.35 : 1;
    const dimensions = renderDimensions(
      innerWidth, innerHeight, devicePixelRatio, dprCap, renderScale,
    );
    renderer.setPixelRatio(dimensions.pixelRatio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    // 合成器各画质档都同步缓冲尺寸，避免切档后保留旧分辨率。
    composer.setPixelRatio(dimensions.pixelRatio);
    composer.setSize(innerWidth, innerHeight);
    stats.renderScale = renderScale;
    stats.bufferWidth = dimensions.width;
    stats.bufferHeight = dimensions.height;
  }
  function setRenderScale(value: RenderScale) {
    renderScale = value;
    stats.renderScale = value;
    scaleSelect.value = value === 1 ? '1' : value === 0.85 ? '.85' : '.7';
    resize();
  }
  function setQuality(value: string) {
    quality = value;
    stats.quality = value;
    qualitySelect.value = value;
    ao.enabled = value === 'high';
    renderer.shadowMap.enabled = value !== 'low';
    renderer.shadowMap.needsUpdate = true;
    invalidate();
    const shadowSize = value === 'high' ? 4096 : 2048;
    environment.sun.shadow.mapSize.set(shadowSize, shadowSize);
    environment.sun.shadow.map?.dispose();
    environment.sun.shadow.map = null;
    city.batches.updateDetails(camera, quality);
    resize();
  }
  qualitySelect.addEventListener('change', () => setQuality(qualitySelect.value));
  scaleSelect.value = renderScale === 1 ? '1' : renderScale === 0.85 ? '.85' : '.7';
  scaleSelect.addEventListener('change', () => {
    setRenderScale(parseRenderScale(scaleSelect.value));
  });
  addEventListener('resize', resize);

  let flight: {
    start: number; from: THREE.Vector3; to: THREE.Vector3;
    fromTarget: THREE.Vector3; toTarget: THREE.Vector3;
  } | null = null;
  let activeView: string | undefined = 'city';
  function syncOrbitLimit() {
    const limit = activeView === 'basin' ? BASIN_ORBIT_LIMIT : CITY_ORBIT_LIMIT;
    // 飞行或中途接管时留出当前位置，不瞬移；靠近后余量也随距离缩小。
    controls.maxDistance = Math.max(limit, camera.position.distanceTo(controls.target));
  }
  let touring = false;
  let lastTour = 0;
  let labelsEnabled = params.get('labels') !== '0';
  const nav = $('#view-nav');
  const desktop = matchMedia('(min-width: 901px) and (pointer: fine)');
  const interfaceRoot = $('#interface');
  const walkEnter = $<HTMLButtonElement>('#walk-enter');
  const walking = createGroundWalk(canvas, camera, $('#ground-walk'), invalidate, leaveWalk);
  let overview: { position: THREE.Vector3; target: THREE.Vector3; near: number; fov: number } | undefined;
  walkEnter.addEventListener('click', () => {
    if (walking.active || jianfusi.active || walkEnter.hidden) return;
    showPanel();
    clearJianfusiSelection();
    setTour(false);
    flight = null;
    overview = { position: camera.position.clone(), target: controls.target.clone(), near: camera.near, fov: camera.fov };
    controls.enabled = false;
    interfaceRoot.inert = true;
    document.body.classList.add('ground-walking');
    camera.near = 0.18;
    camera.fov = 62;
    camera.updateProjectionMatrix();
    walking.start(activeView ?? 'palace');
  });
  function leaveWalk() {
    if (!overview) return;
    walking.stop();
    camera.position.copy(overview.position);
    controls.target.copy(overview.target);
    camera.near = overview.near;
    camera.fov = overview.fov;
    camera.updateProjectionMatrix();
    overview = undefined;
    controls.enabled = true;
    syncOrbitLimit();
    controls.update();
    interfaceRoot.inert = false;
    document.body.classList.remove('ground-walking');
    walkEnter.focus({ preventScroll: true });
    invalidate();
  }
  const panels = [...document.querySelectorAll<HTMLButtonElement>('[data-panel]')];
  const search = $<HTMLInputElement>('#view-search');
  const tour = $('#tour');
  const statsButton = $('#stats-button');
  const touch = matchMedia('(pointer: coarse)');
  const jianfusiSelection = $('#jianfusi-selection');
  const jianfusiCard = $('.jianfusi-card');
  let selectionTap: { x: number; y: number; at: number } | undefined;
  function clearJianfusiSelection() {
    jianfusiSelection.hidden = true;
    selectionTap = undefined;
  }
  function showJianfusiSelection(x: number, y: number) {
    selectionTap = { x, y, at: performance.now() };
    const style = jianfusiSelection.style;
    style.setProperty('--marker-x', `${x}px`);
    style.setProperty('--marker-y', `${y}px`);
    jianfusiSelection.hidden = false;
    const { offsetWidth: width, offsetHeight: height } = jianfusiCard;
    const margin = 16;
    const gap = 28;
    // 桌面卡片默认在标记右侧，空间不足则翻到左侧，不覆盖点击点。
    const left = x + gap + width <= innerWidth - margin ? x + gap : x - gap - width;
    const top = Math.min(Math.max(margin, y - height / 2), innerHeight - height - margin);
    style.setProperty('--card-x', `${Math.max(margin, left)}px`);
    style.setProperty('--card-y', `${top}px`);
  }
  addEventListener('resize', clearJianfusiSelection);
  $('#jianfusi-enter').addEventListener('click', (event) => {
    if (jianfusiSelection.hidden) return;
    // 触屏底栏若出现在刚才的落点上，不把快速连点当作确认。
    if (event.detail && selectionTap && performance.now() - selectionTap.at < 400
      && Math.hypot(event.clientX - selectionTap.x, event.clientY - selectionTap.y) < 24) return;
    clearJianfusiSelection();
    flight = null;
    setTour(false);
    void jianfusi.open(canvas);
  });
  $('#jianfusi-cancel').addEventListener('click', () => {
    clearJianfusiSelection();
    canvas.focus({ preventScroll: true });
  });

  // 只拾取小雁塔的包围盒，不遍历全城实例。OrbitControls 的拖动不能触发入口。
  const tower = PAGODAS.xiaoyan;
  const towerBounds = new THREE.Box3(
    new THREE.Vector3(tower.x - tower.width / 2, 0, tower.z - tower.width / 2),
    new THREE.Vector3(tower.x + tower.width / 2, tower.height + 2, tower.z + tower.width / 2),
  );
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let tap: { id: number; x: number; y: number } | undefined;
  function hitsTower(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectsBox(towerBounds);
  }
  canvas.addEventListener('pointerdown', (event) => {
    tap = !walking.active && event.isPrimary && event.button === 0 && hitsTower(event)
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 6) {
      tap = undefined;
    }
  });
  canvas.addEventListener('pointercancel', () => { tap = undefined; });
  canvas.addEventListener('pointerup', (event) => {
    const start = tap;
    tap = undefined;
    if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 6
      && hitsTower(event)) showJianfusiSelection(event.clientX, event.clientY);
  });
  const guideGroups = viewGroups.map(({ name, scenes }) => {
    const group = document.createElement('section');
    group.className = 'guide-group';
    const heading = document.createElement('h2');
    heading.textContent = name;
    group.append(heading);
    const items = scenes.map(([id, places]) => {
      const view = VIEWS[id];
      const index = viewKeys.indexOf(id);
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.view = id;
      const number = String(index + 1).padStart(2, '0');
      button.innerHTML = `<span class="nav-number">${number}</span><span><strong>${view.name}</strong>`
        + `<small>${places.split(' ')[0]}</small></span>`;
      button.addEventListener('click', () => chooseView(id));
      group.append(button);
      return { id, places, button };
    });
    nav.append(group);
    return { group, items };
  });
  function filterViews() {
    let any = false;
    for (const { group, items } of guideGroups) {
      for (const { id, places, button } of items) button.hidden = !matchesView(id, places, search.value);
      group.hidden = items.every(({ button }) => button.hidden);
      any ||= !group.hidden;
    }
    $('#view-empty').hidden = any;
  }
  function showPanel(name?: string, restoreFocus = false) {
    const previous = interfaceRoot.dataset.openPanel;
    interfaceRoot.dataset.openPanel = name ?? '';
    for (const button of panels) button.setAttribute('aria-expanded', String(button.dataset.panel === name));
    if (previous === 'guide' && name !== 'guide') {
      search.value = '';
      filterViews();
    }
    if (restoreFocus && previous) panels.find((button) => button.dataset.panel === previous)?.focus();
    if (name === 'guide') {
      nav.querySelector('.active')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      (touch.matches ? $('#close-guide') : search).focus({ preventScroll: true });
    }
    if (name === 'map') {
      const wards = $('#map-wards');
      (wards.querySelector<SVGElement>('.selected') ?? wards.querySelector<SVGElement>('[tabindex="0"]'))
        ?.focus({ preventScroll: true });
    }
  }
  desktop.addEventListener('change', invalidate);
  $('#close-guide').addEventListener('click', () => showPanel(undefined, true));
  for (const button of panels) {
    button.addEventListener('click', () => {
      const name = button.dataset.panel;
      showPanel(interfaceRoot.dataset.openPanel === name ? undefined : name);
    });
  }
  search.addEventListener('input', () => {
    filterViews();
    nav.scrollTop = 0;
  });
  search.addEventListener('keydown', (event) => {
    if (event.isComposing || event.key !== 'Enter') return;
    event.preventDefault();
    nav.querySelector<HTMLButtonElement>('button:not([hidden])')?.click();
  });
  function chooseView(id: string) {
    showPanel(undefined, true);
    setTour(false);
    setView(id);
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('.quick-scenes [data-view]')) {
    button.addEventListener('click', () => chooseView(button.dataset.view!));
  }
  $('#previous-view').addEventListener('click', () => chooseView(adjacentView(activeView, -1)));
  $('#next-view').addEventListener('click', () => chooseView(adjacentView(activeView, 1)));
  function setView(id: string, immediate = false) {
    const view = VIEWS[id];
    if (!view) return;
    leaveWalk();
    clearJianfusiSelection();
    if (id === 'curfew') setHour('night');
    activeView = id;
    camera.near = view.eyeLevel ? 0.35 : 5;
    camera.updateProjectionMatrix();
    walkEnter.hidden = !Object.hasOwn(WALK_ENTRIES, id);
    document.querySelectorAll('[data-ward].selected').forEach((item) => {
      item.classList.remove('selected');
    });
    stats.view = id;
    invalidate();
    const position = new THREE.Vector3(...view.position);
    const lookAt = new THREE.Vector3(...view.target);
    if (immediate || reducedMotion) {
      flight = null;
      camera.position.copy(position);
      controls.target.copy(lookAt);
      syncOrbitLimit();
      controls.update();
      city.batches.updateDetails(camera, quality);
    } else {
      flight = {
        start: performance.now(), from: camera.position.clone(), to: position,
        fromTarget: controls.target.clone(), toTarget: lookAt,
      };
    }
    $('#view-number').textContent = String(viewKeys.indexOf(id) + 1).padStart(2, '0');
    $('#view-name').textContent = view.name;
    $('#current-scene').textContent = view.name;
    $('#view-subtitle').textContent = view.subtitle;
    $('#view-description').textContent = view.description;
    document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
      const active = button.dataset.view === id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'true' : 'false');
    });
  }
  controls.addEventListener('start', () => {
    if (interfaceRoot.dataset.openPanel) showPanel();
    clearJianfusiSelection();
    flight = null;
    setTour(false);
  });
  $('#home').addEventListener('click', (event) => {
    event.preventDefault(); chooseView('city');
  });

  function setHour(hour: Hour) {
    activityHour = hour;
    invalidate();
    renderer.shadowMap.needsUpdate = true;
    environment.setHour(hour);
    city.setNight(hour === 'night');
    document.body.classList.toggle('night', hour === 'night');
    $('#time-panel').dataset.current = hour;
    document.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach((button) => {
      const active = button.dataset.hour === hour;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach((button) => {
    button.addEventListener('click', () => {
      setHour(button.dataset.hour as Hour);
    });
  });
  document.querySelectorAll<SVGRectElement>('[data-arc-hour]').forEach((zone) => {
    zone.addEventListener('click', () => setHour(zone.dataset.arcHour as Hour));
  });
  const initialHour = params.get('hour') as Hour;
  if (['dawn', 'day', 'golden', 'night'].includes(initialHour)) setHour(initialHour);

  function setTour(enabled: boolean) {
    touring = enabled;
    invalidate();
    lastTour = performance.now();
    $('#tour').setAttribute('aria-pressed', String(enabled));
    $('#tour').innerHTML = enabled ? 'Ⅱ 暂停巡游' : '<span class="play-symbol">▷</span> 自动巡游';
  }
  tour.addEventListener('click', () => {
    showPanel(undefined, true);
    setTour(!touring);
  });
  $('#toggle-labels').setAttribute('aria-pressed', String(labelsEnabled));
  $('#toggle-labels').addEventListener('click', () => {
    labelsEnabled = !labelsEnabled;
    invalidate();
    $('#toggle-labels').setAttribute('aria-pressed', String(labelsEnabled));
  });
  function toggleInterface() {
    if (interfaceRoot.dataset.openPanel) showPanel();
    const hidden = document.body.classList.toggle('ui-hidden');
    $('#restore-ui').hidden = !hidden;
  }
  $('#hide-ui').addEventListener('click', toggleInterface);
  $('#restore-ui').addEventListener('click', toggleInterface);
  $('#fullscreen').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { $('#fullscreen').title = '当前浏览器不允许全屏，可使用浏览器全屏功能'; }
  });
  const dialog = $<HTMLDialogElement>('#help');
  $('#help-button').addEventListener('click', () => dialog.showModal());
  $('#close-help').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  function showStats(visible: boolean) {
    $('#stats').hidden = !visible;
    statsButton.setAttribute('aria-pressed', String(visible));
  }
  statsButton.addEventListener('click', () => showStats($('#stats').hidden));
  addEventListener('keydown', (event) => {
    if (walking.active || event.isComposing || event.defaultPrevented) return;
    if (event.key.toLowerCase() === 'h' && !dialog.open
      && !(event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable]'))
      && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) toggleInterface();
    if (event.key === 'Escape') {
      if (interfaceRoot.dataset.openPanel && !dialog.open) {
        event.preventDefault();
        showPanel(undefined, true);
      }
      clearJianfusiSelection();
      setTour(false);
    }
  });

  const labelRoot = $('#labels');
  const labels = makeSceneLabels(city.wards).map((place) => {
    const element = document.createElement('span');
    element.className = 'place-label';
    element.classList.toggle('place-label-detail', place.near !== undefined);
    element.dataset.place = place.id;
    let action: HTMLButtonElement | undefined;
    if (place.id === 'xiaoyan') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'place-label-action';
      button.textContent = place.name;
      button.setAttribute('aria-controls', 'jianfusi-selection');
      button.hidden = true;
      button.addEventListener('click', (event) => {
        if (event.detail) {
          showJianfusiSelection(event.clientX, event.clientY);
        } else {
          const { left, top, width, height } = button.getBoundingClientRect();
          showJianfusiSelection(left + width / 2, top + height / 2);
          $('#jianfusi-enter').focus({ preventScroll: true });
        }
      });
      element.append(button);
      action = button;
    } else {
      element.textContent = place.name;
      element.setAttribute('aria-hidden', 'true');
    }
    labelRoot.append(element);
    return {
      ...place, element, action, position: new THREE.Vector3(place.x, place.y, place.z),
      width: place.name.length * (place.near ? 14 : 15) + 14,
    };
  });
  const groupLabels = new Set(['taiji', 'imperial', 'daming', 'east', 'west', 'xingqing']);
  const projected = new THREE.Vector3();
  const direction = new THREE.Vector3();
  function updateLabels() {
    labelRoot.hidden = !labelsEnabled;
    if (!labelsEnabled) return;
    const occupied: { x: number; y: number; width: number; near?: number }[] = [];
    const candidates: { label: typeof labels[number]; x: number; y: number; distance: number }[] = [];
    const labelRange = Math.max(250, camera.position.distanceTo(controls.target) * 4);
    const detailBottom = innerHeight - (desktop.matches ? 90 : innerWidth <= 600 ? 175 : 145);
    for (const label of labels) {
      const distance = camera.position.distanceTo(label.position);
      if (distance >= Math.min(labelRange, label.near ?? Infinity)
        || (groupLabels.has(label.id) && distance < (label.id === 'daming' ? 870 : 425))
        || (distance >= 2600 && label.rank !== 1 && !label.action)
        || (distance <= 100 && label.id === 'zhuque')) continue;
      projected.copy(label.position).project(camera);
      const x = (projected.x * 0.5 + 0.5) * innerWidth;
      const y = (-projected.y * 0.5 + 0.5) * innerHeight - 9;
      const margin = Math.max(40, label.width / 2 + 5);
      if (projected.z < 1 && projected.z > -1 && x > margin && x < innerWidth - margin
        && y > (desktop.matches ? 95 : label.near ? 126 : 150)
        && y < (desktop.matches || label.near ? detailBottom : innerHeight - 210)) {
        candidates.push({ label, x, y, distance });
      }
    }
    // 小雁塔的互动入口优先；近景中再按建筑重要程度与距离安排标注。
    candidates.sort((a, b) => Number(Boolean(b.label.action)) - Number(Boolean(a.label.action))
      || (a.label.rank - b.label.rank) || a.distance - b.distance);
    const visible = new Set<string>();
    for (const { label, x, y } of candidates) {
      if (occupied.some((other) => Math.abs(other.x - x) < (other.width + label.width) / 2 + 5
        && Math.abs(other.y - y) < (other.near && label.near ? 34 : 47))) continue;
      label.element.style.left = `${x}px`;
      label.element.style.top = `${y}px`;
      occupied.push({ x, y, width: label.width, near: label.near });
      visible.add(label.id);
    }
    for (const label of labels) {
      const show = visible.has(label.id);
      label.element.classList.toggle('place-label-visible', show);
      if (label.action) label.action.hidden = !show;
    }
  }

  function inspectWard(ward: Ward) {
    showPanel(undefined, true);
    clearJianfusiSelection();
    const profile = districtFor(ward);
    activeView = undefined;
    walkEnter.hidden = true;
    setTour(false);
    invalidate();
    flight = {
      start: performance.now(), from: camera.position.clone(),
      to: new THREE.Vector3(ward.x + 90, profile.elevation + 85, ward.z + 110),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(ward.x, profile.elevation + 3, ward.z),
    };
    $('#view-number').textContent = '坊';
    $('#view-name').textContent = profile.name;
    $('#current-scene').textContent = profile.name;
    $('#view-subtitle').textContent = profile.feature;
    $('#view-description').textContent = '坊名沿用原项目坊表，部分为推定；'
      + '院落、道路与地标位置均经艺术化压缩，并非逐坊考古复原。';
    document.querySelectorAll('[data-ward]').forEach((item) => {
      item.classList.toggle('selected', item.getAttribute('data-ward') === ward.id);
    });
    document.querySelectorAll('[data-view]').forEach((item) => {
      item.classList.remove('active'); item.setAttribute('aria-current', 'false');
    });
  }
  const svgNS = 'http://www.w3.org/2000/svg';
  const { west, east, north, south } = CITY;
  const palace = DAMING_WALL;
  $('#map-city-wall').setAttribute('d', `M${west} ${north}H${palace.west}V${palace.north}`
    + `H${palace.east}V${north}H${east}V${south}H${west}Z M${palace.west} ${north}H${palace.east}`);
  $('#map-palace-axes').setAttribute('d', `M${TAIJI.west} ${TAIJI.north}V${TAIJI.south}`
    + `H${TAIJI.east}V${TAIJI.north} M${IMPERIAL.west} ${IMPERIAL.north}H${IMPERIAL.east}`
    + `V${IMPERIAL.south}H${IMPERIAL.west}Z M0 ${IMPERIAL.south}V${south}`
    + ` M${DANFENG_AVENUE.x} ${DANFENG_AVENUE.north}V${DANFENG_AVENUE.south}`);
  for (const ward of NORTHERN_WARDS) {
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(ward.x - ward.width / 2));
    rect.setAttribute('y', String(ward.z - ward.depth / 2));
    rect.setAttribute('width', String(ward.width));
    rect.setAttribute('height', String(ward.depth));
    rect.setAttribute('class', 'map-ward map-northern');
    const title = document.createElementNS(svgNS, 'title');
    title.textContent = ward.name || '坊区（示意）';
    rect.append(title);
    $('#map-northern-wards').append(rect);
  }
  for (const ward of city.wards) {
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(ward.x - ward.width / 2));
    rect.setAttribute('y', String(ward.z - ward.depth / 2));
    rect.setAttribute('width', String(ward.width));
    rect.setAttribute('height', String(ward.depth));
    const profile = districtFor(ward);
    rect.setAttribute('class', `map-ward map-${profile.family}`);
    rect.setAttribute('data-ward', ward.id);
    rect.setAttribute('tabindex', '0');
    rect.setAttribute('role', 'button');
    rect.setAttribute('aria-label', `${profile.name} · ${profile.feature}`);
    const title = document.createElementNS(svgNS, 'title');
    title.textContent = `${profile.name} · ${profile.feature}`;
    rect.append(title);
    rect.addEventListener('click', () => inspectWard(ward));
    rect.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault(); inspectWard(ward);
      }
    });
    $('#map-wards').append(rect);
  }

  setView(params.get('view') || 'city', true);
  setQuality(quality);
  if (params.get('ui') === '0') toggleInterface();
  if (params.get('stats') === '1') showStats(true);
  let lastStats = performance.now();
  let frames = 0;
  let ready = false;
  let previousFrame = performance.now();
  let lastRendered = 0;
  function updateStatsPanel() {
    const state = stats.idle ? '静止 · 暂停重绘' : `绘制 ${stats.fps} FPS`;
    $('#stats').innerHTML = `${state}<br>绘制 ${stats.calls}（当前帧全遍）`
      + `<br>三角面 ${(stats.triangles / 10000).toFixed(1)} 万`
      + `<br>建筑 ${stats.buildings} · 实例 ${stats.instances}`
      + `<br>可见行旅 ${stats.activeActors}`
      + `<br>批次 ${stats.batches} · GPU 几何 ${stats.geometries}`
      + `<br>已绘 ${stats.renderedFrames} 帧 · 阴影更新 ${stats.shadowUpdates}`
      + `<br>首帧提交 ${stats.loadMs} ms · ${quality}`
      + `<br>渲染比例 ${Math.round(stats.renderScale * 100)}% · 缓冲`
      + ` ${stats.bufferWidth}×${stats.bufferHeight}`;
  }

  function frame(now: number) {
    requestAnimationFrame(frame);
    if (document.hidden || jianfusi.active) { previousFrame = now; return; }
    const elapsed = (now - previousFrame) / 1000;
    const delta = Math.min(elapsed, 0.05);
    previousFrame = now;
    if (flight) {
      const t = Math.min((now - flight.start) / 2200, 1);
      const eased = t * t * (3 - 2 * t);
      camera.position.lerpVectors(flight.from, flight.to, eased);
      controls.target.lerpVectors(flight.fromTarget, flight.toTarget, eased);
      if (t === 1) flight = null;
    }
    if (touring && !flight && !reducedMotion) {
      direction.copy(camera.position).sub(controls.target).applyAxisAngle(
        new THREE.Vector3(0, 1, 0), delta * 0.018,
      );
      camera.position.copy(controls.target).add(direction);
    }
    if (touring && now - lastTour > 14000) {
      setView(adjacentView(activeView, 1)); lastTour = now;
    }
    if (walking.active) walking.update(Math.min(elapsed, 0.2));
    else {
      // 相机目标限制在城域内，防止平移失控后只剩地平线。
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -1100, 1100);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -1200, 1000);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 90);
      camera.position.y = Math.max(camera.position.y, 4);
      syncOrbitLimit();
      controls.update();
    }
    // 动画独立限频；纯行旅帧不重排地名、植被或静态阴影。空视野仍能停绘。
    const sceneChanged = renderRequested || benchmark;
    if (activityEnabled) activityDelta += Math.min(elapsed, 0.2);
    const activityInterval = software ? 125 : walking.active || controls.getDistance() < 480 ? 55
      : controls.getDistance() < 1400 ? 82 : 125;
    const activityDue = activityEnabled && (sceneChanged || now - lastActivity >= activityInterval);
    if (!sceneChanged && !activityDue) {
      if (activityEnabled && activity.visibleActors > 0) return;
      if (!stats.idle) { stats.idle = true; updateStatsPanel(); }
      return;
    }
    if (software && now - lastRendered < 125) return;
    camera.updateMatrixWorld();
    const hadActors = activity.visibleActors > 0;
    if (activityDue) {
      activity.update(camera, activityDelta, activityHour);
      lastActivity = now;
      activityDelta = 0;
    }
    if (!sceneChanged && !hadActors && activity.visibleActors === 0) {
      if (!stats.idle) { stats.idle = true; updateStatsPanel(); }
      return;
    }
    lastRendered = now;
    renderRequested = false;
    stats.idle = false;
    stats.activeActors = activity.visibleActors;
    if (sceneChanged) {
      if (environment.update(camera, walking.active ? camera.position : controls.target)) renderer.shadowMap.needsUpdate = true;
      city.batches.updateDetails(camera, quality);
      city.vegetation.update(camera, innerHeight, quality);
      if (!walking.active) updateLabels();
      const angle = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
      $('#compass-needle').style.transform = `rotate(${-angle}rad)`;
      $('#map-target').setAttribute('cx', String(controls.target.x));
      $('#map-target').setAttribute('cy', String(controls.target.z));
    }
    const foliage = city.vegetation.stats;
    stats.vegetationNear = foliage.near;
    stats.vegetationMiddle = foliage.middle;
    stats.vegetationFar = foliage.far;
    stats.vegetationUploads = foliage.uploads;
    stats.instances = city.batches.instances + foliage.near * 2 + foliage.middle + foliage.far;
    renderer.info.reset();
    if (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate) stats.shadowUpdates++;
    // 常规档直接绘制到屏幕；只有精致档支付环境遮蔽与离屏缓冲的成本。
    if (quality === 'high') composer.render();
    else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    frames++;
    stats.renderedFrames++;
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    stats.geometries = renderer.info.memory.geometries;
    stats.textures = renderer.info.memory.textures;
    if (!ready) {
      ready = true;
      stats.loadMs = Math.round(performance.now() - started);
      $('#loading').style.opacity = '0';
      setTimeout(() => { $('#loading').hidden = true; }, 750);
      window.__CHANGAN__ = {
        ready, stats, setView, setHour, setRenderScale, renderer, scene, camera, controls,
      };
    }
    if (now - lastStats > 1000) {
      stats.fps = Math.round(frames * 1000 / (now - lastStats));
      updateStatsPanel();
      frames = 0; lastStats = now;
    }
  }
  requestAnimationFrame(frame);
}

start().catch((error: unknown) => {
  console.error(error);
  $('#loading h1').textContent = '暂未入城';
  $('#loading p').textContent = '请使用支持 WebGL 2 的现代浏览器，刷新重试';
  $('#loading small').textContent = error instanceof Error ? error.message : '场景加载失败';
});
