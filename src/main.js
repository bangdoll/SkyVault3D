import "./styles.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const canvas = document.querySelector("#space");
const hud = document.querySelector(".hud");
const toggleHudButton = document.querySelector("#toggleHud");
const starCount = document.querySelector("#starCount");
const timeReadout = document.querySelector("#timeReadout");
const speedInput = document.querySelector("#speed");
const densityInput = document.querySelector("#density");
const meteorRateInput = document.querySelector("#meteorRate");
const nebulaToggle = document.querySelector("#nebulaToggle");
const horizonToggle = document.querySelector("#orbitToggle");
const constellationToggle = document.querySelector("#constellationToggle");
const resetViewButton = document.querySelector("#resetView");
const fullscreenToggle = document.querySelector("#fullscreenToggle");

const scene = new THREE.Scene();
scene.background = new THREE.Color("#020512");
scene.fog = new THREE.FogExp2(0x060b18, 0.0045);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x020512, 1);

const camera = new THREE.PerspectiveCamera(
  64,
  window.innerWidth / window.innerHeight,
  0.1,
  900
);

const defaultCamera = new THREE.Vector3(0, 2.2, 0);
const defaultTarget = new THREE.Vector3(0, 104, -118);
camera.position.copy(defaultCamera);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.enableZoom = false;
controls.minPolarAngle = THREE.MathUtils.degToRad(18);
controls.maxPolarAngle = THREE.MathUtils.degToRad(62);
controls.rotateSpeed = 0.35;
controls.target.copy(defaultTarget);
controls.update();

const clock = new THREE.Clock();
const skyRoot = new THREE.Group();
const milkyWayRoot = new THREE.Group();
const horizonRoot = new THREE.Group();
const meteorRoot = new THREE.Group();
scene.add(skyRoot, milkyWayRoot, horizonRoot, meteorRoot);

const constellationRoot = new THREE.Group();
skyRoot.add(constellationRoot);

let stars;
let starGeometry;
let starMaterial;
let activeMeteor = null;
let meteorCooldown = 0;
let skyAngle = 0;

const starPalette = [
  new THREE.Color("#ffffff"),
  new THREE.Color("#b9d8ff"),
  new THREE.Color("#ffe0a5"),
  new THREE.Color("#d6fff7"),
  new THREE.Color("#ffd0ec")
];

