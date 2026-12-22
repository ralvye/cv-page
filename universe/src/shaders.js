// Todos los shaders trabajan en color lineal: el tone mapping se aplica al final (OutputPass).
const noise = /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return v;
  }
`;

export const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const surfaceVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Vía Láctea real + nebulosas tenues cuyo color cambia según la sección
export const skyFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uProgress, uTime, uAspect;
  uniform vec2 uLook;
  varying vec2 vUv;
  ${noise}

  vec3 tint(float i) {
    if (i < 0.5) return vec3(0.16, 0.10, 0.42);
    if (i < 1.5) return vec3(0.30, 0.14, 0.05);
    if (i < 2.5) return vec3(0.03, 0.20, 0.30);
    if (i < 3.5) return vec3(0.02, 0.07, 0.24);
    return vec3(0.26, 0.08, 0.02);
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    vec3 d = normalize(vec3(p, -1.1));
    float yaw = uProgress * 0.42 - 0.6 + uLook.x * 0.08 + uTime * 0.002;
    float pitch = 0.28 - uLook.y * 0.06;
    d.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * d.yz;
    d.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * d.xz;
    // La banda galáctica cruza en diagonal
    d.xy = mat2(0.92, 0.39, -0.39, 0.92) * d.xy;
    vec2 uv = vec2(atan(d.z, d.x) / 6.28318 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159 + 0.5);
    vec3 milky = texture2D(uMap, uv).rgb;
    vec3 color = pow(milky, vec3(1.25)) * 0.62;

    float low = floor(uProgress);
    vec3 hue = mix(tint(low), tint(low + 1.0), smoothstep(0.0, 1.0, fract(uProgress)));
    vec2 q = p * 1.4 + vec2(uProgress * 0.55, uProgress * 0.2);
    vec2 warp = vec2(fbm(q * 1.6 + uTime * 0.008), fbm(q * 1.6 + 5.2));
    float cloud = fbm(q * 2.0 + warp * 2.4);
    float lanes = fbm(q * 4.5 - warp);
    color += hue * pow(cloud, 3.6) * 1.25 * smoothstep(0.75, 0.3, lanes * 0.9);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const planetFragment = /* glsl */ `
  uniform sampler2D uMap, uRing;
  uniform vec3 uSun, uCenter, uAxis;
  uniform float uInner, uOuter;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 view = normalize(cameraPosition - vWorld);
    float light = smoothstep(-0.12, 0.6, dot(n, uSun));
    // Sombra que proyectan los anillos sobre el planeta
    float t = dot(uCenter - vWorld, uAxis) / dot(uSun, uAxis);
    if (t > 0.0) {
      float r = length(vWorld + uSun * t - uCenter);
      float k = (r - uInner) / (uOuter - uInner);
      if (k > 0.0 && k < 1.0) light *= 1.0 - texture2D(uRing, vec2(k, 0.5)).a * 0.75;
    }
    float limb = pow(max(dot(n, view), 0.0), 0.35);
    vec3 color = texture2D(uMap, vUv).rgb * (light * 0.92 + 0.012) * limb;
    color += vec3(0.55, 0.45, 0.30) * pow(1.0 - max(dot(n, view), 0.0), 3.0) * light * 0.18;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const ringFragment = /* glsl */ `
  uniform sampler2D uRing;
  uniform vec3 uSun, uCenter;
  uniform float uRadius;
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vec4 ring = texture2D(uRing, vUv);
    // Sombra del planeta sobre los anillos
    vec3 oc = vWorld - uCenter;
    float b = dot(oc, uSun);
    float miss = length(oc - uSun * b);
    float shadow = b < 0.0 ? smoothstep(uRadius * 0.94, uRadius * 1.06, miss) : 1.0;
    gl_FragColor = vec4(ring.rgb * (0.04 + 0.95 * shadow), ring.a * 0.94);
  }
`;

