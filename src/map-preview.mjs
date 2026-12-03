import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, DirectionalLight, DoubleSide,
  Float32BufferAttribute, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  OrthographicCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

function surfaceTexture(canvas, renderer) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

function flatPlane(width, depth) {
  return new PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
}

function wallMeshes(scene, geometry, source, edges, height, thickness, color) {
  if (!edges.length) return;
  const side = new MeshStandardMaterial({ color, roughness: .93 });
  const top = new MeshStandardMaterial({ color: new Color(color).lerp(new Color("#cdd1cf"), .3), roughness: 1 });
  const walls = new InstancedMesh(geometry, [side, side, top, side, side, side], edges.length);
  const piece = new Object3D();
  edges.forEach(([x1, z1, x2, z2], i) => {
    const dx = x2 - x1, dz = z2 - z1;
    piece.position.set((x1 + x2 - source.width) / 2, height / 2, (z1 + z2 - source.depth) / 2);
    piece.rotation.y = -Math.atan2(dz, dx);
    piece.scale.set(Math.hypot(dx, dz) + thickness * .35, height, thickness);
    piece.updateMatrix();
    walls.setMatrixAt(i, piece.matrix);
  });
  scene.add(walls);
}

function torchAnimation(scene, source) {
  // Four local lights are enough to give the model depth. The other flames use inexpensive sprites.
  const flameGeometry = new ConeGeometry(.18, .52, 7);
  const flameMaterial = new MeshBasicMaterial({ color: "#ffe6a1" });
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 64;
  const g = glowCanvas.getContext("2d");
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgba(255,190,99,.88)");
  glow.addColorStop(.3, "rgba(255,118,38,.38)");
  glow.addColorStop(1, "rgba(255,104,26,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  const glowMap = new CanvasTexture(glowCanvas);
  glowMap.colorSpace = SRGBColorSpace;
  const glowMaterial = new SpriteMaterial({ map: glowMap, blending: AdditiveBlending, depthWrite: false });
  const torches = source.lights.map(([x, z], i) => {
    const flame = new Mesh(flameGeometry, flameMaterial);
    flame.position.set(x - source.width / 2, .58, z - source.depth / 2);
    const halo = new Sprite(glowMaterial);
    halo.position.copy(flame.position);
    const light = i < 4 ? new PointLight("#ff9e4d", 27, 8, 2) : null;
    if (light) {
      light.position.copy(flame.position);
      light.position.y = 1.15;
      scene.add(light);
    }
    scene.add(flame, halo);
    return { flame, halo, light };
  });
  return t => torches.forEach(({ flame, halo, light }, i) => {
    const shift = i * 2.39;
    const pulse = 1 + Math.sin(t * 7.3 + shift) * .12 + Math.sin(t * 13.5 + shift) * .06;
    flame.scale.set(1 / pulse, pulse, 1 / pulse);
    flame.rotation.z = Math.sin(t * 4 + shift) * .19;
    halo.scale.setScalar(2.15 * pulse);
    if (light) light.intensity = 27 * pulse;
  });
}

function dungeonScene(scene, source, renderer) {
  const { width, depth } = source;
  const base = new BoxGeometry(1, 1, 1);
  const board = new Mesh(base, new MeshStandardMaterial({ color: "#343643", roughness: .9 }));
  board.scale.set(width + .54, .66, depth + .54);
  board.position.y = -.34;
  scene.add(board);
  const floor = new Mesh(flatPlane(width, depth), new MeshStandardMaterial({
    map: surfaceTexture(source.texture, renderer), roughness: .94,
  }));
  scene.add(floor);
  wallMeshes(scene, base, source, source.walls, .86, .21, source.stone || "#545660");
  wallMeshes(scene, base, source, source.doors, .52, .15, "#93623b");
  return source.lights.length ? torchAnimation(scene, source) : null;
}

function atlasHeight(terrain, u, v) {
  const { W, H, h } = terrain;
  const x = u * (W - 1), z = v * (H - 1);
  const a = Math.floor(x), b = Math.floor(z), c = Math.min(W - 1, a + 1), d = Math.min(H - 1, b + 1);
  const north = h[b * W + a] + (h[b * W + c] - h[b * W + a]) * (x - a);
  const south = h[d * W + a] + (h[d * W + c] - h[d * W + a]) * (x - a);
  const height = north + (south - north) * (z - b);
  return height >= 0 ? Math.min(.94, height) * 6.8 : Math.max(-.9, height * 1.9);
}

function atlasTerrainMesh(scene, source, renderer) {
  const { width, depth, terrain } = source;
  const cols = 104, rows = Math.round(cols * depth / width), stride = cols + 1;
  const geometry = new PlaneGeometry(width, depth, cols, rows).rotateX(-Math.PI / 2);
  const points = geometry.getAttribute("position");
  for (let z = 0; z <= rows; z++) {
    for (let x = 0; x <= cols; x++) points.setY(z * stride + x, atlasHeight(terrain, x / cols, z / rows));
  }
  geometry.computeVertexNormals();
  scene.add(new Mesh(geometry, new MeshStandardMaterial({
    map: surfaceTexture(source.texture, renderer), roughness: .95,
  })));

  const rim = [];
  for (let x = 0; x < cols; x++) rim.push(x);
  for (let z = 0; z < rows; z++) rim.push(z * stride + cols);
  for (let x = cols; x > 0; x--) rim.push(rows * stride + x);
  for (let z = rows; z > 0; z--) rim.push(z * stride);
  const vertices = [], indices = [];
  rim.forEach((i, edge) => {
    const x = points.getX(i), z = points.getZ(i), a = edge * 2, b = ((edge + 1) % rim.length) * 2;
    vertices.push(x, points.getY(i), z, x, -1.45, z);
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  });
  const border = new BufferGeometry();
  border.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  border.setIndex(indices);
  border.computeVertexNormals();
  scene.add(new Mesh(border, new MeshStandardMaterial({ color: "#37484a", roughness: 1, side: DoubleSide })));
}

function atlasWater(scene, { width, depth }) {
  const time = { value: 0 };
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time },
    vertexShader: `
      varying vec2 surface;
      void main() {
        surface = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 surface;
      void main() {
        float bend = sin(surface.x * .49 + surface.y * .26 + time * .34) * 1.4;
        bend += sin(surface.y * .86 - surface.x * .21 - time * .28) * .65;
        float wind = sin(dot(surface, vec2(.29, 1.75)) + bend - time * .75);
        float crossWave = sin(dot(surface, vec2(-.54, .8)) + time * .48);
        float ripple = .5 + .5 * (.72 * wind + .28 * crossWave);
        vec3 water = mix(vec3(.045, .105, .12), vec3(.065, .145, .155), ripple);
        gl_FragColor = vec4(water, .19 + .04 * ripple);
        #include <colorspace_fragment>
      }`,
  });
  const water = new Mesh(flatPlane(width, depth), material);
  water.position.y = .018;
  scene.add(water);
  return t => { time.value = t; };
}

