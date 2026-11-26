import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Project } from '../data/projects';
import { ScreenCanvas } from './screenCanvas';

/**
 * A CRT television assembled from real geometry: extruded bezel with a cut-out,
 * bulged tube, back shell, controls, antenna, contact shadow. One shadow-casting
 * light, no post-processing, capped DPR — built to stay smooth on integrated GPUs.
 */

export type CrtHandle = {
  fx: { power: number; noise: number; shift: number; bright: number };
  screen: THREE.Mesh;
  screenLight: THREE.PointLight;
  led: THREE.MeshStandardMaterial;
  group: THREE.Group;
  baseDistance: number;
  applyScroll: (p: number) => void;
  pointer: (x: number, y: number) => void;
  setProject: (project: Project, index: number, total: number, instant?: boolean) => void;
  bootFrame: (step: number, index: number, total: number) => void;
  setScreenshot: (image: CanvasImageSource | null) => void;
  settle: () => void;
  start: () => void;
  stop: () => void;
  resize: () => void;
  renderOnce: () => void;
  dispose: () => void;
};

function traceRoundedRect(shape: THREE.Shape | THREE.Path, w: number, h: number, r: number, x: number, y: number) {
  const left = x - w / 2;
  const right = x + w / 2;
  const top = y + h / 2;
  const bottom = y - h / 2;
  shape.moveTo(left + r, bottom);
  shape.lineTo(right - r, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + r);
  shape.lineTo(right, top - r);
  shape.quadraticCurveTo(right, top, right - r, top);
  shape.lineTo(left + r, top);
  shape.quadraticCurveTo(left, top, left, top - r);
  shape.lineTo(left, bottom + r);
  shape.quadraticCurveTo(left, bottom, left + r, bottom);
}

function roundedRect(w: number, h: number, r: number, x = 0, y = 0) {
  const shape = new THREE.Shape();
  traceRoundedRect(shape, w, h, r, x, y);
  return shape;
}

function roundedRectHole(w: number, h: number, r: number, x = 0, y = 0) {
  const path = new THREE.Path();
  traceRoundedRect(path, w, h, r, x, y);
  return path;
}

