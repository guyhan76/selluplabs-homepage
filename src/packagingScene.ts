/* Interactive 3D packaging models for the packaging section. Loaded on
   demand so three.js never weighs on the first screen. Every model is
   built from primitives: no model files to download. */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type PackagingKind = "box" | "bag" | "label" | "pouch" | "container";

export type PackagingScene = {
  show: (kind: PackagingKind) => void;
  dispose: () => void;
};

const standard = (color: string, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

/* Clear plastic or glass: see-through with bright reflections. Real
   transmission needs an opaque backdrop, which this transparent canvas
   does not have. */
const clear = (color: string, opacity: number) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.4,
    depthWrite: false,
  });

/* Kraft board with faint fibres and corrugation, drawn once on a canvas. */
function kraftTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#b07a45";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? "90,60,30" : "235,205,160"},${Math.random() * 0.12})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * 18, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* A strip of smiley stickers for the side of a roll. */
function stickerTexture(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fbfaf7";
  g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 9; i++) {
    const x = 57 + i * 113.7;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, 64, 44, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3b3326";
    g.beginPath();
    g.arc(x - 14, 54, 5, 0, Math.PI * 2);
    g.arc(x + 14, 54, 5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#3b3326";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.arc(x, 64, 22, 0.25 * Math.PI, 0.75 * Math.PI);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function shadowed<T extends THREE.Object3D>(object: T): T {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return object;
}

function kraftBox() {
  const group = new THREE.Group();
  const kraft = kraftTexture();
  const box = new THREE.Mesh(
    new RoundedBoxGeometry(2.5, 1.35, 1.75, 4, 0.035),
    new THREE.MeshStandardMaterial({ map: kraft, roughness: 0.88 }),
  );
  box.position.y = 0.675;
  group.add(box);
  // Packing tape over the lid seam and down both long sides.
  const tape = new THREE.MeshStandardMaterial({
    color: "#c99f6a",
    roughness: 0.35,
    transparent: true,
    opacity: 0.85,
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.012, 1.77), tape);
  top.position.y = 1.356;
  group.add(top);
  for (const side of [-1, 1]) {
    const drop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.012), tape);
    drop.position.set(0, 1.17, side * 0.881);
    group.add(drop);
  }
  // Lid seam line.
  const seam = new THREE.Mesh(
    new THREE.BoxGeometry(2.502, 0.006, 0.01),
    standard("#8a6440", 0.9),
  );
  seam.position.set(0, 1.352, 0);
  group.add(seam);
  return group;
}

function shoppingBag() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(1.7, 2.05, 0.72, 3, 0.02),
    standard("#e8742c", 0.62),
  );
  body.position.y = 1.025;
  group.add(body);
  // Dark inside at the opening.
  const opening = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.01, 0.64),
    standard("#8c3a12", 0.9),
  );
  opening.position.y = 2.051;
  group.add(opening);
  // Folded gusset creases on both sides.
  for (const side of [-1, 1]) {
    const crease = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 1.9, 0.02),
      standard("#c95e1f", 0.7),
    );
    crease.position.set(side * 0.851, 1.05, 0);
    group.add(crease);
  }
  // Satin ribbon handles.
  const ribbon = standard("#f6f1ea", 0.32, 0.08);
  for (const z of [-0.37, 0.37]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 1.85, z),
      new THREE.Vector3(-0.38, 2.45, z),
      new THREE.Vector3(0, 2.72, z),
      new THREE.Vector3(0.38, 2.45, z),
      new THREE.Vector3(0.42, 1.85, z),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.028, 10), ribbon));
  }
  return group;
}

function stickerRolls() {
  const group = new THREE.Group();
  const colors = ["#f5c84c", "#f2a3b3", "#8fb9e6"];
  colors.forEach((color, index) => {
    const roll = new THREE.Group();
    // Paper layers: a thick ring with a hole through the middle.
    const ring = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.36, -0.27),
          new THREE.Vector2(0.86, -0.27),
          new THREE.Vector2(0.86, 0.27),
          new THREE.Vector2(0.36, 0.27),
          new THREE.Vector2(0.36, -0.27),
        ],
        72,
      ),
      standard("#f7f5f0", 0.75),
    );
    roll.add(ring);
    const label = stickerTexture(color);
    const outside = new THREE.Mesh(
      new THREE.CylinderGeometry(0.865, 0.865, 0.5, 72, 1, true),
      new THREE.MeshStandardMaterial({ map: label, roughness: 0.45 }),
    );
    roll.add(outside);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.56, 48, 1, true),
      new THREE.MeshStandardMaterial({
        map: kraftTexture(),
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    roll.add(core);
    // Stand each roll on its edge, side by side, slightly staggered.
    roll.rotation.x = Math.PI / 2;
    roll.rotation.z = (index - 1) * 0.35;
    roll.position.set((index - 1) * 1.62, 0.865, (index - 1) * -0.55 + (index === 1 ? 0.35 : 0));
    group.add(roll);
  });
  return group;
}

