// Cuerpos celestes. Cada función devuelve { group, update(segundos, camara, progreso) }.
import * as THREE from 'three';
import * as shaders from './shaders.js';

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const rand = random(11);
const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;

function canvasTexture(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function loadTextures(manager) {
  const loader = new THREE.TextureLoader(manager);
  const load = (file, color = true) => {
    const texture = loader.load(`${import.meta.env.BASE_URL}textures/${file}`);
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
  const textures = {
    saturn: load('saturn.jpg'),
    ring: load('saturn_ring_alpha.png'),
    moon: load('moon.jpg'),
    day: load('earth_daymap.jpg'),
    night: load('earth_nightmap.jpg'),
    clouds: load('earth_clouds.jpg', false),
    sun: load('sun.jpg'),
    milky: load('stars_milky_way.jpg'),
  };
  // Sin mipmaps para que no aparezca una costura en la unión del mapa del cielo
  textures.milky.minFilter = THREE.LinearFilter;
  textures.milky.generateMipmaps = false;
  textures.milky.wrapS = THREE.RepeatWrapping;
  textures.clouds.wrapS = THREE.RepeatWrapping;
  return textures;
}

let glowMap;
export function glow(color, size, opacity = 1) {
  glowMap ??= canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.15, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.09)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, opacity, ...additive }));
  sprite.scale.setScalar(size);
  return sprite;
}

function label(text, height = 0.36) {
  const font = "500 44px 'JetBrains Mono Variable', monospace";
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const width = Math.ceil(probe.measureText(text).width) + 24;
  const map = canvasTexture(width, 72, (ctx) => {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.95)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillText(text, 12, 38);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.scale.set((height * width) / 72, height, 1);
  return sprite;
}

const sphere = (radius, material, detail = 96) =>
  new THREE.Mesh(new THREE.SphereGeometry(radius, detail, detail * 0.66), material);

function moon(textures, radius, x, y, z) {
  const mesh = sphere(radius, new THREE.MeshStandardMaterial({ map: textures.moon, roughness: 1 }), 48);
  mesh.position.set(x, y, z);
  return mesh;
}

export function galaxy(ratio) {
  const count = 60000;
  const position = new Float32Array(count * 3);
  const tone = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const core = new THREE.Color(1.0, 0.72, 0.42);
  const arm = new THREE.Color(0.26, 0.46, 1.0);
  const nebula = new THREE.Color(1.0, 0.22, 0.48);
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const bulge = i < count * 0.2;
    // Parte de las estrellas rellena el disco entre los brazos
    const field = !bulge && i < count * 0.45;
    const r = bulge ? Math.abs(gauss()) * 1.3 : 0.4 + Math.pow(rand(), 0.85) * 5.4;
    const branch = (i % 4) * (Math.PI / 2);
    const a = bulge || field ? rand() * Math.PI * 2 : branch + r * 1.15 + gauss() * (0.62 - r * 0.05);
    position.set(
      [
        Math.cos(a) * r + gauss() * 0.22,
        gauss() * (bulge ? 0.55 * Math.max(0, 1 - r / 1.6) : 0.14),
        Math.sin(a) * r + gauss() * 0.22,
      ],
      i * 3,
    );
    color.copy(core).lerp(arm, THREE.MathUtils.smoothstep(r, 0.5, 3.4));
    const knot = !bulge && !field && rand() > 0.985;
    if (knot) color.copy(nebula);
    const intensity = (bulge ? 0.24 : field ? 0.26 : 0.5) * (0.4 + rand() * 0.9);
    tone.set([color.r * intensity, color.g * intensity, color.b * intensity], i * 3);
    size[i] = knot ? 5 + rand() * 4 : rand() > 0.995 ? 4.5 : 1 + rand() * 1.7;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('tone', new THREE.BufferAttribute(tone, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const time = { value: 0 };
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uRatio: { value: ratio } },
      vertexShader: shaders.galaxyVertex,
      fragmentShader: shaders.starPointsFragment,
      ...additive,
    }),
  );

  const disc = new THREE.Group();
  disc.add(points);
  disc.rotation.set(0.62, 0, -0.38);
  const group = new THREE.Group();
  group.add(disc, glow(0xffc58a, 3.2, 0.55), glow(0xfff1dc, 1.1, 0.9));
  return { group, update: (seconds) => (time.value = seconds + 40) };
}