export const earthFragment = /* glsl */ `
  uniform sampler2D uDay, uNight, uClouds;
  uniform vec3 uSun;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 view = normalize(cameraPosition - vWorld);
    float nl = dot(n, uSun);
    float day = smoothstep(-0.18, 0.28, nl);
    vec3 ground = texture2D(uDay, vUv).rgb;
    vec2 cloudUv = vUv + vec2(uTime * 0.0012, 0.0);
    float cloud = texture2D(uClouds, cloudUv).r;
    float shade = texture2D(uClouds, cloudUv + vec2(0.0025, -0.0015)).r;

    float ocean = smoothstep(0.0, 0.05, ground.b - ground.r);
    float glint = pow(max(dot(reflect(-uSun, n), view), 0.0), 38.0) * ocean * (1.0 - cloud);

    vec3 lit = ground * (1.0 - shade * 0.35) * max(nl, 0.0) * 2.0;
    lit += vec3(1.0, 0.86, 0.66) * glint * 0.9;
    lit = mix(lit, vec3(max(nl, 0.0) * 1.7 + 0.01), cloud * 0.92);

    vec3 lights = texture2D(uNight, vUv).rgb;
    vec3 night = ground * 0.012 + pow(lights, vec3(1.6)) * vec3(3.4, 2.5, 1.5) * (1.0 - cloud * 0.8);
    vec3 color = mix(night, lit, day);

    float rim = pow(1.0 - max(dot(n, view), 0.0), 2.6);
    color = mix(color, vec3(0.16, 0.45, 1.0) * 1.4, rim * smoothstep(-0.25, 0.5, nl));
    color += vec3(1.0, 0.36, 0.12) * exp(-pow(nl * 7.0, 2.0)) * rim * 0.8;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const atmosphereFragment = /* glsl */ `
  uniform vec3 uSun, uColor;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 view = normalize(cameraPosition - vWorld);
    float facing = max(dot(-n, view), 0.0);
    float glow = pow(smoothstep(0.0, 0.42, facing), 2.2);
    float lit = smoothstep(-0.35, 0.6, dot(n, uSun));
    gl_FragColor = vec4(uColor * glow * lit * 1.5, 1.0);
  }
`;

export const sunFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  ${noise}
  void main() {
    vec2 flow = vec2(fbm(vUv * 9.0 + uTime * 0.05), fbm(vUv * 9.0 - uTime * 0.04)) - 0.5;
    vec3 plasma = texture2D(uMap, vUv + flow * 0.035).rgb;
    float cells = fbm(vUv * vec2(60.0, 30.0) + flow * 4.0 + uTime * 0.15);
    float limb = max(dot(normalize(vNormalW), normalize(cameraPosition - vWorld)), 0.0);
    vec3 color = plasma * (0.35 + cells * 1.5) * (0.25 + 0.85 * pow(limb, 0.6)) * 1.5;
    color += vec3(1.0, 0.28, 0.02) * pow(1.0 - limb, 2.0) * 1.1;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const coronaFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  ${noise}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    vec2 dir = p / max(r, 0.001);
    float rays = fbm(dir * 3.5 + vec2(r * 2.0 - uTime * 0.12, uTime * 0.03));
    float start = 0.30;
    float glow = exp(-(r - start) * 7.5) * (0.35 + 1.5 * rays * rays);
    glow *= smoothstep(start - 0.03, start, r) * smoothstep(1.0, 0.6, r);
    gl_FragColor = vec4(vec3(1.0, 0.48, 0.13) * glow * 0.75, 1.0);
  }
`;