function spoutPouch() {
  const group = new THREE.Group();
  const outline = (width: number, height: number, shoulder: number) => {
    const w = width / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-w + 0.12, 0);
    shape.lineTo(w - 0.12, 0);
    shape.quadraticCurveTo(w, 0, w, 0.12);
    shape.lineTo(w, height - shoulder);
    shape.quadraticCurveTo(w, height - shoulder * 0.35, 0.22, height);
    shape.lineTo(-0.22, height);
    shape.quadraticCurveTo(-w, height - shoulder * 0.35, -w, height - shoulder);
    shape.lineTo(-w, 0.12);
    shape.quadraticCurveTo(-w, 0, -w + 0.12, 0);
    return shape;
  };
  const pillow = (shape: THREE.Shape, depth: number, bevel: number) => {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.7,
      bevelSegments: 8,
      curveSegments: 24,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  };
  const bag = new THREE.Mesh(
    pillow(outline(1.5, 2.3, 0.75), 0.12, 0.16),
    clear("#eef3f6", 0.32),
  );
  bag.position.y = 0.16;
  bag.renderOrder = 2;
  group.add(bag);
  // Fresh juice filling the lower part.
  const juice = new THREE.Mesh(
    pillow(outline(1.3, 1.35, 0.05), 0.06, 0.12),
    new THREE.MeshPhysicalMaterial({
      color: "#f28a1e",
      roughness: 0.25,
      clearcoat: 0.6,
    }),
  );
  juice.position.y = 0.24;
  group.add(juice);
  // Spout and screw cap.
  const spout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.15, 0.32, 32),
    standard("#f4f4f2", 0.4),
  );
  spout.position.y = 2.6;
  group.add(spout);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.3, 40),
    standard("#2f6b4f", 0.35),
  );
  cap.position.y = 2.88;
  group.add(cap);
  return group;
}

function perfumeBottle() {
  const group = new THREE.Group();
  const bottle = new THREE.Mesh(
    new RoundedBoxGeometry(1.35, 1.65, 0.72, 6, 0.14),
    clear("#f4f7f8", 0.22),
  );
  bottle.position.y = 0.825;
  bottle.renderOrder = 2;
  group.add(bottle);
  const perfume = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 1.2, 0.46, 4, 0.1),
    new THREE.MeshPhysicalMaterial({
      color: "#d9962c",
      roughness: 0.15,
      clearcoat: 1,
      transparent: true,
      opacity: 0.88,
    }),
  );
  perfume.position.y = 0.72;
  group.add(perfume);
  const gold = standard("#c9a24a", 0.22, 1);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.18, 32), gold);
  neck.position.y = 1.74;
  group.add(neck);
  const cap = new THREE.Mesh(
    new RoundedBoxGeometry(0.62, 0.58, 0.62, 4, 0.05),
    gold,
  );
  cap.position.y = 2.12;
  group.add(cap);
  return group;
}

const builders: Record<PackagingKind, () => THREE.Group> = {
  box: kraftBox,
  bag: shoppingBag,
  label: stickerRolls,
  pouch: spoutPouch,
  container: perfumeBottle,
};

function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    for (const material of materials) {
      (material as THREE.MeshStandardMaterial).map?.dispose();
      material.dispose();
    }
  });
}

export function createPackagingScene(
  canvas: HTMLCanvasElement,
  { reducedMotion }: { reducedMotion: boolean },
): PackagingScene {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.7;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(3.4, 2.6, 6.4);

  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(3, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
  sun.shadow.camera.right = sun.shadow.camera.top = 4;
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight("#ffffff", "#d9d4cc", 0.6));

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(6, 64),
    new THREE.ShadowMaterial({ opacity: 0.16 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.75;
  controls.maxPolarAngle = 1.48;
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = 1.4;
  // Let vertical swipes keep scrolling the page on phones; horizontal
  // drags turn the model.
  canvas.style.touchAction = "pan-y";
  // Pause the turntable while someone is turning the model themselves.
  controls.addEventListener("start", () => (controls.autoRotate = false));
  controls.addEventListener(
    "end",
    () => (controls.autoRotate = !reducedMotion),
  );

  let model: THREE.Group | null = null;
  let entrance = 1;
  const frame = () => {
    if (!model) return;
    // Fit the model's bounding sphere inside the narrower field of view,
    // so a square phone stage frames it as well as a wide desktop one.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const radius = size.length() / 2;
    controls.target.set(0, size.y / 2, 0);
    const vertical = THREE.MathUtils.degToRad(camera.fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    const distance = (radius * 1.08) / Math.sin(Math.min(vertical, horizontal) / 2);
    const direction = camera.position
      .clone()
      .sub(controls.target)
      .normalize();
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    controls.update();
  };
  const show = (kind: PackagingKind) => {
    if (model) {
      scene.remove(model);
      disposeObject(model);
    }
    model = shadowed(builders[kind]());
    scene.add(model);
    frame();
    entrance = reducedMotion ? 1 : 0;
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    frame();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // Only draw while the stage is on screen and the tab is showing.
  // Checked every few frames from the layout, which stays reliable when
  // the page moves under the canvas without scrolling.
  let visible = true;
  let sinceCheck = 0;
  const onScreen = () => {
    const rect = canvas.getBoundingClientRect();
    return (
      document.visibilityState === "visible" &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.width > 0
    );
  };

  let raf = 0;
  const timer = new THREE.Timer();
  const tick = () => {
    raf = requestAnimationFrame(tick);
    timer.update();
    const delta = Math.min(timer.getDelta(), 0.05);
    if (++sinceCheck >= 10) {
      sinceCheck = 0;
      visible = onScreen();
    }
    if (!visible) return;
    if (model && entrance < 1) {
      entrance = Math.min(1, entrance + delta * 2.6);
      const ease = 1 - Math.pow(1 - entrance, 3);
      model.scale.setScalar(0.82 + 0.18 * ease);
      model.rotation.y = (1 - ease) * -0.6;
    }
    controls.update(delta);
    renderer.render(scene, camera);
  };
  tick();

  return {
    show,
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      if (model) disposeObject(model);
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