export function saturn(textures) {
  const radius = 2.15;
  const inner = radius * 1.24;
  const outer = radius * 2.3;
  const sun = new THREE.Vector3(-0.55, 0.42, 0.72).normalize();
  const center = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);

  const body = sphere(
    radius,
    new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: textures.saturn },
        uRing: { value: textures.ring },
        uSun: { value: sun },
        uCenter: { value: center },
        uAxis: { value: axis },
        uInner: { value: inner },
        uOuter: { value: outer },
      },
      vertexShader: shaders.surfaceVertex,
      fragmentShader: shaders.planetFragment,
    }),
    128,
  );
  body.scale.y = 0.91;

  const geometry = new THREE.RingGeometry(inner, outer, 256, 1);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (Math.hypot(position.getX(i), position.getY(i)) - inner) / (outer - inner), 0.5);
  }
  geometry.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uRing: { value: textures.ring }, uSun: { value: sun }, uCenter: { value: center }, uRadius: { value: radius } },
      vertexShader: shaders.surfaceVertex,
      fragmentShader: shaders.ringFragment,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );

  const system = new THREE.Group();
  system.add(body, ring);
  system.rotation.set(0.38, 0, -0.3);

  const moons = [
    [0.2, 5.4, 0.05, 0.3],
    [0.12, 6.3, 0.032, 2.6],
    [0.09, 3.9, 0.08, 4.4],
  ].map(([size, orbit, speed, phase]) => ({ mesh: moon(textures, size, 0, 0, 0), orbit, speed, phase }));
  system.add(...moons.map((m) => m.mesh));

  const group = new THREE.Group();
  group.add(system);
  return {
    group,
    update(seconds) {
      body.rotation.y = seconds * 0.03;
      moons.forEach(({ mesh, orbit, speed, phase }) => {
        const a = seconds * speed + phase;
        mesh.position.set(Math.cos(a) * orbit, 0, Math.sin(a) * orbit);
      });
      group.updateMatrixWorld();
      system.getWorldPosition(center);
      axis.set(0, 1, 0).transformDirection(system.matrixWorld);
      // El sombreado trabaja en unidades de mundo, así que sigue la escala del grupo
      const scale = group.scale.x;
      body.material.uniforms.uInner.value = inner * scale;
      body.material.uniforms.uOuter.value = outer * scale;
      ring.material.uniforms.uRadius.value = radius * scale;
    },
  };
}

// La constelación recorre las etapas de una entrega: del commit a producción
const PIPELINE = [
  ['Git', -3.7, -1.7],
  ['GitHub Actions', -4.0, 0.6],
  ['Jenkins', -2.4, 2.5],
  ['Docker', 0.3, 3.1],
  ['Kubernetes', 2.8, 2.0],
  ['Azure', 3.7, -0.3],
  ['AWS', 2.5, -2.4],
];

export function constellation(textures) {
  const time = { value: 0 };
  const star = sphere(
    1.35,
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: textures.sun }, uTime: time },
      vertexShader: shaders.surfaceVertex,
      fragmentShader: shaders.sunFragment,
    }),
  );
  const corona = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      vertexShader: shaders.billboardVertex,
      fragmentShader: shaders.coronaFragment,
      ...additive,
    }),
  );

  const net = new THREE.Group();
  const nodes = PIPELINE.map(([name, x, y], i) => {
    const node = new THREE.Vector3(x, y, Math.sin(i * 1.7) * 0.5);
    const dot = glow(0x9fd0ff, 0.95);
    dot.position.copy(node);
    const core = glow(0xffffff, 0.3);
    core.position.copy(node);
    const text = label(name, 0.34);
    text.position.set(node.x, node.y - 0.46, node.z);
    net.add(dot, core, text);
    return node;
  });
  const curve = new THREE.CatmullRomCurve3(nodes);
  net.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(200)),
      new THREE.LineBasicMaterial({ color: 0x4f8dff, ...additive, opacity: 0.45 }),
    ),
  );
  const pulses = Array.from({ length: 4 }, () => glow(0x7ff5d0, 0.55));
  net.add(...pulses);

  const group = new THREE.Group();
  group.add(star, corona, net);
  return {
    group,
    update(seconds, camera) {
      time.value = seconds;
      star.rotation.y = seconds * 0.04;
      corona.lookAt(camera.position);
      net.rotation.y = Math.sin(seconds * 0.16) * 0.16;
      pulses.forEach((pulse, i) => curve.getPointAt((seconds * 0.07 + i / pulses.length) % 1, pulse.position));
    },
  };
}

const SANTIAGO = { lat: -33.45, lon: -70.65 };

function onSphere(lat, lon, radius) {
  const phi = THREE.MathUtils.degToRad(lon + 180);
  const theta = THREE.MathUtils.degToRad(90 - lat);
  return new THREE.Vector3(
    -Math.cos(phi) * Math.sin(theta),
    Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
  ).multiplyScalar(radius);
}