function atlasPins(scene, source) {
  const visible = source.pins.filter(pin => Number.isFinite(pin.x) && Number.isFinite(pin.y)
    && pin.x >= 0 && pin.x <= 1 && pin.y >= 0 && pin.y <= 1).slice(0, 24);
  if (!visible.length) return;
  const markerGeometry = new ConeGeometry(.34, .75, 4).rotateX(Math.PI);
  const bronze = new MeshBasicMaterial({ color: "#eeb476" });
  const gold = new MeshBasicMaterial({ color: "#fff1b0" });
  visible.forEach(pin => {
    const x = (pin.x - .5) * source.width, z = (pin.y - .5) * source.depth;
    const height = Math.max(0, atlasHeight(source.terrain, pin.x, pin.y));
    const marker = new Mesh(markerGeometry, pin.hidden ? bronze : gold);
    marker.position.set(x, height + .45, z);
    scene.add(marker);
    if (!pin.name) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d"), font = "600 28px system-ui, sans-serif";
    const name = pin.name.length > 24 ? pin.name.slice(0, 23) + "…" : pin.name;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(name).width) + 26;
    canvas.height = 44;
    ctx.font = font;
    ctx.fillStyle = "rgba(15,23,34,.88)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = pin.hidden ? "#efc594" : "#fff4df";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, canvas.width / 2, 22);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const label = new Sprite(new SpriteMaterial({ map: texture, depthWrite: false }));
    label.scale.set(canvas.width / 64, canvas.height / 64, 1);
    label.position.set(x, height + 1.18, z);
    scene.add(label);
  });
}