function createStarTexture() {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 64;
  textureCanvas.height = 64;
  const ctx = textureCanvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.28, "rgba(255,255,255,0.86)");
  gradient.addColorStop(0.62, "rgba(255,255,255,0.22)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const starTexture = createStarTexture();

function createSkyDome() {
  const geometry = new THREE.SphereGeometry(420, 64, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color("#020512") },
      midColor: { value: new THREE.Color("#101a38") },
      horizonColor: { value: new THREE.Color("#2b5f8e") }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float height = normalize(vWorldPosition).y;
        float horizon = smoothstep(-0.08, 0.2, height);
        float zenith = smoothstep(0.25, 0.95, height);
        vec3 color = mix(horizonColor, midColor, horizon);
        color = mix(color, topColor, zenith);
        gl_FragColor = vec4(color, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(geometry, material));
}

function randomSkyPoint(radius) {
  const azimuth = THREE.MathUtils.randFloat(0, Math.PI * 2);
  const elevation = THREE.MathUtils.degToRad(
    THREE.MathUtils.randFloat(4, 88)
  );
  const horizontal = Math.cos(elevation) * radius;
  return new THREE.Vector3(
    Math.sin(azimuth) * horizontal,
    Math.sin(elevation) * radius,
    -Math.cos(azimuth) * horizontal
  );
}

function skyPoint(azimuthDeg, elevationDeg, radius = 250) {
  const azimuth = THREE.MathUtils.degToRad(azimuthDeg);
  const elevation = THREE.MathUtils.degToRad(elevationDeg);
  const horizontal = Math.cos(elevation) * radius;
  return new THREE.Vector3(
    Math.sin(azimuth) * horizontal,
    Math.sin(elevation) * radius,
    Math.cos(azimuth) * horizontal
  );
}

function createStars(count) {
  if (stars) {
    skyRoot.remove(stars);
    starGeometry.dispose();
    starMaterial.dispose();
  }

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const radius = THREE.MathUtils.randFloat(180, 395);
    const point = randomSkyPoint(radius);
    positions.set([point.x, point.y, point.z], i * 3);

    const color = starPalette[Math.floor(Math.random() * starPalette.length)].clone();
    const elevationBoost = THREE.MathUtils.clamp(point.y / radius, 0.45, 1);
    color.multiplyScalar(THREE.MathUtils.randFloat(0.9, 1.8) * elevationBoost);
    colors.set([color.r, color.g, color.b], i * 3);
    sizes[i] = THREE.MathUtils.randFloat(1, 2.7);
  }

  starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  starGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  starGeometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));

  starMaterial = new THREE.PointsMaterial({
    size: 2.15,
    map: starTexture,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  stars = new THREE.Points(starGeometry, starMaterial);
  skyRoot.add(stars);
  starCount.textContent = count.toLocaleString("en-US");
}

function createBrightStars() {
  const geometry = new THREE.BufferGeometry();
  const count = 180;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    const point = randomSkyPoint(260);
    positions.set([point.x, point.y, point.z], i * 3);

    const color = starPalette[i % starPalette.length].clone().multiplyScalar(2.15);
    colors.set([color.r, color.g, color.b], i * 3);
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 4.4,
    map: starTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    alphaTest: 0.02,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  skyRoot.add(new THREE.Points(geometry, material));
}

function createConstellationLabel(text) {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 256;
  textureCanvas.height = 80;
  const ctx = textureCanvas.getContext("2d");
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(80, 170, 255, 0.85)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "rgba(210, 235, 255, 0.92)";
  ctx.fillText(text, 128, 40);

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  return new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      depthTest: false,
      fog: false
    })
  );
}

