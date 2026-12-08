/* =========================================================
   Esmalte Odontologia · cena 3D
   Um molar procedural (campo de distância + Marching Cubes) em
   vidro: o esmalte transmite a luz, um "scanner" desce pelo dente
   no scroll e revela a dentina e depois a polpa e os canais.
   Sem modelos externos: toda a geometria nasce aqui.
   ========================================================= */
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* Etapas do scroll do hero (o texto de cada uma está no HTML) */
export const STAGES = ['esmalte', 'dentina', 'polpa'];

const COLORS = {
  night: new THREE.Color('#0a1c22'),
  deep: new THREE.Color('#123640'),
  aqua: new THREE.Color('#9fe3dd'),
  champagne: new THREE.Color('#e8cfa6'),
  ivory: new THREE.Color('#f3e6cf'),
  pulp: new THREE.Color('#e9705c'),
};

/* ---------- Funções de distância (SDF) ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
};
const smax = (a, b, k) => -smin(-a, -b, k);
const sdSphere = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
const sdEllipsoid = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
// Cone arredondado entre dois pontos (raiz afunilando)
const sdRoundCone = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = x - ax, pay = y - ay, paz = z - az;
  const yv = pax * bax + pay * bay + paz * baz;
  const zv = yv - l2;
  const xx = (pax * l2 - bax * yv) ** 2 + (pay * l2 - bay * yv) ** 2 + (paz * l2 - baz * yv) ** 2;
  const y2 = yv * yv * l2;
  const z2 = zv * zv * l2;
  const k = Math.sign(rr) * rr * rr * xx;
  if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(xx + z2) * il2 - r2;
  if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(xx + y2) * il2 - r1;
  return (Math.sqrt(xx * a2 * il2) + yv * rr) * il2 - r1;
};

// Molar: coroa com quatro cúspides e sulco central, duas raízes levemente abertas
function toothSDF(x, y, z) {
  let d = sdEllipsoid(x, y, z, 0, 0.3, 0, 0.56, 0.36, 0.48);
  // cúspides
  d = smin(d, sdSphere(x, y, z, 0.24, 0.5, 0.2, 0.24), 0.16);
  d = smin(d, sdSphere(x, y, z, -0.24, 0.5, 0.2, 0.24), 0.16);
  d = smin(d, sdSphere(x, y, z, 0.24, 0.52, -0.19, 0.25), 0.16);
  d = smin(d, sdSphere(x, y, z, -0.24, 0.48, -0.19, 0.23), 0.16);
  // sulco central (fissuras em cruz)
  d = smax(d, -sdEllipsoid(x, y, z, 0, 0.8, 0, 0.42, 0.13, 0.06), 0.06);
  d = smax(d, -sdEllipsoid(x, y, z, 0, 0.8, 0, 0.06, 0.13, 0.36), 0.06);
  // colo do dente: afina antes das raízes
  d = smax(d, -(0.6 - Math.hypot(x * 0.55, z * 0.65) + (y + 0.02) * 2.2) * 0.35, 0.12);
  // raízes
  const r1 = sdRoundCone(x, y, z, 0.25, 0.08, 0, 0.36, -0.86, 0.04, 0.24, 0.07);
  const r2 = sdRoundCone(x, y, z, -0.25, 0.08, 0, -0.32, -0.84, -0.03, 0.24, 0.07);
  d = smin(d, r1, 0.14);
  d = smin(d, r2, 0.14);
  return d;
}

// Polpa: câmara pulpar com cornos voltados às cúspides e dois canais
function pulpSDF(x, y, z) {
  let d = sdEllipsoid(x, y, z, 0, 0.3, 0, 0.26, 0.12, 0.2);
  d = smin(d, sdRoundCone(x, y, z, 0, 0.3, 0, 0.17, 0.46, 0.13, 0.08, 0.03), 0.06);
  d = smin(d, sdRoundCone(x, y, z, 0, 0.3, 0, -0.17, 0.46, 0.13, 0.08, 0.03), 0.06);
  d = smin(d, sdRoundCone(x, y, z, 0, 0.3, 0, 0.17, 0.47, -0.13, 0.08, 0.03), 0.06);
  d = smin(d, sdRoundCone(x, y, z, 0, 0.3, 0, -0.17, 0.45, -0.13, 0.08, 0.03), 0.06);
  d = smin(d, sdRoundCone(x, y, z, 0.18, 0.24, 0, 0.34, -0.76, 0.04, 0.075, 0.02), 0.06);
  d = smin(d, sdRoundCone(x, y, z, -0.18, 0.24, 0, -0.3, -0.74, -0.03, 0.075, 0.02), 0.06);
  return d;
}

// Poligoniza um SDF e devolve uma BufferGeometry compacta (o MarchingCubes é descartado)
function buildGeometry(sdf, res, offset = 0) {
  const mc = new MarchingCubes(res, new THREE.MeshBasicMaterial(), false, false, 90000);
  mc.isolation = 0;
  const { size, size2, field } = mc;
  const h = size / 2;
  for (let k = 0; k < size; k++) {
    const z = (k - h) / h;
    for (let j = 0; j < size; j++) {
      const y = (j - h) / h;
      for (let i = 0; i < size; i++) {
        const x = (i - h) / h;
        field[i + j * size + k * size2] = -(sdf(x, y, z) + offset);
      }
    }
  }
  mc.update();
  const n = mc.count;
  const pos = mc.positionArray.slice(0, n * 3);
  const nor = mc.normalArray.slice(0, n * 3);
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
  }
  mc.geometry.dispose();
  mc.material.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}

/* ---------- Shaders auxiliares ---------- */
const backdropMaterial = () => new THREE.ShaderMaterial({
  depthWrite: false,
  uniforms: {
    uTime: { value: 0 },
    uNight: { value: COLORS.night },
    uDeep: { value: COLORS.deep },
    uAqua: { value: COLORS.aqua },
    uGlow: { value: 1 },
    uAspect: { value: 1 },
    uFocus: { value: new THREE.Vector2(0.62, 0.52) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime, uGlow, uAspect;
    uniform vec3 uNight, uDeep, uAqua;
    uniform vec2 uFocus;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    void main(){
      vec2 p = vUv - uFocus; p.x *= uAspect;
      float r = length(p);
      vec3 col = mix(uDeep, uNight, smoothstep(0.0, 0.95, r));
      // halo de luz atrás do dente, respirando devagar
      float halo = exp(-r * r * 9.0) * (0.55 + 0.08 * sin(uTime * 0.6));
      col += uAqua * halo * 0.5 * uGlow;
      col += uAqua * exp(-r * r * 30.0) * 0.22 * uGlow;
      // faixas de luz suaves, como reflexo de luminária
      float band = smoothstep(0.35, 0.0, abs(vUv.y - 0.86 + 0.18 * vUv.x)) * 0.05;
      col += uAqua * band;
      col += (hash(vUv * 900.0 + uTime) - 0.5) * 0.012; // grão contra banding
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

/* ---------- Cena ---------- */
export function createToothScene(canvas, { isMobile = false, lowPower = false, reducedMotion = false } = {}) {
  const light = isMobile || lowPower;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !light, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0.2, 7.2);

  // Reflexos: um estúdio neutro pré-filtrado
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  // Fundo dentro do WebGL (o vidro precisa de algo para refratar)
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMaterial());
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  const keyLight = new THREE.DirectionalLight(COLORS.champagne, 2.2);
  keyLight.position.set(3, 4, 4);
  const rimLight = new THREE.DirectionalLight(COLORS.aqua, 3);
  rimLight.position.set(-4, 1.5, -3);
  scene.add(keyLight, rimLight, new THREE.AmbientLight(0x9fc9cf, 0.35));

  /* Dente */
  const res = light ? 52 : 78;
  const toothGeo = buildGeometry(toothSDF, res);
  const dentinGeo = buildGeometry(toothSDF, light ? 44 : 60, 0.1);
  const pulpGeo = buildGeometry(pulpSDF, light ? 44 : 64);

  // Plano de corte do scanner: tudo acima de "h" na dentina e na polpa fica oculto
  const scanPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -10);
  // Corte frontal da etapa 3: abre a dentina ao meio para mostrar a polpa
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10);

  const enamelMat = light
    ? new THREE.MeshPhysicalMaterial({
      color: 0xe9fbf9, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.42,
      clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.4, iridescenceIOR: 1.3,
      depthWrite: false, envMapIntensity: 1.4,
    })
    : new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.07, metalness: 0, transmission: 1, thickness: 1.3, ior: 1.46,
      attenuationColor: new THREE.Color('#c9f4ef'), attenuationDistance: 4.5, specularColor: new THREE.Color('#e8fffb'),
      clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.45, iridescenceIOR: 1.28,
      iridescenceThicknessRange: [120, 420], specularIntensity: 1, envMapIntensity: 1.3,
    });
  const dentinMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.ivory, roughness: 0.42, sheen: 1, sheenColor: COLORS.champagne, sheenRoughness: 0.5,
    emissive: COLORS.champagne, emissiveIntensity: 0.06, clippingPlanes: [scanPlane, cutPlane],
    side: THREE.DoubleSide,
    transparent: light, opacity: light ? 0.9 : 1,
  });
  const pulpMat = new THREE.MeshStandardMaterial({
    color: COLORS.pulp, emissive: COLORS.pulp, emissiveIntensity: 0, roughness: 0.4,
    clippingPlanes: [scanPlane],
  });

  const tooth = new THREE.Group();
  const SCALE = 1.45;
  const enamel = new THREE.Mesh(toothGeo, enamelMat);
  const dentin = new THREE.Mesh(dentinGeo, dentinMat);
  const pulp = new THREE.Mesh(pulpGeo, pulpMat);
  enamel.renderOrder = 2;
  // Brilho de borda (fresnel) por cima do vidro: o contorno acende em aqua
  const rimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: COLORS.aqua }, uWarm: { value: COLORS.champagne }, uStrength: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vY = position.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uWarm; uniform float uStrength;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
        vec3 c = mix(uWarm, uColor, smoothstep(-0.6, 0.6, vY));
        gl_FragColor = vec4(c * f * 0.95 * uStrength, f * uStrength);
      }
    `,
  });
  const rim = new THREE.Mesh(toothGeo, rimMat);
  rim.renderOrder = 3;
  [enamel, dentin, pulp, rim].forEach((m) => m.scale.setScalar(SCALE));
  tooth.add(pulp, dentin, enamel, rim);
  scene.add(tooth);

  // Anel do scanner (desce junto com o plano de corte)
  const scanRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.008, 8, 160),
    new THREE.MeshBasicMaterial({ color: COLORS.aqua, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scanRing.rotation.x = Math.PI / 2;
  const scanDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1, 64),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uOpacity: { value: 0 }, uColor: { value: COLORS.aqua } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; void main(){ float r = length(vUv-0.5)*2.0; float a = smoothstep(1.0,0.55,r)*0.22 + smoothstep(1.0,0.96,r)*smoothstep(0.9,0.98,r)*0.8; gl_FragColor = vec4(uColor, a*uOpacity); }',
    }),
  );
  scanDisc.rotation.x = -Math.PI / 2;
  const scanner = new THREE.Group();
  scanner.add(scanRing, scanDisc);
  scene.add(scanner);

  // Órbita: anel fino inclinado em volta do dente
  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.004, 6, 220),
    new THREE.MeshBasicMaterial({ color: COLORS.champagne, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  orbit.rotation.set(1.28, 0.18, 0.3);
  scene.add(orbit);

  // Partículas: brilho em suspensão (poucas no mobile)
  const COUNT = light ? 90 : 260;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(COUNT * 3);
  const pSeed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const r = 1.6 + Math.random() * 2.6;
    const a = Math.random() * Math.PI * 2;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
    pPos[i * 3 + 2] = Math.sin(a) * r - 1;
    pSeed[i] = Math.random();
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uColor: { value: COLORS.aqua } },
    vertexShader: /* glsl */`
      attribute float aSeed; uniform float uTime, uPx; varying float vA;
      void main(){
        vec3 p = position;
        p.y += mod(uTime * (0.05 + aSeed * 0.08) + aSeed * 4.2, 4.2) - 2.1 - position.y * 0.0;
        p.x += sin(uTime * 0.3 + aSeed * 20.0) * 0.08;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.2 + aSeed * 2.6) * uPx * (6.0 / -mv.z);
        vA = (0.25 + 0.75 * sin(uTime * (0.8 + aSeed) + aSeed * 30.0) * 0.5 + 0.5) * smoothstep(2.1, 1.2, abs(p.y));
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vA * 0.7); }
    `,
  });
  const points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  /* ---------- Estado ---------- */
  const rig = { intro: 0, spin: 0 };
  const pointer = new THREE.Vector2();
  const pointerSmooth = new THREE.Vector2();
  let progress = 0; // 0..1 ao longo do hero
  let pSmooth = progress;
  let time = 0;
  let width = 1, height = 1;

  // Composição: no desktop o dente fica à direita; no retrato, no alto e centralizado
  const layout = { x: 1.15, y: 0.05, s: 1 };
  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    backdrop.material.uniforms.uAspect.value = aspect;
    if (aspect < 0.8) {
      layout.x = 0; layout.y = 1.0; layout.s = 0.58;
      backdrop.material.uniforms.uFocus.value.set(0.5, 0.74);
    } else if (aspect < 1.25) {
      layout.x = 0.75; layout.y = 0.25; layout.s = 0.85;
      backdrop.material.uniforms.uFocus.value.set(0.6, 0.6);
    } else {
      layout.x = 1.2; layout.y = 0.02; layout.s = 1;
      backdrop.material.uniforms.uFocus.value.set(0.66, 0.5);
    }
    pMat.uniforms.uPx.value = renderer.getPixelRatio();
  }
  resize();

  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function render(dt = 1 / 60) {
    time += dt;
    const k = 1 - Math.exp(-dt * 5);
    pSmooth += (progress - pSmooth) * (reducedMotion ? 1 : k);
    pointerSmooth.lerp(pointer, 1 - Math.exp(-dt * 3));
    const p = pSmooth;

    // Etapa 1→2: o scanner desce e revela a dentina; 2→3: a polpa acende
    const scan = smooth(0.2, 0.62, p); // 0 = topo, 1 = base
    const yTop = 1.35, yBot = -1.45;
    const h = mix(yTop, yBot, scan);
    const scanVis = smooth(0.14, 0.24, p) * (1 - smooth(0.6, 0.7, p));
    scanRing.material.opacity = scanVis * 0.95;
    scanDisc.material.uniforms.uOpacity.value = scanVis;
    // largura do anel acompanha o perfil do dente
    const w = 0.45 + 0.75 * smooth(-1.4, 0.2, h) - 0.25 * smooth(0.6, 1.3, h);
    scanner.scale.set(w * 1.3 * layout.s, 1, w * 1.1 * layout.s);

    const pulpOn = smooth(0.6, 0.85, p);
    // a dentina se abre ao meio, de frente para a câmera
    cutPlane.constant = mix(10, tooth.position.z + 0.02, smooth(0.62, 0.8, p));
    rimMat.uniforms.uStrength.value = 1 - scan * 0.35;
    pulpMat.emissiveIntensity = 0.1 + pulpOn * 0.9;
    if (light) enamelMat.opacity = 0.42 - scan * 0.14;
    else {
      // menos refração enquanto o interior aparece, para não distorcer a dentina
      enamelMat.thickness = mix(1.3, 0.08, scan);
      enamelMat.ior = mix(1.46, 1.15, scan);
    }

    // Movimento do dente: entra girando, acompanha o cursor e gira devagar com o scroll
    const intro = rig.intro;
    tooth.position.set(
      layout.x - p * 0.35 * (layout.x > 0 ? 1 : 0),
      layout.y + Math.sin(time * 0.8) * 0.06 * (reducedMotion ? 0 : 1) - intro * 0.6,
      -intro * 2,
    );
    const s = layout.s * (1 + smooth(0.55, 1, p) * (layout.x > 0 ? 0.12 : 0));
    tooth.scale.setScalar(s);
    tooth.rotation.set(
      0.16 + pointerSmooth.y * -0.18 + smooth(0.2, 0.9, p) * 0.12,
      -0.5 + time * (reducedMotion ? 0 : 0.18) + p * Math.PI * 1.1 + pointerSmooth.x * 0.45 + rig.spin + intro * -2.4,
      pointerSmooth.x * -0.06 + 0.05,
    );

    // Plano de corte em coordenadas do mundo: mantém visível o que está acima do scanner
    const hw = tooth.position.y + h * s;
    scanPlane.constant = -hw;
    scanner.position.set(tooth.position.x, hw, tooth.position.z);

    orbit.position.copy(tooth.position);
    orbit.scale.setScalar(s * (1 + intro * 0.6));
    orbit.rotation.z = 0.3 + time * 0.05;
    orbit.material.opacity = 0.35 * (1 - intro);
    points.position.x = tooth.position.x * 0.6;

    backdrop.material.uniforms.uTime.value = time;
    pMat.uniforms.uTime.value = time;
    camera.position.x = pointerSmooth.x * 0.15;
    camera.position.y = 0.2 + pointerSmooth.y * 0.1;
    camera.lookAt(0, 0.1, 0);

    renderer.render(scene, camera);
  }

  return {
    rig,
    render,
    resize,
    setScroll(v) { progress = clamp(v, 0, 1); },
    setPointer(x, y) { pointer.set(x, y); },
    currentStage() { return progress < 0.3 ? 0 : progress < 0.66 ? 1 : 2; },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m) return;
          Object.values(m).forEach((v) => v?.isTexture && v.dispose());
          m.dispose();
        });
      });
      envRT.dispose();
      renderer.dispose();
    },
  };
}
