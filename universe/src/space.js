import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import * as shaders from './shaders.js';
import { blackHole, constellation, earth, galaxy, loadTextures, random, saturn } from './objects.js';

const GAP = 60; // distancia en Z entre escenas
const DISTANCE = 14;
const FOV = 50;
const DEPTH = 120;
const rand = random(7);

// Estrellas lejanas con color según su temperatura y centelleo
function skyStars(count, ratio, time) {
  const position = [];
  const tone = [];
  const size = [];
  const phase = [];
  const palette = [
    [0.62, 0.74, 1.0],
    [0.85, 0.9, 1.0],
    [1.0, 0.98, 0.95],
    [1.0, 0.86, 0.62],
    [1.0, 0.68, 0.46],
  ];
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(180);
    position.push(v.x, v.y, v.z);
    const magnitude = Math.pow(rand(), 9);
    const color = palette[Math.floor(rand() * palette.length)];
    tone.push(...color.map((c) => c * (0.35 + magnitude * 2.6)));
    size.push(1.3 + magnitude * 4.5);
    phase.push(rand() * 20);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  geometry.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 1));
  return new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uRatio: { value: ratio } },
      vertexShader: shaders.starPointsVertex,
      fragmentShader: shaders.starPointsFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
}

// Polvo cercano: segmentos que se estiran según la velocidad del viaje
function warpField(count) {
  const position = [];
  const end = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 3 + Math.pow(rand(), 0.7) * 42;
    const p = [Math.cos(angle) * radius, Math.sin(angle) * radius, rand() * DEPTH];
    position.push(...p, ...p);
    end.push(0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uCamera: { value: 0 }, uDrift: { value: 0 }, uStretch: { value: 0.1 }, uGlow: { value: 0.5 } },
    vertexShader: /* glsl */ `
      attribute float end;
      uniform float uCamera, uDrift, uStretch;
      varying float vAlpha;
      void main() {
        float depth = mod(uCamera - position.z - uDrift, ${DEPTH}.0);
        vec3 p = vec3(position.xy, uCamera - depth - end * uStretch);
        vAlpha = smoothstep(120.0, 60.0, depth) * smoothstep(0.0, 6.0, depth) * (1.0 - end * 0.85);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      varying float vAlpha;
      void main() { gl_FragColor = vec4(0.6, 0.74, 1.0, vAlpha * uGlow); }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  return lines;
}

export function createSpace(canvas, onReady) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  const ratio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const manager = new THREE.LoadingManager(onReady);
  const textures = loadTextures(manager);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 500);
  const time = { value: 0 };

  const skyUniforms = {
    uMap: { value: textures.milky },
    uProgress: { value: 0 },
    uTime: time,
    uAspect: { value: 1 },
    uLook: { value: new THREE.Vector2() },
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: shaders.screenVertex,
      fragmentShader: shaders.skyFragment,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -2;

  const farStars = skyStars(2600, ratio, time);
  farStars.renderOrder = -1;
  const stars = warpField(1100);
  const sunlight = new THREE.DirectionalLight(0xfff3e2, 3);
  scene.add(sky, farStars, stars, sunlight, new THREE.AmbientLight(0x33405f, 0.35));

  // Un cuerpo celeste por sección, en el mismo orden que sections.js
  const bodies = [galaxy(ratio), saturn(textures), constellation(textures), earth(textures), blackHole(textures)];
  bodies.forEach(({ group }, i) => {
    group.position.z = -i * GAP;
    scene.add(group);
  });

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(ratio);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.5, 0.9);
  const finish = new ShaderPass(shaders.finishShader);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(finish);

  let distance = DISTANCE;
  let scales = [];
  const pointer = new THREE.Vector2();
  const look = new THREE.Vector2();
  addEventListener('pointermove', (e) => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5));

  // Cada cuerpo ocupa el lado contrario al texto; en pantallas verticales queda arriba
  function layout(aspect) {
    const split = aspect > 1.05;
    const halfH = distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const halfW = halfH * aspect;
    const side = [1, 1, -1, 1, 0];
    const size = [4.6, 4.6, 5.7, 3.4];
    scales = bodies.map(({ group }, i) => {
      group.position.x = split ? side[i] * halfW * 0.46 : 0;
      group.position.y = split ? 0 : halfH * 0.46;
      // El agujero negro va centrado y arriba: las tarjetas ocupan la parte baja
      if (i === 4) {
        group.position.y = halfH * (split ? 0.3 : 0.42);
        return Math.min(1, halfW / 6.4) * (split ? 0.95 : 1);
      }
      return Math.min(1.1, (split ? halfW * 0.52 : halfW * 0.95) / size[i]);
    });
  }

  return {
    resize(width, height) {
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      skyUniforms.uAspect.value = camera.aspect;
      distance = DISTANCE * Math.min(Math.max(1, 1.25 / camera.aspect), 1.9);
      layout(camera.aspect);
    },

    render(progress, seconds, speed, intro) {
      time.value = seconds;
      look.lerp(pointer, 0.045);
      skyUniforms.uProgress.value = progress;
      skyUniforms.uLook.value.copy(look);

      const warp = Math.min(speed * 0.7, 1);
      const drift = Math.sin(seconds * 0.21) * 0.12;
      camera.position.set(
        look.x * 1.1 + drift,
        -look.y * 0.8 + Math.cos(seconds * 0.17) * 0.09,
        distance - progress * GAP + intro * 16,
      );
      camera.lookAt(look.x * 0.2, -look.y * 0.15, camera.position.z - distance);
      camera.fov = FOV + warp * 8 + intro * 10;
      camera.updateProjectionMatrix();

      farStars.position.copy(camera.position);
      farStars.rotation.z = seconds * 0.002;
      const { uniforms } = stars.material;
      uniforms.uCamera.value = camera.position.z;
      uniforms.uDrift.value = seconds * 0.6;
      uniforms.uStretch.value = 0.06 + Math.min(speed * 2.2, 3) + intro * 4;
      uniforms.uGlow.value = 0.28 + warp * 0.3;
      finish.uniforms.uTime.value = seconds;
      finish.uniforms.uWarp.value = warp;

      bodies.forEach((body, i) => {
        const d = progress - i;
        const visible = d > -0.8 && d < 0.7;
        body.group.visible = visible;
        if (!visible) return;
        body.group.scale.setScalar(scales[i] * Math.max(0.001, THREE.MathUtils.smoothstep(d, -0.8, -0.3)));
        body.update(seconds, camera);
      });

      // La luz de las lunas y el satélite coincide con la del planeta visible
      if (progress > 2) sunlight.position.set(-0.92, 0.25, 0.04);
      else sunlight.position.set(-0.55, 0.42, 0.72);

      composer.render();
    },
  };
}
