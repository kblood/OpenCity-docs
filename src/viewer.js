// A small three.js orbit viewer used by the weapons, vehicles and animations pages. It renders only while visible,
// frames whatever model it is given and disposes the previous one, so switching items keeps the page light.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function disposeObject(root) {
  root.traverse(object => {
    object.geometry?.dispose?.();
    object.skeleton?.dispose?.();
    for (const material of [].concat(object.material ?? [])) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}

export function createViewer(container, { floor = true, exposure = 1, fov = 38 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  container.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.85;
  const sun = new THREE.DirectionalLight('#fff3e0', 2.2);
  sun.position.set(3, 6, 4);
  scene.add(sun, new THREE.HemisphereLight('#aac4e8', '#241d18', 0.5));
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.01, 200);
  camera.position.set(2, 1.2, 3);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  let ground = null;
  if (floor) {
    ground = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#1a232e', roughness: 0.95, metalness: 0 }));
    const grid = new THREE.GridHelper(2, 20, '#3a4a5c', '#27333f');
    grid.material.transparent = true; grid.material.opacity = 0.6;
    ground.add(disc, grid);
    scene.add(ground);
  }
  let model = null, onFrame = null, visible = true, raf = 0, last = performance.now(), dirty = true, disposed = false;
  const clock = { time: 0 };

  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  // the newest entry: one batch can hold both 'out of view' and 'back again'
  const intersect = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; if (visible) dirty = true; });
  intersect.observe(container);
  controls.addEventListener('change', () => { dirty = true; });

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!visible || document.hidden || disposed) { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock.time += dt;
    if (onFrame) { onFrame(dt); dirty = true; }
    if (controls.update()) dirty = true;
    if (dirty) { dirty = false; renderer.render(scene, camera); }
  }
  raf = requestAnimationFrame(tick);

  const api = {
    renderer, scene, camera, controls, THREE, container,
    set onFrame(fn) { onFrame = fn; },
    invalidate() { dirty = true; },
    get model() { return model; },
    /** Replace the shown model: the previous one is removed and its GPU resources disposed. */
    setModel(object, { framing = 'side', keepCamera = false } = {}) {
      if (model) { scene.remove(model); disposeObject(model); }
      model = object;
      if (!object) { dirty = true; return; }
      scene.add(object);
      if (!keepCamera) api.frame(object, framing);
      dirty = true;
    },
    frame(object = model, framing = 'side') {
      const box = new THREE.Box3().setFromObject(object);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const radius = Math.max(size.length() * 0.5, 0.01);
      const distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov) / 2) * 0.92;
      const dir = framing === 'side' ? new THREE.Vector3(1, 0.22, 0.12) : framing === 'front' ? new THREE.Vector3(0.45, 0.28, 1) : new THREE.Vector3(0.8, 0.35, 0.9);
      dir.normalize();
      controls.target.copy(centre);
      camera.position.copy(centre).addScaledVector(dir, distance);
      camera.near = distance / 100; camera.far = distance * 40;
      camera.updateProjectionMatrix();
      controls.minDistance = distance * 0.25; controls.maxDistance = distance * 4;
      if (ground) { ground.scale.setScalar(Math.max(size.x, size.z) * 1.6 + 0.2); ground.position.y = box.min.y - 0.002; }
      controls.update();
      dirty = true;
    },
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect(); intersect.disconnect();
      if (model) disposeObject(model);
      envTexture.dispose(); pmrem.dispose(); controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  resize();
  return api;
}

/** Loads a GLB (fresh each time; the viewer disposes it on switch). */
export function loadGLB(url, onProgress) {
  return new GLTFLoader().loadAsync(url, onProgress && (e => e.total && onProgress(e.loaded / e.total)));
}
