import * as THREE from 'three';
import { PALETTE, SUN_DIR, type QualityConfig } from './layout';

export interface Atmosphere {
  skyMaterial: THREE.ShaderMaterial;
  waterMaterial: THREE.ShaderMaterial;
  update: (time: number) => void;
  dispose: () => void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uMid;
  uniform vec3 uZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uClouds;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.08, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.17, h));
    col = mix(col, uZenith, smoothstep(0.12, 0.64, h));

    vec3 sd = normalize(uSunDir);
    float s = max(dot(d, sd), 0.0);
    col += uSunColor * (pow(s, 700.0) * 3.4 + pow(s, 26.0) * 0.6 + pow(s, 4.0) * 0.18);

    // wispy high clouds near the horizon
    vec2 cp = d.xz / (max(d.y, 0.0) + 0.35);
    float c = fbm(cp * 2.2 + vec2(uTime * 0.005, 0.0));
    float band = smoothstep(0.0, 0.16, h) * (1.0 - smoothstep(0.28, 0.7, h));
    c = smoothstep(0.5, 0.82, c) * band;
    col = mix(col, mix(vec3(1.0, 0.84, 0.74), vec3(0.96, 0.7, 0.64), smoothstep(0.0, 0.3, h)), c * 0.55 * uClouds);
    col = mix(col, uHorizon, smoothstep(0.05, -0.06, d.y) * 0.85);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const WATER_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDetail;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uHorizon;
  uniform vec3 uSky;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = vWorldPos.xz;
    float t = uTime;

    float a1 = p.x * 0.11 + p.y * 0.045 + t * 0.55;
    float a2 = p.y * 0.16 - p.x * 0.05 - t * 0.42;
    float a3 = (p.x + p.y) * 0.29 + t * 0.85;
    float a4 = (p.x - p.y) * 0.53 - t * 1.1;

    float dx = cos(a1) * 0.11 * 1.6 + cos(a3) * 0.29 * 0.35;
    float dz = cos(a2) * 0.16 * 1.6 + cos(a3) * 0.29 * 0.35;
    float amp = 0.16 + uDetail * 0.2;
    vec3 n = normalize(vec3(-dx * amp, 1.0, -dz * amp));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(viewDir, n), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 3.0);

    float tone = 0.5 + 0.5 * sin(p.x * 0.018 + p.y * 0.027 + t * 0.12);
    vec3 body = mix(uDeep, uShallow, 0.16 + 0.34 * tone + 0.08 * sin(a1));
    vec3 skyRef = mix(uHorizon, uSky, clamp(viewDir.y * 2.1, 0.0, 1.0));
    vec3 col = mix(body, skyRef, clamp(fres * 0.9, 0.0, 0.9));

    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + viewDir);
    float nh = max(dot(n, H), 0.0);
    float spec = pow(nh, 190.0);
    float broad = pow(nh, 26.0);
    col += uSunColor * (spec * 2.4 + broad * 0.24) * (0.55 + 0.45 * uDetail);

    float glint = smoothstep(0.78, 0.99, sin(a3 * 0.7) * 0.55 + sin(a4 * 1.3) * 0.45);
    col += vec3(1.0, 0.85, 0.72) * glint * 0.016 * uDetail;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAtmosphere(renderer: THREE.WebGLRenderer, scene: THREE.Scene, quality: QualityConfig): Atmosphere {
  const sunVec = new THREE.Vector3(SUN_DIR[0], SUN_DIR[1], SUN_DIR[2]).normalize();

  /* ---------------- sky ---------------- */
  const skyUniforms = {
    uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
    uMid: { value: new THREE.Color(PALETTE.skyMid) },
    uZenith: { value: new THREE.Color(PALETTE.skyZenith) },
    uSunColor: { value: new THREE.Color(PALETTE.sun) },
    uSunDir: { value: sunVec.clone() },
    uTime: { value: 0 },
    uClouds: { value: quality.waterDetail >= 2 ? 1 : quality.waterDetail === 1 ? 0.75 : 0.4 },
  };
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyGeo = new THREE.SphereGeometry(1400, 40, 20);
  const sky = new THREE.Mesh(skyGeo, skyMaterial);
  sky.name = 'sky';
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  /* ---------------- image-based lighting from the sky ---------------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSkyGeo = new THREE.SphereGeometry(40, 24, 12);
  const envSky = new THREE.Mesh(envSkyGeo, skyMaterial);
  envScene.add(envSky);
  const envLight = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d8) }),
  );
  envLight.position.copy(sunVec).multiplyScalar(30);
  envScene.add(envLight);
  const envRT = pmrem.fromScene(envScene, 0.02, 0.1, 100);
  scene.environment = envRT.texture;
  pmrem.dispose();
  envSkyGeo.dispose();
  envLight.geometry.dispose();
  (envLight.material as THREE.Material).dispose();

  /* ---------------- lights ---------------- */
  const sun = new THREE.DirectionalLight(0xffc18c, 3.25);
  sun.position.copy(sunVec).multiplyScalar(280);
  sun.target.position.set(4, 0, 0);
  sun.castShadow = quality.shadows;
  if (quality.shadows) {
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    const cam = sun.shadow.camera;
    cam.left = -155;
    cam.right = 155;
    cam.top = 155;
    cam.bottom = -155;
    cam.near = 40;
    cam.far = 640;
    cam.updateProjectionMatrix();
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.7;
  }
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 0.76);
  scene.add(hemi);

  const fill = new THREE.DirectionalLight(0x8ea6dd, 0.3);
  fill.position.set(140, 110, 120);
  scene.add(fill);

  /* ---------------- water ---------------- */
  const waterUniforms = {
    uTime: { value: 0 },
    uDetail: { value: quality.waterDetail === 2 ? 1 : quality.waterDetail === 1 ? 0.6 : 0.3 },
    uDeep: { value: new THREE.Color(PALETTE.waterDeep) },
    uShallow: { value: new THREE.Color(PALETTE.waterShallow) },
    uHorizon: { value: new THREE.Color(PALETTE.waterHorizon) },
    uSky: { value: new THREE.Color(0x5f7bb0) },
    uSunColor: { value: new THREE.Color(0xffe0b0) },
    uSunDir: { value: sunVec.clone() },
  };
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    fog: false,
  });
  const waterGeo = new THREE.PlaneGeometry(2000, 2000, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, waterMaterial);
  water.name = 'water';
  water.position.set(0, 0, 0);
  water.frustumCulled = false;
  scene.add(water);

  /* ---------------- atmosphere fog ---------------- */
  scene.background = new THREE.Color(PALETTE.fog);
  scene.fog = new THREE.Fog(PALETTE.fog, 300, 880);

  return {
    skyMaterial,
    waterMaterial,
    update(time: number) {
      skyUniforms.uTime.value = time;
      waterUniforms.uTime.value = time;
    },
    dispose() {
      skyGeo.dispose();
      waterGeo.dispose();
      skyMaterial.dispose();
      waterMaterial.dispose();
      envRT.dispose();
      scene.remove(sky, water, sun, sun.target, hemi, fill);
    },
  };
}
