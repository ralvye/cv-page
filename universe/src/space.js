import * as THREE from 'three';
import { diskFragment, haloFragment, skyFragment, starFragment, uvVertex } from './shaders.js';

const GAP = 60; // distancia en Z entre escenas
const DISTANCE = 14;

function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const rand = random(7);

function canvasTexture(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function shader(fragmentShader, uniforms, options = {}) {
  return new THREE.ShaderMaterial({ vertexShader: uvVertex, fragmentShader, uniforms, ...options });
}

function circle(radius, start = 0, length = Math.PI * 2, opacity = 0.35) {
  const points = Array.from({ length: 129 }, (_, i) => {
    const a = start + (length * i) / 128;
    return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
  });
  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity }),
  );
}

// Estrellas como segmentos que se estiran según la velocidad del viaje
function starfield(count) {
  const position = [];
  const end = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 2.5 + Math.pow(rand(), 0.7) * 45;
    const p = [Math.cos(angle) * radius, Math.sin(angle) * radius, rand() * 120];
    position.push(...p, ...p);
    end.push(0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uCamera: { value: 0 }, uDrift: { value: 0 }, uStretch: { value: 0.1 } },
    vertexShader: /* glsl */ `
      attribute float end;
      uniform float uCamera, uDrift, uStretch;
      varying float vAlpha;
      void main() {
        float depth = mod(uCamera - position.z - uDrift, 120.0);
        vec3 p = vec3(position.xy, uCamera - depth - end * uStretch);
        vAlpha = smoothstep(120.0, 70.0, depth) * smoothstep(0.0, 4.0, depth) * (1.0 - end * 0.7);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() { gl_FragColor = vec4(0.82, 0.87, 1.0, vAlpha); }
    `,
    ...additive,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  return lines;
}

function dust(count) {
  const position = [];
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(150);
    position.push(v.x, v.y, v.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xbfc9ee, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.7 }),
  );
}

function planet(radius, options) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 64, 48),
    new THREE.MeshStandardMaterial({ roughness: 1, ...options }),
  );
}

function moon(radius, x, y, z) {
  const mesh = planet(radius, { color: 0x8d8a88 });
  mesh.position.set(x, y, z);
  return mesh;
}

function saturn() {
  const bands = ['#d8c7a6', '#b99c78', '#e8dcc0', '#8f7860', '#cbb592', '#a89a88'];
  const surface = canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = bands[0];
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.7;
    for (let y = 0; y < h; y += 4 + rand() * 18) {
      ctx.fillStyle = bands[Math.floor(rand() * bands.length)];
      ctx.fillRect(0, y, w, 6 + rand() * 30);
    }
  });
  const ringTexture = canvasTexture(512, 4, (ctx, w, h) => {
    for (let x = 0; x < w; x += 2) {
      const gap = x > 330 && x < 352;
      const alpha = gap ? 0.05 : 0.2 + rand() * 0.75;
      ctx.fillStyle = `rgba(${190 + rand() * 45}, ${170 + rand() * 40}, ${145 + rand() * 35}, ${alpha})`;
      ctx.fillRect(x, 0, 2, h);
    }
  });

  const inner = 3.9;
  const outer = 7.6;
  const geometry = new THREE.RingGeometry(inner, outer, 160, 1);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (Math.hypot(position.getX(i), position.getY(i)) - inner) / (outer - inner), 0.5);
  }
  const ring = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      map: ringTexture,
      color: 0x9a9187,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2 + 0.3;

  const group = new THREE.Group();
  const body = planet(3, { map: surface });
  group.add(body, ring);
  group.rotation.z = -0.22;
  group.userData.body = body;
  return group;
}