function createConstellations() {
  const constellations = [
    {
      name: "獵戶座",
      points: [
        [43, 22],
        [46, 34],
        [49, 46],
        [53, 34],
        [57, 22],
        [47, 39],
        [50, 39.5],
        [53, 40]
      ],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 3], [5, 6], [6, 7]]
    },
    {
      name: "北斗七星",
      points: [
        [13, 25],
        [19, 21],
        [25, 24],
        [31, 29],
        [38, 26],
        [45, 22],
        [52, 24]
      ],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]
    },
    {
      name: "仙后座",
      points: [
        [63, 19],
        [69, 27],
        [75, 20],
        [82, 29],
        [89, 22]
      ],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4]]
    },
    {
      name: "天鵝座",
      points: [
        [69, 45],
        [75, 36],
        [82, 28],
        [64, 38],
        [88, 39]
      ],
      segments: [[0, 1], [1, 2], [1, 3], [1, 4]]
    },
    {
      name: "天蠍座",
      points: [
        [38, 72],
        [44, 68],
        [50, 69],
        [56, 73],
        [62, 76],
        [69, 75],
        [76, 70],
        [73, 80],
        [79, 82]
      ],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [5, 7], [7, 8]]
    },
    {
      name: "天琴座",
      points: [[7, 39], [12, 35], [17, 38], [15, 44], [9, 44]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]]
    },
    {
      name: "天鷹座",
      points: [[20, 47], [27, 42], [34, 46], [41, 43], [48, 48], [33, 54], [36, 61]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]]
    },
    {
      name: "金牛座",
      points: [[6, 57], [13, 53], [21, 56], [29, 52], [10, 48], [25, 62]],
      segments: [[0, 1], [1, 2], [2, 3], [1, 4], [2, 5]]
    },
    {
      name: "雙子座",
      points: [[55, 52], [58, 60], [62, 67], [66, 51], [68, 59], [72, 66]],
      segments: [[0, 1], [1, 2], [3, 4], [4, 5], [1, 4]]
    },
    {
      name: "大犬座",
      points: [[76, 58], [82, 54], [88, 59], [92, 66], [86, 71], [80, 66], [81, 48]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6]]
    },
    {
      name: "小熊座",
      points: [[2, 13], [7, 11], [12, 14], [17, 12], [23, 15], [29, 13], [35, 17]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]
    },
    {
      name: "牧夫座",
      points: [[86, 11], [91, 17], [88, 25], [81, 29], [76, 22], [80, 15], [79, 36]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [3, 6]]
    },
    {
      name: "飛馬座",
      points: [[58, 9], [70, 8], [77, 18], [64, 22], [58, 9], [83, 14], [91, 11]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [2, 5], [5, 6]]
    },
    {
      name: "仙女座",
      points: [[46, 12], [54, 17], [61, 22], [68, 28], [74, 33], [58, 24]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]]
    },
    {
      name: "英仙座",
      points: [[30, 15], [36, 21], [42, 28], [38, 36], [31, 43], [45, 34], [51, 39]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]]
    },
    {
      name: "御夫座",
      points: [[18, 18], [27, 13], [35, 20], [32, 31], [21, 32], [18, 18]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]
    },
    {
      name: "仙王座",
      points: [[49, 5], [56, 2], [63, 7], [61, 16], [52, 18], [48, 11]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]
    },
    {
      name: "天龍座",
      points: [[3, 29], [9, 24], [16, 27], [22, 23], [29, 26], [35, 31], [41, 29], [47, 34]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]]
    },
    {
      name: "獅子座",
      points: [[59, 78], [66, 72], [73, 75], [82, 78], [90, 73], [84, 85], [72, 87], [64, 83]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 7], [7, 0]]
    },
    {
      name: "室女座",
      points: [[16, 74], [25, 70], [34, 75], [43, 72], [52, 78], [45, 86], [33, 84]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 2]]
    },
    {
      name: "北冕座",
      points: [[71, 41], [75, 37], [80, 36], [85, 38], [89, 43], [84, 46], [78, 45]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]
    },
    {
      name: "射手座",
      points: [[4, 82], [11, 76], [19, 78], [26, 84], [21, 91], [12, 90], [17, 82], [28, 76]],
      segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6], [6, 3], [2, 7]]
    }
  ];

  function chartPoint(x, y, radius = 210) {
    const azimuth = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-60, 60, x / 100));
    const elevation = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(78, 18, y / 100));
    const horizontal = Math.cos(elevation) * radius;
    return new THREE.Vector3(
      Math.sin(azimuth) * horizontal,
      Math.sin(elevation) * radius,
      -Math.cos(azimuth) * horizontal
    );
  }

  function horizonFadeFor(points) {
    const averageHeight =
      points.reduce((sum, point) => sum + point.y / point.length(), 0) / points.length;
    return THREE.MathUtils.smoothstep(averageHeight, 0.28, 0.82);
  }

  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0xb6eeff,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    fog: false
  });

  const pointMaterial = new THREE.PointsMaterial({
    size: 4.8,
    map: starTexture,
    color: 0xdaf4ff,
    transparent: true,
    opacity: 0.82,
    alphaTest: 0.02,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });

  const tubeMaterial = new THREE.MeshBasicMaterial({
    color: 0x7df3ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });

  function createConnection(from, to, fade) {
    const radius = from.length();
    const curvePoints = [];
    for (let i = 0; i <= 10; i += 1) {
      curvePoints.push(
        new THREE.Vector3()
          .lerpVectors(from, to, i / 10)
          .normalize()
          .multiplyScalar(radius)
      );
    }
    const curve = new THREE.CatmullRomCurve3(curvePoints);
    const geometry = new THREE.TubeGeometry(curve, 14, 0.22, 8, false);
    const mesh = new THREE.Mesh(geometry, tubeMaterial.clone());
    mesh.material.opacity = 0.08 + 0.38 * fade;
    mesh.renderOrder = 10;
    return mesh;
  }

  constellations.forEach((constellation) => {
    const group = new THREE.Group();
    const points = constellation.points.map(([x, y]) =>
      chartPoint(x, y)
    );
    const fade = horizonFadeFor(points);

    constellation.segments.forEach(([from, to]) => {
      const segmentFade = horizonFadeFor([points[from], points[to]]);
      group.add(createConnection(points[from], points[to], segmentFade));
    });

    const starMaterial = pointMaterial.clone();
    starMaterial.opacity = 0.18 + 0.68 * fade;
    const constellationStars = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(points),
      starMaterial
    );
    constellationStars.renderOrder = 12;
    group.add(constellationStars);

    const center = points
      .reduce((sum, point) => sum.add(point), new THREE.Vector3())
      .divideScalar(points.length)
      .normalize()
      .multiplyScalar(205);
    const label = createConstellationLabel(constellation.name);
    label.material.opacity = 0.12 + 0.44 * fade;
    label.position.copy(center);
    label.position.y -= 10;
    label.scale.set(24, 7.4, 1);
    label.renderOrder = 13;
    group.add(label);

    constellationRoot.add(group);
  });
}