function satellite() {
  const metal = new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 0.85, roughness: 0.35 });
  const foil = new THREE.MeshStandardMaterial({ color: 0xc9912f, metalness: 0.9, roughness: 0.4 });
  const cells = new THREE.MeshStandardMaterial({ color: 0x16285c, metalness: 0.7, roughness: 0.25 });
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), foil);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 8), metal);
  boom.rotation.z = Math.PI / 2;
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 12, 0, Math.PI * 2, 0, 0.9), metal);
  dish.position.y = -0.2;
  group.add(body, boom, dish);
  [-0.4, -0.27, 0.27, 0.4].forEach((x) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.3, 0.012), cells);
    panel.position.x = x;
    group.add(panel);
  });
  return group;
}

export function earth(textures) {
  const radius = 2.8;
  const sun = new THREE.Vector3(-0.92, 0.25, 0.04).normalize();
  const time = { value: 0 };
  const globe = sphere(
    radius,
    new THREE.ShaderMaterial({
      uniforms: {
        uDay: { value: textures.day },
        uNight: { value: textures.night },
        uClouds: { value: textures.clouds },
        uSun: { value: sun },
        uTime: time,
      },
      vertexShader: shaders.surfaceVertex,
      fragmentShader: shaders.earthFragment,
    }),
    160,
  );
  const air = sphere(
    radius * 1.075,
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: sun }, uColor: { value: new THREE.Color(0.16, 0.45, 1.0) } },
      vertexShader: shaders.surfaceVertex,
      fragmentShader: shaders.atmosphereFragment,
      side: THREE.BackSide,
      ...additive,
    }),
  );

  // Marcador de Santiago de Chile, orientado hacia la cámara
  const home = onSphere(SANTIAGO.lat, SANTIAGO.lon, radius * 1.012);
  const marker = new THREE.Group();
  marker.position.copy(home);
  marker.lookAt(home.clone().multiplyScalar(2));
  const pin = glow(0x5dffc0, 0.34);
  const pulse = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.135, 48),
    new THREE.MeshBasicMaterial({ color: 0x5dffc0, side: THREE.DoubleSide, ...additive }),
  );
  marker.add(pin, pulse);
  const place = label('Santiago, Chile', 0.3);
  place.position.copy(home).multiplyScalar(1.16);
  place.center.set(-0.1, 0.5);
  globe.add(marker, place);

  const yaw = -Math.atan2(home.x, home.z);
  const tilt = new THREE.Group();
  tilt.rotation.x = -0.32;
  tilt.add(globe);

  const probe = satellite();
  const luna = moon(textures, 0.42, 3.9, 2.6, -5);

  const group = new THREE.Group();
  group.add(tilt, air, probe, luna);
  return {
    group,
    update(seconds) {
      time.value = seconds;
      // El desfase compensa que la cámara ve el planeta desde un costado
      globe.rotation.y = yaw - 0.34 + Math.sin(seconds * 0.07) * 0.1;
      const k = (seconds * 0.45) % 1;
      pulse.scale.setScalar(1 + k * 2.4);
      pulse.material.opacity = 1 - k;
      const a = seconds * 0.16 + 1.2;
      probe.position.set(Math.cos(a) * 3.9, Math.sin(a) * 1.5, Math.sin(a) * 3.6);
      probe.rotation.set(0.4, a, 0.3);
    },
  };
}

export function blackHole(textures) {
  const unit = 0.56;
  const center = new THREE.Vector3();
  const tilt = new THREE.Matrix3();
  const uniforms = {
    uTime: { value: 0 },
    uUnit: { value: unit },
    uCenter: { value: center },
    uTilt: { value: tilt },
  };
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: shaders.billboardVertex,
      fragmentShader: shaders.blackHoleFragment,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    }),
  );
  const group = new THREE.Group();
  group.add(plane);
  const rotation = new THREE.Matrix4();
  const euler = new THREE.Euler(0, 0, -0.14, 'ZXY');
  return {
    group,
    update(seconds, camera) {
      uniforms.uTime.value = seconds;
      group.updateMatrixWorld();
      group.getWorldPosition(center);
      uniforms.uUnit.value = unit * group.scale.x;
      // El disco se ve siempre con la misma inclinación, aunque la cámara lo mire desde abajo
      euler.x = 0.2 - Math.atan2(camera.position.y - center.y, camera.position.z - center.z);
      tilt.setFromMatrix4(rotation.makeRotationFromEuler(euler)).transpose();
      plane.lookAt(camera.position);
    },
  };
}