export const billboardVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Agujero negro de Schwarzschild: cada píxel integra la trayectoria curvada de un rayo de luz.
// Unidad = radio de Schwarzschild. Salida en alfa premultiplicado.
export const blackHoleFragment = /* glsl */ `
  uniform float uTime, uUnit;
  uniform vec3 uCenter;
  uniform mat3 uTilt;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${noise}

  const float IN = 2.7;
  const float OUT = 10.5;
  const float BOUND = 16.0;

  vec4 disk(vec3 hit, vec3 ray) {
    float r = length(hit.xz);
    float k = (r - IN) / (OUT - IN);
    if (k <= 0.0 || k >= 1.0) return vec4(0.0);
    float a = atan(hit.z, hit.x) + uTime * 0.22 - r * 0.55;
    vec2 ring = vec2(cos(a), sin(a));
    float turbulence = fbm(ring * 2.6 + vec2(r * 1.7, r * 0.9));
    float fine = noise(vec2(r * 11.0, 0.0) + ring * 1.5);
    float density = pow(turbulence, 1.6) * (0.45 + 1.1 * fine);

    vec3 color = mix(vec3(1.0, 0.82, 0.58), vec3(1.0, 0.42, 0.08), smoothstep(0.0, 0.28, k));
    color = mix(color, vec3(0.55, 0.12, 0.03), smoothstep(0.35, 0.95, k));

    // Efecto Doppler: el lado que se acerca se ve más brillante
    vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));
    float beta = sqrt(0.5 / (r - 1.0));
    float doppler = sqrt(1.0 - beta * beta) / (1.0 - beta * dot(tangent, -normalize(ray)));

    float alpha = smoothstep(0.0, 0.06, k) * pow(1.0 - k, 0.9) * clamp(density * 3.0, 0.0, 1.0);
    return vec4(color * pow(doppler, 1.9) * (1.15 - k * 0.4), alpha);
  }

  void main() {
    vec3 origin = uTilt * ((cameraPosition - uCenter) / uUnit);
    vec3 v = normalize(uTilt * (vWorld - cameraPosition));

    float b = dot(origin, v);
    float disc = b * b - dot(origin, origin) + BOUND * BOUND;
    if (disc < 0.0) discard;
    vec3 p = origin + v * max(-b - sqrt(disc), 0.0);
    vec3 h = cross(p, v);
    float h2 = dot(h, h);

    vec3 color = vec3(0.0);
    float alpha = 0.0;
    bool captured = false;
    for (int i = 0; i < 180; i++) {
      float r = length(p);
      if (r < 1.02) { captured = true; break; }
      if (r > BOUND && dot(p, v) > 0.0) break;
      float dt = clamp(r * 0.075, 0.04, 0.9);
      v += -1.5 * h2 * p / pow(r, 5.0) * dt;
      vec3 next = p + v * dt;
      if (p.y * next.y < 0.0) {
        vec4 s = disk(mix(p, next, p.y / (p.y - next.y)), v);
        color += (1.0 - alpha) * s.rgb * s.a;
        alpha += (1.0 - alpha) * s.a;
        if (alpha > 0.98) break;
      }
      p = next;
    }

    float edge = smoothstep(0.5, 0.34, length(vUv - 0.5));
    if (captured) {
      gl_FragColor = vec4(color * edge, 1.0);
      return;
    }
    // Estrellas de fondo deformadas por la gravedad
    vec3 d = normalize(v);
    vec2 sky = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * 38.0;
    float star = step(0.965, hash(floor(sky))) * smoothstep(0.13, 0.0, length(fract(sky) - 0.5));
    color += (1.0 - alpha) * vec3(0.8, 0.86, 1.0) * star * 0.55;
    // Anillo de fotones
    color += (1.0 - alpha) * vec3(1.0, 0.72, 0.42) * exp(-pow((sqrt(h2) - 2.65) * 7.0, 2.0)) * 0.8;
    gl_FragColor = vec4(color * edge, alpha * edge);
  }
`;

export const starPointsVertex = /* glsl */ `
  attribute float size, phase;
  attribute vec3 tone;
  uniform float uTime, uRatio;
  varying vec3 vTone;
  void main() {
    vTone = tone * (0.8 + 0.2 * sin(uTime * (0.6 + fract(phase) * 1.8) + phase * 6.283));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uRatio;
  }
`;

export const starPointsFragment = /* glsl */ `
  varying vec3 vTone;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d);
    gl_FragColor = vec4(vTone, a * a);
  }
`;

export const galaxyVertex = /* glsl */ `
  attribute float size;
  attribute vec3 tone;
  uniform float uTime, uRatio;
  varying vec3 vTone;
  void main() {
    float r = length(position.xz);
    float a = uTime * 0.11 / (0.7 + r * 0.35);
    vec3 p = position;
    p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
    vTone = tone;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * uRatio * (14.0 / -mv.z);
  }
`;

export const finishShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uWarp: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uWarp;
    varying vec2 vUv;
    ${noise}
    void main() {
      vec2 d = vUv - 0.5;
      vec2 shift = d * dot(d, d) * (0.006 + uWarp * 0.025);
      vec3 color = vec3(
        texture2D(tDiffuse, vUv - shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv + shift).b
      );
      color *= 1.0 - smoothstep(0.25, 0.9, length(d)) * 0.55;
      color += (hash(vUv * 913.0 + fract(uTime) * 71.0) - 0.5) * 0.028;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