function createMilkyWayTexture() {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 1024;
  textureCanvas.height = 256;
  const ctx = textureCanvas.getContext("2d");
  const band = ctx.createLinearGradient(0, 0, 1024, 0);
  band.addColorStop(0, "rgba(110, 187, 255, 0)");
  band.addColorStop(0.18, "rgba(141, 193, 255, 0.22)");
  band.addColorStop(0.48, "rgba(255, 219, 170, 0.5)");
  band.addColorStop(0.72, "rgba(221, 170, 255, 0.28)");
  band.addColorStop(1, "rgba(110, 187, 255, 0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 1024, 256);

  const fade = ctx.createRadialGradient(512, 128, 12, 512, 128, 150);
  fade.addColorStop(0, "rgba(255, 255, 255, 0.38)");
  fade.addColorStop(0.55, "rgba(255, 255, 255, 0.14)");
  fade.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 520; i += 1) {
    const x = Math.random() * 1024;
    const y = 128 + THREE.MathUtils.randFloatSpread(76);
    const alpha = THREE.MathUtils.randFloat(0.06, 0.34);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, y, 1.2, 1.2);
  }

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createMilkyWay() {
  const material = new THREE.SpriteMaterial({
    map: createMilkyWayTexture(),
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(-38, 128, -190);
  sprite.scale.set(360, 112, 1);
  sprite.rotation.z = THREE.MathUtils.degToRad(-14);
  milkyWayRoot.add(sprite);
}

function createHorizon() {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(300, 128),
    new THREE.MeshBasicMaterial({
      color: 0x05070b,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -14, -150);
  horizonRoot.add(ground);

  const glow = new THREE.Mesh(
    new THREE.RingGeometry(132, 175, 160),
    new THREE.MeshBasicMaterial({
      color: 0x6db8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, -9.5, -148);
  horizonRoot.add(glow);

  const arcMaterial = new THREE.LineBasicMaterial({
    color: 0xa5d8ff,
    transparent: true,
    opacity: 0.32
  });
  const arcPoints = [];
  for (let i = 0; i <= 120; i += 1) {
    const t = THREE.MathUtils.lerp(-1, 1, i / 120);
    arcPoints.push(new THREE.Vector3(t * 190, -56 + Math.abs(t) * -1.5, -190));
  }
  horizonRoot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPoints), arcMaterial));

  const silhouetteMaterial = new THREE.MeshBasicMaterial({
    color: 0x02030a,
    transparent: true,
    opacity: 0.9
  });
  for (let i = 0; i < 34; i += 1) {
    const width = THREE.MathUtils.randFloat(3.5, 9);
    const height = THREE.MathUtils.randFloat(1, 4);
    const hill = new THREE.Mesh(new THREE.PlaneGeometry(width, height), silhouetteMaterial);
    hill.position.set(-170 + i * 10.4, height * 0.5 - 59.5, -190);
    horizonRoot.add(hill);
  }
}

function spawnMeteor() {
  const material = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending
  });
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-24, -10, 0)
  ]);
  const line = new THREE.Line(geometry, material);
  line.position.set(
    THREE.MathUtils.randFloat(-118, 132),
    THREE.MathUtils.randFloat(76, 150),
    THREE.MathUtils.randFloat(-240, -120)
  );
  line.userData.velocity = new THREE.Vector3(
    THREE.MathUtils.randFloat(-38, -24),
    THREE.MathUtils.randFloat(-20, -12),
    THREE.MathUtils.randFloat(0, 8)
  );
  line.userData.life = 1;
  meteorRoot.add(line);
  activeMeteor = line;
}

