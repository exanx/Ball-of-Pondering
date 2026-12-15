import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { OrbTheme } from '../types/pondering';
import {
  buildMoteSeeds,
  computeOrbTapImpulse,
  isTapGesture,
} from '../utils/orbPhysics';

export interface GlassOrbOptions {
  orbTheme: OrbTheme;
  tapCount: number;
  liquidGlassEnabled: boolean;
  animationsEnabled: boolean;
  isDark: boolean;
}

export interface GlassOrbController {
  updateOptions: (next: GlassOrbOptions) => void;
  triggerTap: () => void;
  resize: () => void;
  dispose: () => void;
}

interface GlassOrbCallbacks {
  onTapOrb: () => void;
  onDragStateChange?: (dragging: boolean) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onFatalError?: () => void;
}

// Pre-allocated scratch objects to keep render loop allocation-free.
const _mat4 = new THREE.Matrix4();
const _posVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _targetAccent = new THREE.Color();
const _targetSecondary = new THREE.Color();
const _targetCore = new THREE.Color();
const _targetMid = new THREE.Color();
const _targetEdge = new THREE.Color();
const _glassTint = new THREE.Color();
const _whiteColor = new THREE.Color(0xffffff);

const NEBULA_CORE_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const NEBULA_CORE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uEdgeColor;
  uniform vec3 uSecondaryColor;

  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  // Compact 3D value noise + 4-octave FBM for swirling volumetric nebula
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm(vec3 p) {
    float val = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      val += amp * noise3(p);
      p = p * 2.03 + vec3(1.7, 9.2, 4.3);
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    vec3 dir = normalize(vLocalPos);
    float t = uTime * 0.22;

    // Domain-warped swirling coordinates for fluid cosmic nebula
    vec3 q = vec3(
      fbm(dir * 2.1 + vec3(0.0, t, -t * 0.55)),
      fbm(dir * 2.1 + vec3(4.8, -t * 0.65, 1.1)),
      fbm(dir * 2.1 + vec3(-1.9, 3.1, t * 0.75))
    );
    float swirl = fbm(dir * 2.6 + 1.35 * q + vec3(t * 0.3, -t * 0.22, 0.0));
    float filaments = smoothstep(0.36, 0.84, swirl);

    float viewDot = clamp(dot(normalize(vWorldNormal), normalize(vViewDir)), 0.0, 1.0);
    float centerGlow = pow(viewDot, 1.45);
    float rimFade = smoothstep(0.0, 0.58, viewDot);

    // Rich jewel-toned luminous nebula without dark patchy shadows
    vec3 deepBase = mix(uEdgeColor * 0.88, uMidColor, 0.25);
    vec3 col = mix(deepBase, uMidColor, smoothstep(0.16, 0.72, swirl));
    col = mix(col, uSecondaryColor, smoothstep(0.4, 0.86, q.x) * 0.68);
    col = mix(col, uCoreColor * 0.9, filaments * 0.42 * centerGlow);

    // Delicate glowing aurora ribbons + controlled tap pulse
    float vein = pow(1.0 - abs(swirl * 2.0 - 1.0), 4.2);
    col += mix(uSecondaryColor, uCoreColor, 0.5) * vein * (0.32 + uPulse * 0.24);
    col *= mix(0.76, 1.08, rimFade);
    col *= 1.0 + uPulse * 0.14;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PLASMA_VEIL_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PLASMA_VEIL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform float uGlassStrength;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;

  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  void main() {
    vec3 p = normalize(vLocalPos);
    float waveA = sin(p.x * 5.0 + uTime * 0.7 + sin(p.y * 4.0 - uTime * 0.4));
    float waveB = cos(p.z * 5.2 - uTime * 0.55 + cos(p.x * 3.8 + uTime * 0.35));
    float aurora = smoothstep(-0.2, 0.95, (waveA * 0.5 + waveB * 0.5));

    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float shellMask = pow(1.0 - ndotv, 0.65) * smoothstep(0.02, 0.42, ndotv);

    vec3 col = mix(uPrimaryColor, uSecondaryColor, 0.5 + 0.5 * waveB);
    float alpha = aurora * shellMask * (0.36 + 0.28 * uGlassStrength + 0.25 * uPulse);
    gl_FragColor = vec4(col * (1.15 + uPulse * 0.45), clamp(alpha, 0.0, 0.85));
  }
`;

const FRESNEL_RIM_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRESNEL_RIM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  uniform float uGlassStrength;
  uniform float uIsDark;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;

  varying vec3 vWorldNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Optical glassmorphism rim + chromatic thin-film dispersion
    float fresnel = pow(1.0 - ndotv, 2.7);
    float crispRim = pow(1.0 - ndotv, 5.6);

    // Curved upper-left studio glass reflection & lower-right internal caustic bounce
    vec3 keySpecDir = normalize(vec3(-0.46, 0.56, 0.68));
    float meniscus = smoothstep(0.86, 0.99, dot(N, keySpecDir)) * 0.58;
    vec3 broadSheenDir = normalize(vec3(-0.34, 0.48, 0.8));
    float broadSheen = smoothstep(0.62, 0.94, dot(N, broadSheenDir)) * 0.2;

    vec3 causticDir = normalize(vec3(0.48, -0.64, 0.58));
    float causticBounce = smoothstep(0.58, 0.92, dot(N, causticDir)) * 0.38;

    float shift = 0.5 + 0.5 * sin(vLocalPos.y * 3.2 + vLocalPos.x * 2.3 + uTime * 0.45);
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, shift);
    rimCol = mix(rimCol, vec3(1.0), crispRim * 0.68 + meniscus * 0.9 + broadSheen * 0.55);
    rimCol += uSecondaryColor * causticBounce * 0.65;

    float darkBoost = mix(0.72, 1.08, uIsDark);
    float alpha = (fresnel * 0.48 + crispRim * 0.56 + meniscus * 0.46 + broadSheen + causticBounce * 0.42) * uGlassStrength * darkBoost;
    alpha += uPulse * (fresnel * 0.32 + crispRim * 0.22);

    gl_FragColor = vec4(rimCol, clamp(alpha, 0.0, 0.95));
  }
`;

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : '';
    const isSw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

export function createGlassOrbScene(
  container: HTMLElement,
  initialOptions: GlassOrbOptions,
  callbacks: GlassOrbCallbacks
): GlassOrbController {
  const isSoftwareGl = detectSoftwareWebGL();
  let options: GlassOrbOptions = { ...initialOptions };
  let disposed = false;
  let contextLost = false;
  let rafId = 0;
  let syncTimeoutId = 0;
  let renderRequested = false;

  const width = Math.max(container.clientWidth || 280, 160);
  const height = Math.max(container.clientHeight || 280, 160);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    callbacks.onFatalError?.();
    return {
      updateOptions: () => {},
      triggerTap: () => {},
      resize: () => {},
      dispose: () => {},
    };
  }

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !isSoftwareGl;

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
  camera.position.set(0, 0.14, 5.05);

  // Studio reflections via PMREM + RoomEnvironment (all devices)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Three-point studio lighting + inner chromatic core light
  const hemiLight = new THREE.HemisphereLight(
    0xdbeafe,
    0x1e1b4b,
    options.isDark ? 1.05 : 1.35
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.25);
  keyLight.position.set(3.4, 4.1, 3.6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
  rimLight.position.set(-3.6, -1.6, -3.2);
  scene.add(rimLight);

  const innerCoreLight = new THREE.PointLight(
    options.orbTheme.accentHex,
    2.6,
    5.5,
    1.6
  );
  innerCoreLight.position.set(0, 0, 0.15);
  scene.add(innerCoreLight);

  let rectLight: THREE.RectAreaLight | null = null;
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    rectLight = new THREE.RectAreaLight(0xffffff, 3.2, 2.4, 1.1);
    rectLight.position.set(-2.1, 2.3, 2.6);
    rectLight.lookAt(0, 0, 0);
    scene.add(rectLight);
  }

  // OrbitControls: drag to rotate 3D globe, tap to ponder
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableRotate = true;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.72;
  controls.autoRotate = false;

  // Root composite 3D orb group
  const orbGroup = new THREE.Group();
  scene.add(orbGroup);

  // 1. Swirling Nebula Core (opaque volumetric FBM plasma shader)
  const coreGeo = new THREE.SphereGeometry(0.61, 48, 48);
  const coreUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uCoreColor: { value: new THREE.Color(options.orbTheme.orbCore) },
    uMidColor: { value: new THREE.Color(options.orbTheme.orbMid) },
    uEdgeColor: { value: new THREE.Color(options.orbTheme.orbEdge) },
    uSecondaryColor: { value: new THREE.Color(options.orbTheme.nebulaSecondary) },
  };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: NEBULA_CORE_VERT,
    fragmentShader: NEBULA_CORE_FRAG,
    transparent: false,
    depthWrite: true,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 1;
  orbGroup.add(coreMesh);

  // 2. Inner Volumetric Aurora Veil
  const veilGeo = new THREE.SphereGeometry(0.79, 40, 40);
  const veilUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uGlassStrength: { value: options.liquidGlassEnabled ? 1.0 : 0.3 },
    uPrimaryColor: { value: new THREE.Color(options.orbTheme.accentHex) },
    uSecondaryColor: { value: new THREE.Color(options.orbTheme.nebulaSecondary) },
  };
  const veilMat = new THREE.ShaderMaterial({
    uniforms: veilUniforms,
    vertexShader: PLASMA_VEIL_VERT,
    fragmentShader: PLASMA_VEIL_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.renderOrder = 4;
  orbGroup.add(veilMesh);

  // 3. 48 Floating Light Motes inside the glass sphere (InstancedMesh)
  const MOTE_COUNT = 48;
  const moteSeeds = buildMoteSeeds(MOTE_COUNT, 7919);
  const moteGeo = new THREE.SphereGeometry(1, 10, 10);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  moteMesh.frustumCulled = false;
  moteMesh.renderOrder = 6;

  // Color motes across core white, accent, and nebula secondary
  const tmpMoteColor = new THREE.Color();
  for (let i = 0; i < MOTE_COUNT; i++) {
    if (i % 3 === 0) {
      tmpMoteColor.setHex(0xffffff);
    } else if (i % 3 === 1) {
      tmpMoteColor.set(options.orbTheme.accentHex);
    } else {
      tmpMoteColor.set(options.orbTheme.nebulaSecondary);
    }
    moteMesh.setColorAt(i, tmpMoteColor);
  }
  if (moteMesh.instanceColor) {
    moteMesh.instanceColor.needsUpdate = true;
  }
  orbGroup.add(moteMesh);

  // 4. Outer Optical Glass Globe (clearcoat + iridescence + Studio IBL reflections)
  const glassGeo = new THREE.SphereGeometry(1.0, 64, 64);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.orbTheme.orbCore).lerp(_whiteColor, 0.72),
    transparent: true,
    opacity: options.liquidGlassEnabled ? 0.22 : 0.34,
    roughness: options.liquidGlassEnabled ? 0.04 : 0.3,
    metalness: 0.02,
    ior: 1.52,
    reflectivity: 1.0,
    clearcoat: options.liquidGlassEnabled ? 1.0 : 0.18,
    clearcoatRoughness: options.liquidGlassEnabled ? 0.03 : 0.26,
    iridescence: options.liquidGlassEnabled ? 0.92 : 0.0,
    iridescenceIOR: 1.38,
    iridescenceThicknessMinimum: 150,
    iridescenceThicknessMaximum: 480,
    envMapIntensity: options.liquidGlassEnabled ? 2.25 : 0.85,
    specularIntensity: 1.0,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 10;
  orbGroup.add(glassMesh);

  // 5. Fresnel Glassmorphism Rim & Upper Meniscus Glow Shell
  const rimGeo = new THREE.SphereGeometry(1.016, 64, 64);
  const rimUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uGlassStrength: { value: options.liquidGlassEnabled ? 1.0 : 0.28 },
    uIsDark: { value: options.isDark ? 1.0 : 0.0 },
    uPrimaryColor: { value: new THREE.Color(options.orbTheme.accentHex) },
    uSecondaryColor: { value: new THREE.Color(options.orbTheme.nebulaSecondary) },
  };
  const rimMat = new THREE.ShaderMaterial({
    uniforms: rimUniforms,
    vertexShader: FRESNEL_RIM_VERT,
    fragmentShader: FRESNEL_RIM_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.renderOrder = 12;
  orbGroup.add(rimMesh);

  // 6. Dual Gyroscope Orbital Rings & Luminous Satellite Beads
  const outerRingGroup = new THREE.Group();
  outerRingGroup.rotation.set(1.12, 0.25, 0.18);
  const outerRingGeo = new THREE.TorusGeometry(1.24, 0.011, 16, 120);
  const outerRingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.orbTheme.accentHex).lerp(_whiteColor, 0.45),
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.8,
  });
  const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRingGroup.add(outerRingMesh);

  const satGeo1 = new THREE.SphereGeometry(0.04, 16, 16);
  const satMat1 = new THREE.MeshStandardMaterial({
    color: _whiteColor,
    emissive: new THREE.Color(options.orbTheme.accentHex),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const satMesh1 = new THREE.Mesh(satGeo1, satMat1);
  satMesh1.position.set(1.24, 0, 0);
  outerRingGroup.add(satMesh1);
  orbGroup.add(outerRingGroup);

  const innerRingGroup = new THREE.Group();
  innerRingGroup.rotation.set(-0.92, -0.45, 0.6);
  const innerRingGeo = new THREE.TorusGeometry(1.14, 0.008, 14, 100);
  const innerRingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.orbTheme.nebulaSecondary).lerp(
      _whiteColor,
      0.5
    ),
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.56,
    envMapIntensity: 1.6,
  });
  const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRingGroup.add(innerRingMesh);

  const satGeo2 = new THREE.SphereGeometry(0.028, 14, 14);
  const satMat2 = new THREE.MeshStandardMaterial({
    color: _whiteColor,
    emissive: new THREE.Color(options.orbTheme.nebulaSecondary),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const satMesh2 = new THREE.Mesh(satGeo2, satMat2);
  satMesh2.position.set(-1.14, 0, 0);
  innerRingGroup.add(satMesh2);
  orbGroup.add(innerRingGroup);

  // Expanding shockwave ring triggered on tap
  const shockGeo = new THREE.TorusGeometry(1.02, 0.014, 12, 96);
  const shockMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(options.orbTheme.accentHex),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockMesh = new THREE.Mesh(shockGeo, shockMat);
  shockMesh.rotation.x = Math.PI * 0.42;
  shockMesh.renderOrder = 14;
  orbGroup.add(shockMesh);

  // 7. Invisible Raycast Hit Proxy covering the globe + rim
  const hitGeo = new THREE.SphereGeometry(1.16, 20, 20);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  orbGroup.add(hitMesh);

  // Animation & gesture state
  let simTime = 0;
  let pulse = 0;
  let shockProgress = 1; // >= 1 means inactive
  let targetRingTilt = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerActive = false;

  const updateMotePositions = (t: number, boost: number) => {
    for (let i = 0; i < MOTE_COUNT; i++) {
      const m = moteSeeds[i];
      const theta = m.theta + t * m.speedTheta * (1 + boost * 0.65);
      const phi = m.phi + Math.sin(t * m.speedPhi + m.phase) * 0.22;
      const r = m.radius * (1 + Math.sin(t * 0.8 + m.phase) * 0.035);

      const sinPhi = Math.sin(phi);
      _posVec.set(
        r * sinPhi * Math.cos(theta),
        r * Math.cos(phi),
        r * sinPhi * Math.sin(theta)
      );

      const twinkle = 0.78 + 0.38 * Math.sin(t * 2.4 + m.phase);
      const s = m.scale * 0.68 * twinkle * (1 + boost * 0.38);
      _scaleVec.set(s, s, s);
      _mat4.compose(_posVec, _quat, _scaleVec);
      moteMesh.setMatrixAt(i, _mat4);
    }
    moteMesh.instanceMatrix.needsUpdate = true;
  };

  // Initialize motes once so initial frame & static mode look populated
  updateMotePositions(0, 0);

  const syncThemeColorsImmediate = () => {
    coreUniforms.uCoreColor.value.set(options.orbTheme.orbCore);
    coreUniforms.uMidColor.value.set(options.orbTheme.orbMid);
    coreUniforms.uEdgeColor.value.set(options.orbTheme.orbEdge);
    coreUniforms.uSecondaryColor.value.set(options.orbTheme.nebulaSecondary);

    veilUniforms.uPrimaryColor.value.set(options.orbTheme.accentHex);
    veilUniforms.uSecondaryColor.value.set(options.orbTheme.nebulaSecondary);

    rimUniforms.uPrimaryColor.value.set(options.orbTheme.accentHex);
    rimUniforms.uSecondaryColor.value.set(options.orbTheme.nebulaSecondary);
    rimUniforms.uIsDark.value = options.isDark ? 1.0 : 0.0;

    innerCoreLight.color.set(options.orbTheme.accentHex);
    satMat1.emissive.set(options.orbTheme.accentHex);
    satMat2.emissive.set(options.orbTheme.nebulaSecondary);
    outerRingMat.color
      .set(options.orbTheme.accentHex)
      .lerp(_whiteColor, 0.45);
    innerRingMat.color
      .set(options.orbTheme.nebulaSecondary)
      .lerp(_whiteColor, 0.5);
    glassMat.color.set(options.orbTheme.orbCore).lerp(_whiteColor, 0.72);
    shockMat.color.set(options.orbTheme.accentHex);
    hemiLight.intensity = options.isDark ? 1.05 : 1.35;

    for (let i = 0; i < MOTE_COUNT; i++) {
      if (i % 3 === 0) tmpMoteColor.setHex(0xffffff);
      else if (i % 3 === 1) tmpMoteColor.set(options.orbTheme.accentHex);
      else tmpMoteColor.set(options.orbTheme.nebulaSecondary);
      moteMesh.setColorAt(i, tmpMoteColor);
    }
    if (moteMesh.instanceColor) {
      moteMesh.instanceColor.needsUpdate = true;
    }
  };

  const applyGlassMaterialSettings = () => {
    const g = options.liquidGlassEnabled;
    glassMat.opacity = g ? 0.22 : 0.34;
    glassMat.roughness = g ? 0.04 : 0.3;
    glassMat.clearcoat = g ? 1.0 : 0.18;
    glassMat.clearcoatRoughness = g ? 0.03 : 0.26;
    glassMat.iridescence = g ? 0.92 : 0.0;
    glassMat.envMapIntensity = g ? 2.25 : 0.85;
    glassMat.needsUpdate = true;

    veilUniforms.uGlassStrength.value = g ? 1.0 : 0.3;
    rimUniforms.uGlassStrength.value = g ? 1.0 : 0.28;
  };

  const renderFrame = () => {
    if (disposed || contextLost) return;
    renderer.render(scene, camera);
  };

  const requestRender = () => {
    if (disposed || contextLost || options.animationsEnabled || renderRequested) {
      return;
    }
    renderRequested = true;
    rafId = window.requestAnimationFrame(() => {
      renderRequested = false;
      controls.update();
      renderFrame();
    });
  };

  // Software WebGL GPU-fence pacing helper per Three.js skill guidelines
  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync =
      typeof gl.fenceSync === 'function'
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
    if (!sync) {
      syncTimeoutId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const check = () => {
      if (disposed || contextLost) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.clientWaitSync(sync, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) {
        syncTimeoutId = window.setTimeout(check, 8);
      } else {
        gl.deleteSync(sync);
        syncTimeoutId = window.setTimeout(cb, 80);
      }
    };
    check();
  };

  let lastTime = performance.now();

  const stepAndRender = (now: number) => {
    if (disposed || contextLost) return;

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (options.animationsEnabled) {
      simTime += dt;
      pulse = THREE.MathUtils.damp(pulse, 0, 4.6, dt);

      // Gentle breathing + scale impulse on tap
      const breathe = 1 + Math.sin(simTime * 1.4) * 0.018;
      const scaleTarget = breathe + pulse * 0.065;
      orbGroup.scale.setScalar(scaleTarget);

      // Core & veil shaders
      coreUniforms.uTime.value = simTime;
      coreUniforms.uPulse.value = pulse;
      veilUniforms.uTime.value = simTime;
      veilUniforms.uPulse.value = pulse;
      rimUniforms.uTime.value = simTime;
      rimUniforms.uPulse.value = pulse;

      // Smoothly damp theme colors so taps feel fluid and chromatic
      _targetCore.set(options.orbTheme.orbCore);
      _targetMid.set(options.orbTheme.orbMid);
      _targetEdge.set(options.orbTheme.orbEdge);
      _targetAccent.set(options.orbTheme.accentHex);
      _targetSecondary.set(options.orbTheme.nebulaSecondary);

      const dampRate = 5.5;
      const alpha = 1 - Math.exp(-dampRate * dt);

      coreUniforms.uCoreColor.value.lerp(_targetCore, alpha);
      coreUniforms.uMidColor.value.lerp(_targetMid, alpha);
      coreUniforms.uEdgeColor.value.lerp(_targetEdge, alpha);
      coreUniforms.uSecondaryColor.value.lerp(_targetSecondary, alpha);

      veilUniforms.uPrimaryColor.value.lerp(_targetAccent, alpha);
      veilUniforms.uSecondaryColor.value.lerp(_targetSecondary, alpha);

      rimUniforms.uPrimaryColor.value.lerp(_targetAccent, alpha);
      rimUniforms.uSecondaryColor.value.lerp(_targetSecondary, alpha);
      rimUniforms.uIsDark.value = THREE.MathUtils.damp(
        rimUniforms.uIsDark.value,
        options.isDark ? 1.0 : 0.0,
        dampRate,
        dt
      );

      innerCoreLight.color.lerp(_targetAccent, alpha);
      innerCoreLight.intensity = 2.6 + pulse * 1.8;
      satMat1.emissive.lerp(_targetAccent, alpha);
      satMat2.emissive.lerp(_targetSecondary, alpha);

      _glassTint.copy(_targetCore).lerp(_whiteColor, 0.72);
      glassMat.color.lerp(_glassTint, alpha);

      outerRingMat.color.lerp(
        _glassTint.copy(_targetAccent).lerp(_whiteColor, 0.45),
        alpha
      );
      innerRingMat.color.lerp(
        _glassTint.copy(_targetSecondary).lerp(_whiteColor, 0.5),
        alpha
      );

      // Update floating motes inside the glass sphere
      updateMotePositions(simTime, pulse);

      // Rotate inner nebula slightly & gyro rings smoothly
      coreMesh.rotation.y = simTime * 0.14;
      veilMesh.rotation.y = -simTime * 0.1;

      outerRingGroup.rotation.z += dt * (0.28 + pulse * 0.45);
      outerRingGroup.rotation.x = THREE.MathUtils.damp(
        outerRingGroup.rotation.x,
        1.12 + Math.sin(targetRingTilt) * 0.32,
        3.5,
        dt
      );
      innerRingGroup.rotation.z -= dt * (0.22 + pulse * 0.35);
      innerRingGroup.rotation.y = THREE.MathUtils.damp(
        innerRingGroup.rotation.y,
        -0.45 + Math.cos(targetRingTilt) * 0.28,
        3.5,
        dt
      );

      // Shockwave expansion ring
      if (shockProgress < 1) {
        shockProgress = Math.min(1, shockProgress + dt * 1.55);
        const s = 1.0 + shockProgress * 0.48;
        shockMesh.scale.setScalar(s);
        shockMat.color.copy(_targetAccent);
        shockMat.opacity = (1 - shockProgress) * (1 - shockProgress) * 0.85;
      } else {
        shockMat.opacity = 0;
      }
    }

    controls.update();
    renderFrame();
  };

  const loop = (now: number) => {
    if (disposed || contextLost || !options.animationsEnabled) return;
    stepAndRender(now);
    if (isSoftwareGl) {
      afterDraw(() => loop(performance.now()));
    } else {
      rafId = window.requestAnimationFrame(loop);
    }
  };

  const startLoop = () => {
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(syncTimeoutId);
    if (disposed || contextLost) return;
    if (options.animationsEnabled) {
      lastTime = performance.now();
      if (isSoftwareGl) {
        loop(lastTime);
      } else {
        rafId = window.requestAnimationFrame(loop);
      }
    } else {
      syncThemeColorsImmediate();
      orbGroup.scale.setScalar(1);
      shockMat.opacity = 0;
      requestRender();
    }
  };

  // Pre-compile shaders on capable hardware GPUs
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Controls listener for on-demand rendering when animations are disabled
  const handleControlsChange = () => {
    if (!options.animationsEnabled) {
      requestRender();
    }
  };
  controls.addEventListener('change', handleControlsChange);

  // Distinguish tap vs 3D orbit drag cleanly
  const handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerActive = true;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    callbacks.onDragStateChange?.(false);
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (!pointerActive) return;
    if (!isTapGesture(pointerDownX, pointerDownY, e.clientX, e.clientY, 6)) {
      callbacks.onDragStateChange?.(true);
    }
  };

  const handlePointerUp = (e: PointerEvent) => {
    if (!pointerActive) return;
    pointerActive = false;
    callbacks.onDragStateChange?.(false);

    if (!isTapGesture(pointerDownX, pointerDownY, e.clientX, e.clientY, 6)) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    _pointerNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    _raycaster.setFromCamera(_pointerNdc, camera);
    const hits = _raycaster.intersectObject(hitMesh, false);
    if (hits.length > 0) {
      callbacks.onTapOrb();
    }
  };

  const handlePointerCancel = () => {
    pointerActive = false;
    callbacks.onDragStateChange?.(false);
  };

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerCancel);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(syncTimeoutId);
    callbacks.onContextLost?.();
  };

  const handleContextRestored = () => {
    contextLost = false;
    callbacks.onContextRestored?.();
    startLoop();
  };

  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  const triggerTap = () => {
    targetRingTilt += 0.65;
    if (!options.animationsEnabled) {
      syncThemeColorsImmediate();
      requestRender();
      return;
    }
    pulse = computeOrbTapImpulse(pulse, 0.95, 1.45);
    shockProgress = 0.01;
  };

  const resize = () => {
    if (disposed || contextLost) return;
    const w = Math.max(container.clientWidth || 280, 160);
    const h = Math.max(container.clientHeight || 280, 160);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    controls.update();
    renderFrame();
  };

  const updateOptions = (next: GlassOrbOptions) => {
    const prevAnimations = options.animationsEnabled;
    const prevGlass = options.liquidGlassEnabled;
    const prevDark = options.isDark;
    const prevTap = options.tapCount;

    options = { ...next };

    if (prevGlass !== next.liquidGlassEnabled) {
      applyGlassMaterialSettings();
    }

    if (prevDark !== next.isDark) {
      hemiLight.intensity = next.isDark ? 1.05 : 1.35;
      if (!next.animationsEnabled) {
        rimUniforms.uIsDark.value = next.isDark ? 1.0 : 0.0;
      }
    }

    if (next.tapCount !== prevTap) {
      triggerTap();
    }

    if (prevAnimations !== next.animationsEnabled) {
      startLoop();
    } else if (!next.animationsEnabled) {
      syncThemeColorsImmediate();
      requestRender();
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(syncTimeoutId);

    controls.removeEventListener('change', handleControlsChange);
    controls.dispose();

    canvas.removeEventListener('pointerdown', handlePointerDown);
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('pointerup', handlePointerUp);
    canvas.removeEventListener('pointercancel', handlePointerCancel);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);

    coreGeo.dispose();
    coreMat.dispose();
    veilGeo.dispose();
    veilMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    glassGeo.dispose();
    glassMat.dispose();
    rimGeo.dispose();
    rimMat.dispose();
    outerRingGeo.dispose();
    outerRingMat.dispose();
    satGeo1.dispose();
    satMat1.dispose();
    innerRingGeo.dispose();
    innerRingMat.dispose();
    satGeo2.dispose();
    satMat2.dispose();
    shockGeo.dispose();
    shockMat.dispose();
    hitGeo.dispose();
    hitMat.dispose();
    envTarget.dispose();

    if (rectLight) {
      rectLight.dispose();
    }
    renderer.dispose();
    if (canvas.parentElement === container) {
      container.removeChild(canvas);
    }
  };

  startLoop();

  return {
    updateOptions,
    triggerTap,
    resize,
    dispose,
  };
}