function noiseTexture(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 110 + Math.random() * 100;
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function grilleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0e0e10';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#050506';
  for (let y = 8; y < 256; y += 11) {
    ctx.fillRect(8, y, 112, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function labelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(242,242,242,0.5)';
  ctx.font = '500 30px "DM Mono", monospace';
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '10px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KL', 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrt(host: HTMLElement, opts: { reducedMotion: boolean }): CrtHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }

  const compact = host.clientWidth < 760;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 1.6));
  renderer.setSize(host.clientWidth || 800, host.clientHeight || 600, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050505);
  scene.fog = new THREE.Fog(0x050505, 8, 19);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  const group = new THREE.Group();
  group.position.y = -0.16;
  scene.add(group);

  // ---------------------------------------------------------------- materials
  const bump = noiseTexture();
  const casingMat = new THREE.MeshStandardMaterial({
    color: 0x151517,
    roughness: 0.62,
    metalness: 0.24,
    bumpMap: bump,
    bumpScale: 0.035,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x1b1b1e,
    roughness: 0.48,
    metalness: 0.32,
    bumpMap: bump,
    bumpScale: 0.02,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.85, metalness: 0.15 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9a9a9e, roughness: 0.32, metalness: 0.9 });

  // ------------------------------------------------------------------- casing
  const shell = new THREE.Mesh(new RoundedBoxGeometry(3.8, 2.9, 1.56, 3, 0.09), casingMat);
  shell.position.set(0, 0, -0.28);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // deeper CRT back
  const back = new THREE.Mesh(new RoundedBoxGeometry(2.9, 2.2, 0.9, 3, 0.16), casingMat);
  back.position.set(-0.1, -0.02, -1.3);
  back.castShadow = true;
  back.receiveShadow = true;
  group.add(back);

  // ---------------------------------------------------------------- front bezel
  const bezelShape = roundedRect(3.84, 2.94, 0.16);
  const hole = roundedRectHole(2.68, 1.88, 0.22, -0.36, 0);
  bezelShape.holes.push(hole);

  const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 8,
  });
  bezelGeo.computeVertexNormals();
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.position.z = 0.44;
  bezel.castShadow = true;
  bezel.receiveShadow = true;
  group.add(bezel);

  // inner collar so the tube meets the bezel with a dark gap
  const collarShape = roundedRect(2.78, 1.98, 0.24, -0.36, 0);
  collarShape.holes.push(roundedRectHole(2.6, 1.8, 0.2, -0.36, 0));
  const collar = new THREE.Mesh(
    new THREE.ExtrudeGeometry(collarShape, { depth: 0.1, bevelEnabled: false }),
    darkMat,
  );
  collar.position.z = 0.62;
  group.add(collar);

  // -------------------------------------------------------------------- screen
  const screenCanvas = new ScreenCanvas();
  const screenTexture = new THREE.CanvasTexture(screenCanvas.canvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.minFilter = THREE.LinearFilter;
  screenTexture.magFilter = THREE.LinearFilter;
  screenTexture.generateMipmaps = false;

  const uniforms = {
    uMap: { value: screenTexture },
    uTime: { value: 0 },
    uPower: { value: 0 },
    uNoise: { value: 0 },
    uShift: { value: 0 },
    uBright: { value: 1 },
  };

  const screenGeo = new THREE.PlaneGeometry(2.62, 1.84, 44, 32);

  const screenMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float nx = (uv.x - 0.5) * 2.0;
        float ny = (uv.y - 0.5) * 2.0;
        p.z += 0.14 * (1.0 - nx * nx) * (1.0 - ny * ny);
        p.z -= 0.05 * pow(max(abs(nx), abs(ny)), 8.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uPower;
      uniform float uNoise;
      uniform float uShift;
      uniform float uBright;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec2 uv = vUv;

        // per-scanline horizontal tearing during a channel change
        float line = floor(uv.y * 260.0);
        float tear = (hash(vec2(line, floor(uTime * 18.0))) - 0.5) * uShift;
        uv.x += tear;

        float split = 0.0008;
        vec3 col;
        col.r = texture2D(uMap, uv + vec2(split, 0.0)).r;
        col.g = texture2D(uMap, uv).g;
        col.b = texture2D(uMap, uv - vec2(split, 0.0)).b;

        // phosphor scanlines
        col *= 0.9 + 0.1 * sin(vUv.y * 1250.0);

        // analog grain
        float n = hash(vUv * vec2(1280.0, 960.0) + fract(uTime) * 97.3);
        col += (n - 0.5) * uNoise;

        // slow refresh bar
        float roll = fract(vUv.y * 0.85 - uTime * 0.075);
        col *= 1.0 + 0.09 * smoothstep(0.0, 0.035, roll) * (1.0 - smoothstep(0.035, 0.13, roll));

        // tube vignette
        vec2 d = vUv - 0.5;
        col *= 1.0 - dot(d, d) * 0.46;
        col *= 1.08;

        // glass sheen
        float sheen = pow(max(0.0, 1.0 - length((vUv - vec2(0.3, 0.76)) * vec2(1.1, 1.9))), 3.0);
        col += sheen * 0.05;

        gl_FragColor = vec4(col * uBright * uPower, 1.0);
      }
    `,
  });

  const screen = new THREE.Mesh(screenGeo, screenMaterial);
  screen.position.set(-0.36, 0, 0.7);
  group.add(screen);

  // ------------------------------------------------------------------ controls
  const knobGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.07, 24);
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x44444a, roughness: 0.3, metalness: 0.65 });
  for (const y of [0.66, 0.34]) {
    const knob = new THREE.Mesh(knobGeo, knobMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(1.46, y, 0.9);
    knob.castShadow = true;
    group.add(knob);
  }

  const powerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.006, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x3a1010, emissive: 0xff3333, emissiveIntensity: 0.5, roughness: 0.5 }),
  );
  powerRing.position.set(1.46, 0.66, 0.935);
  group.add(powerRing);

  const led = new THREE.MeshStandardMaterial({
    color: 0x330404,
    emissive: new THREE.Color(0xff2222),
    emissiveIntensity: 0,
    roughness: 0.4,
  });
  const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), led);
  ledMesh.position.set(1.46, 0.06, 0.905);
  group.add(ledMesh);

  const grille = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.44),
    new THREE.MeshStandardMaterial({
      map: grilleTexture(),
      roughness: 0.82,
      metalness: 0.2,
      color: 0xd8d8d8,
    }),
  );
  grille.position.set(1.46, -0.5, 0.888);
  group.add(grille);

  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.105),
    new THREE.MeshBasicMaterial({
      map: labelTexture(),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  label.position.set(-1.5, -1.2, 0.885);
  group.add(label);

  // -------------------------------------------------------------------- extras
  for (let i = 0; i < 5; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.012, 0.045), darkMat);
    vent.position.set(-0.1, 1.455, -0.55 - i * 0.1);
    group.add(vent);
  }

  const footGeo = new THREE.BoxGeometry(0.46, 0.16, 0.62);
  for (const x of [-1.25, 1.25]) {
    const foot = new THREE.Mesh(footGeo, darkMat);
    foot.position.set(x, -1.5, -0.15);
    foot.castShadow = true;
    group.add(foot);
  }

  const antennaMat = metalMat;
  if (!compact) {
    for (const dir of [-1, 1]) {
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.017, 1.02, 8), antennaMat);
      antenna.position.set(0.5 + dir * 0.2, 1.86, -0.34);
      antenna.rotation.z = dir * 0.4;
      antenna.rotation.x = -0.12;
      antenna.castShadow = true;
      group.add(antenna);
    }
    const antennaBase = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), darkMat);
    antennaBase.position.set(0.5, 1.44, -0.62);
    antennaBase.scale.y = 0.6;
    group.add(antennaBase);
  }

  // ------------------------------------------------------------------- ground
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.5, metalness: 0.35 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.92;
  floor.receiveShadow = true;
  scene.add(floor);

  // soft bounce under the set so the television sits on something
  const pool = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.07)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 7.4),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -1.9;
    scene.add(mesh);
    return tex;
  })();

  // ------------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight(0x33333c, 0x050505, 0.85);
  scene.add(hemi);

  const key = new THREE.SpotLight(0xffffff, 90, 16, 0.62, 0.95, 1.6);
  key.position.set(3.1, 4.9, 3.6);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 16;
  scene.add(key);
  scene.add(key.target);

  const rim = new THREE.SpotLight(0xff2b2b, 32, 11, 0.52, 1, 1.8);
  rim.position.set(-3.2, 1.9, 1.1);
  rim.target.position.set(0, 0.1, 0);
  scene.add(rim);
  scene.add(rim.target);

  const fill = new THREE.DirectionalLight(0x8fa4c8, 0.5);
  fill.position.set(-3, 1.2, 5);
  scene.add(fill);

  const front = new THREE.DirectionalLight(0xffffff, 0.4);
  front.position.set(0.8, 0.2, 6);
  scene.add(front);

  const screenLight = new THREE.PointLight(0xdfe6ff, 0, 6.5, 2);
  screenLight.position.set(-0.36, 0, 1.55);
  scene.add(screenLight);

  // -------------------------------------------------------------------- state
  const fx = { power: 0, noise: 0, shift: 0, bright: 1 };
  const pointerState = { x: 0, y: 0, tx: 0, ty: 0 };
  let entrance = 1;
  let entranceTarget = 1;
  let raf = 0;
  let running = false;
  let last = performance.now();
  let disposed = false;

  const fit = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const vFov = (camera.fov * Math.PI) / 180;
    const portrait = camera.aspect < 0.9;
    // Portrait screens get a closer, width-led framing: the set fills the frame
    // instead of shrinking into a strip.
    const halfWidth = portrait ? 1.92 : 2.4;
    const dH = (portrait ? 2.6 : 2.3) / Math.tan(vFov / 2);
    const dW = halfWidth / (Math.tan(vFov / 2) * camera.aspect);
    const distance = Math.max(dH, dW) * (portrait ? 1 : 1.04);
    camera.position.set(0, portrait ? 0.5 : 0.42, distance);
    camera.lookAt(0, portrait ? 0.2 : 0.06, 0);
    return distance;
  };

  let baseDistance = fit();

  const applyEntrance = () => {
    const k = entrance;
    const restYaw = compact ? -0.03 : -0.12;
    const startYaw = compact ? -0.3 : -0.42;
    group.rotation.y = startYaw + (restYaw - startYaw) * k + pointerState.x * 0.06;
    group.rotation.x = 0.09 - 0.05 * k + pointerState.y * 0.025;
    group.position.z = -1.5 * (1 - k);
    group.position.y = -0.16 - 0.1 * (1 - k);
    camera.position.z = baseDistance * (1 + 0.22 * (1 - k));
    camera.position.y = 0.42 + 0.85 * (1 - k);
    camera.lookAt(0, 0.06, 0);
  };

  const loop = (now: number) => {
    if (!running || disposed) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    uniforms.uTime.value += dt;
    uniforms.uPower.value = fx.power;
    uniforms.uNoise.value = fx.noise;
    uniforms.uShift.value = fx.shift;
    uniforms.uBright.value = fx.bright;

    screenLight.intensity = fx.power * 3.4;

    pointerState.x += (pointerState.tx - pointerState.x) * Math.min(1, dt * 3.2);
    pointerState.y += (pointerState.ty - pointerState.y) * Math.min(1, dt * 3.2);

    if (Math.abs(entrance - entranceTarget) > 0.0005) {
      entrance += (entranceTarget - entrance) * Math.min(1, dt * 4.2);
    } else {
      entrance = entranceTarget;
    }
    applyEntrance();

    renderer.render(scene, camera);
  };

  const start = () => {
    if (running || disposed) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  const handle: CrtHandle = {
    fx,
    screen,
    screenLight,
    led,
    group,
    get baseDistance() {
      return baseDistance;
    },
    applyScroll(p: number) {
      entranceTarget = Math.min(1, Math.max(0, p));
    },
    pointer(x: number, y: number) {
      pointerState.tx = x;
      pointerState.ty = y;
    },
    setProject(project, index, total, instant = false) {
      screenCanvas.draw(project, index, total, compact);
      screenTexture.needsUpdate = true;
      if (instant) return;
      void project;
    },
    bootFrame(step, index, total) {
      screenCanvas.drawBoot(step, index, total);
      screenTexture.needsUpdate = true;
    },
    setScreenshot(image) {
      screenCanvas.setScreenshot(image);
    },
    settle() {
      // Transitions are decorative. If one is interrupted (channel switch, a
      // backgrounded tab, a dropped frame budget) the set could otherwise stay
      // in the collapsed power-off frame forever, so force the final state.
      entrance = entranceTarget;
      applyEntrance();
      fx.power = 1;
      fx.bright = 1;
      fx.shift = 0;
      fx.noise = 0.06;
      screen.scale.set(1, 1, 1);
      led.emissiveIntensity = 2;
      uniforms.uPower.value = 1;
      uniforms.uBright.value = 1;
      uniforms.uShift.value = 0;
      uniforms.uNoise.value = 0.06;
      if (!running) renderer.render(scene, camera);
    },
    start,
    stop,
    resize() {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 1.6));
      renderer.setSize(width, height, false);
      baseDistance = fit();
      applyEntrance();
      if (!running) renderer.render(scene, camera);
    },
    renderOnce() {
      applyEntrance();
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      stop();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
      bump.dispose();
      screenTexture.dispose();
      pool.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };

  if (opts.reducedMotion) {
    entrance = 1;
    entranceTarget = 1;
    fx.power = 1;
    fx.noise = 0.02;
    led.emissiveIntensity = 2;
    applyEntrance();
    renderer.render(scene, camera);
  }

  return handle;
}