function updateMeteor(delta, rate) {
  meteorCooldown -= delta;
  if (!activeMeteor && rate > 0 && meteorCooldown <= 0) {
    const interval = THREE.MathUtils.lerp(5.2, 1.0, rate);
    meteorCooldown = interval * THREE.MathUtils.randFloat(0.7, 1.4);
    spawnMeteor();
  }

  if (!activeMeteor) return;
  activeMeteor.position.addScaledVector(activeMeteor.userData.velocity, delta);
  activeMeteor.userData.life -= delta * 1.65;
  activeMeteor.material.opacity = Math.max(activeMeteor.userData.life, 0);

  if (activeMeteor.userData.life <= 0) {
    activeMeteor.geometry.dispose();
    activeMeteor.material.dispose();
    meteorRoot.remove(activeMeteor);
    activeMeteor = null;
  }
}

function resetView() {
  camera.position.copy(defaultCamera);
  controls.target.copy(defaultTarget);
  controls.update();
}

scene.add(new THREE.AmbientLight(0x8ba7ff, 0.45));

createSkyDome();
createStars(Number(densityInput.value));
createBrightStars();
createConstellations();
createMilkyWay();
createHorizon();

densityInput.addEventListener("change", () => createStars(Number(densityInput.value)));
nebulaToggle.addEventListener("change", () => {
  milkyWayRoot.visible = nebulaToggle.checked;
});
horizonToggle.addEventListener("change", () => {
  horizonRoot.visible = horizonToggle.checked;
});
constellationToggle.addEventListener("change", () => {
  constellationRoot.visible = constellationToggle.checked;
});
toggleHudButton.addEventListener("click", () => {
  const isCollapsed = hud.classList.toggle("is-collapsed");
  toggleHudButton.setAttribute("aria-expanded", String(!isCollapsed));
  toggleHudButton.setAttribute(
    "aria-label",
    isCollapsed ? "展開控制面板" : "收合控制面板"
  );
  toggleHudButton.title = isCollapsed ? "展開控制面板" : "收合控制面板";
});
resetViewButton.addEventListener("click", resetView);
fullscreenToggle.addEventListener("click", async () => {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen();
    return;
  }

  await document.exitFullscreen();
});

document.addEventListener("fullscreenchange", () => {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenToggle.setAttribute(
    "aria-label",
    isFullscreen ? "退出全螢幕" : "進入全螢幕"
  );
  fullscreenToggle.title = isFullscreen ? "退出全螢幕" : "進入全螢幕";
  fullscreenToggle.textContent = isFullscreen ? "⤢" : "⛶";
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  const delta = clock.getDelta();
  const speed = Number(speedInput.value);
  const meteorRate = Number(meteorRateInput.value);
  timeReadout.textContent = `${speed.toFixed(1)}x`;

  skyAngle += delta * 0.018 * speed;
  skyRoot.rotation.y = skyAngle;
  milkyWayRoot.rotation.y += delta * 0.012 * speed;
  updateMeteor(delta, meteorRate);

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