export function createSpace(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));

  const glowTexture = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const glow = (color, size) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, ...additive }));
    sprite.scale.setScalar(size);
    return sprite;
  };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const time = { value: 0 };

  const skyUniforms = { uProgress: { value: 0 }, uTime: time, uAspect: { value: 1 } };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: skyFragment,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;

  const stars = starfield(1400);
  const farStars = dust(1800);
  const sun = new THREE.DirectionalLight(0xfff1de, 3.2);
  sun.position.set(8, 3, 2);
  scene.add(sky, stars, farStars, sun, new THREE.AmbientLight(0x6070a0, 0.25));

  // 02 · Saturno
  const experience = new THREE.Group();
  const giant = saturn();
  const flare = glow(0xbfdcff, 3);
  flare.position.set(4.6, 0.2, -4);
  experience.add(giant, flare, moon(0.35, -6.5, 3.6, -6), moon(0.16, -8, 4.8, -5), moon(0.55, 7.5, -2.6, -7));

  // 03 · Estrellas y constelación
  const skills = new THREE.Group();
  const net = new THREE.Group();
  const nodes = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.4;
    const r = 0.55 + rand() * 0.55;
    return new THREE.Vector3(Math.cos(a) * 7 * r, Math.sin(a) * 4 * r, (rand() - 0.5) * 4);
  });
  const edges = [];
  nodes.forEach((node) => {
    [...nodes]
      .sort((a, b) => node.distanceTo(a) - node.distanceTo(b))
      .slice(1, 4)
      .forEach((other) => edges.push(node, other));
    const dot = glow(0x9fd0ff, 0.7);
    dot.position.copy(node);
    net.add(dot);
  });
  net.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(edges),
      new THREE.LineBasicMaterial({ color: 0x6da8ff, ...additive, opacity: 0.3 }),
    ),
  );
  const suns = [
    [1.15, -2.6, 0x2f8fff],
    [0.6, 0.5, 0x9fd4ff],
  ].map(([radius, x, color]) => {
    const star = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 32),
      shader(starFragment, { uTime: time, uColor: { value: new THREE.Color(color) } }),
    );
    star.position.x = x;
    star.add(glow(color, radius * 6.5));
    return star;
  });
  const orbits = [1.3, 1.45, 1.65].map((r) => {
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.03, 8, 128),
      new THREE.MeshBasicMaterial({ color: 0xffc49a, ...additive, opacity: 0.4 }),
    );
    orbit.position.x = -0.8;
    return orbit;
  });
  skills.add(net, ...suns, ...orbits);

  // 04 · Agujero negro
  const projects = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.55, 64, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const inner = 1.9;
  const outer = 8.5;
  const disk = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 160, 24),
    shader(
      diskFragment,
      { uTime: time, uInner: { value: inner }, uOuter: { value: outer } },
      { ...additive, side: THREE.DoubleSide },
    ),
  );
  disk.rotation.x = -Math.PI / 2 + 0.17;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), shader(haloFragment, { uTime: time }, additive));
  const hud = [
    circle(3.35),
    circle(3.55, 0.3, 2.2, 0.2),
    circle(6.4, -0.75, 1.5),
    circle(6.4, Math.PI - 0.75, 1.5),
    circle(6.7, -0.5, 1, 0.15),
  ];
  projects.add(core, disk, halo, ...hud, moon(0.45, 9, 3.6, -5), moon(0.3, -9.5, -3.4, -3), moon(0.2, -8, 2.8, -4));

  const groups = [null, experience, skills, projects];
  groups.forEach((group, i) => {
    if (!group) return;
    group.position.z = -i * GAP;
    scene.add(group);
  });

  let distance = DISTANCE;
  let portrait = false;
  const pointer = new THREE.Vector2();
  addEventListener('pointermove', (e) => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));

  return {
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      skyUniforms.uAspect.value = camera.aspect;
      // En pantallas verticales la cámara se aleja para que todo quepa
      portrait = camera.aspect < 1;
      distance = DISTANCE * Math.min(Math.max(1, 1.25 / camera.aspect), 1.9);
    },

    render(progress, seconds, speed) {
      time.value = seconds;
      skyUniforms.uProgress.value = progress;

      camera.position.set(pointer.x * 0.8, -pointer.y * 0.6, distance - progress * GAP);
      camera.lookAt(0, 0, camera.position.z - distance);
      farStars.position.copy(camera.position);
      stars.material.uniforms.uCamera.value = camera.position.z;
      stars.material.uniforms.uDrift.value = seconds * 1.5;
      stars.material.uniforms.uStretch.value = 0.12 + Math.min(speed * 6, 6) + (progress > 3.6 ? 1.4 : 0);

      groups.forEach((group, i) => {
        if (group) group.visible = progress - i > -1.15 && progress - i < 0.7;
      });

      // Saturno sale hacia la izquierda al pasar a las habilidades
      giant.position.x = (portrait ? 0 : 0.8) - Math.max(0, progress - 1) * 9;
      giant.userData.body.rotation.y = seconds * 0.04;
      net.rotation.y = Math.sin(seconds * 0.12) * 0.25;
      orbits.forEach((orbit, i) => orbit.rotation.set(0.5 + i * 0.25, Math.sin(seconds * 0.3 + i) * 0.4, 0));
      hud.forEach((line, i) => (line.rotation.z = seconds * 0.06 * (i % 2 ? -1 : 1) * (i > 1 ? 0.4 : 1)));

      renderer.render(scene, camera);
    },
  };
}