function releaseScene(scene) {
  const resources = new Set();
  scene.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    if (!object.material) return;
    for (const material of [].concat(object.material)) {
      resources.add(material);
      if (material.map) resources.add(material.map);
    }
  });
  resources.forEach(resource => resource.dispose());
}

export function mountMapPreview(canvas, makeScene, onUnavailable) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  scene.background = new Color("#111823");
  let source, animate;
  try {
    source = makeScene();
    scene.add(new HemisphereLight("#edf4ff", "#343240", 2.25));
    const daylight = new DirectionalLight("#ffdeb2", 2.1);
    daylight.position.set(-15, 24, -13);
    const rim = new DirectionalLight("#93bcff", .8);
    rim.position.set(18, 8, 24);
    scene.add(daylight, rim);
    if (source.kind === "atlas") {
      atlasTerrainMesh(scene, source, renderer);
      atlasPins(scene, source);
      if (source.terrain.h.some(v => v < 0)) animate = atlasWater(scene, source);
    } else animate = dungeonScene(scene, source, renderer);
  } catch (error) {
    releaseScene(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
  const extent = Math.hypot(source.width, source.depth) * .51;
  const camera = new OrthographicCamera(0, 0, 0, 0, .1, extent * 7);
  camera.position.set(extent * 1.05, extent * 1.3, extent * 1.45);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = .13;
  controls.maxPolarAngle = Math.PI / 2 - .22;
  controls.minZoom = .68;
  controls.maxZoom = 5;
  controls.autoRotateSpeed = .44;
  controls.update();
  controls.saveState();

  let playing = false, frameId = 0, time = 0, last = 0, disposed = false;
  const schedule = () => {
    if (!disposed && !frameId && !document.hidden) frameId = requestAnimationFrame(frame);
  };
  function frame(now) {
    const dt = last ? (now - last) / 1000 : 0;
    if (!playing || !last || dt >= 1 / 32) {
      if (playing) time += Math.min(dt, .08);
      controls.update(playing ? Math.min(dt, .08) : 0);
      animate?.(time);
      renderer.render(scene, camera);
      last = playing ? now : 0;
    }
    frameId = 0;
    if (playing) schedule();
  }
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const aspect = w / h, span = extent * Math.max(.79, 1 / aspect);
    camera.left = -span * aspect;
    camera.right = span * aspect;
    camera.top = span;
    camera.bottom = -span;
    camera.updateProjectionMatrix();
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1_500_000 / (w * h)));
    if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    schedule();
  };
  const size = new ResizeObserver(resize);
  const visibility = () => {
    cancelAnimationFrame(frameId);
    last = frameId = 0;
    schedule();
  };
  const contextLost = event => {
    event.preventDefault();
    onUnavailable();
  };
  const zoom = inward => inward ? controls.dollyIn(.82) : controls.dollyOut(.82);
  const keys = new Map([
    ["ArrowLeft", () => controls.rotateLeft(.16)], ["ArrowRight", () => controls.rotateLeft(-.16)],
    ["ArrowUp", () => controls.rotateUp(.1)], ["ArrowDown", () => controls.rotateUp(-.1)],
    ["+", () => zoom(true)], ["=", () => zoom(true)], ["-", () => zoom(false)],
  ]);
  const keyboard = event => {
    const action = keys.get(event.key);
    if (!action) return;
    event.preventDefault();
    action();
  };
  controls.addEventListener("change", schedule);
  canvas.addEventListener("keydown", keyboard);
  canvas.addEventListener("webglcontextlost", contextLost);
  document.addEventListener("visibilitychange", visibility);
  size.observe(canvas);
  resize();

  return {
    get playing() { return playing; },
    play(on) { playing = controls.autoRotate = on; last = 0; schedule(); },
    zoom,
    reset() { controls.autoRotate = false; controls.reset(); controls.autoRotate = playing; schedule(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frameId);
      size.disconnect();
      controls.dispose();
      canvas.removeEventListener("keydown", keyboard);
      canvas.removeEventListener("webglcontextlost", contextLost);
      document.removeEventListener("visibilitychange", visibility);
      releaseScene(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
