export const noise = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.3; a *= 0.5; }
    return v;
  }
`;

export const uvVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const skyFragment = /* glsl */ `
  uniform float uProgress, uTime, uAspect;
  varying vec2 vUv;
  ${noise}
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    vec3 color = vec3(0.008, 0.012, 0.028);

    // Nebulosa violeta del inicio: se abre al avanzar
    float a = 1.0 - smoothstep(0.45, 0.95, uProgress);
    if (a > 0.0) {
      vec2 q = p / (1.0 + uProgress * 2.2);
      vec2 warp = vec2(fbm(q * 3.0 + uTime * 0.015), fbm(q * 3.0 + 5.2));
      float cloud = fbm(q * 4.0 + warp * 2.6);
      float r = length(q * vec2(0.8, 1.0)) + (warp.x - 0.5) * 0.35;
      float shell = exp(-pow((r - 0.3) * 3.4, 2.0));
      float hole = smoothstep(0.02, 0.26, r);
      vec3 tint = mix(vec3(0.10, 0.36, 0.68), vec3(0.66, 0.28, 0.88), smoothstep(0.35, 0.65, warp.y));
      vec3 neb = tint * pow(cloud, 2.0) * (shell * 4.2 + 0.7) * hole;
      neb += vec3(0.7, 0.75, 1.0) * pow(cloud, 4.0) * shell * 4.0;
      color += neb * 0.62 * a * smoothstep(1.15, 0.22, r);
    }

    // Resplandor azul de las habilidades
    float b = max(0.0, 1.0 - abs(uProgress - 2.0));
    color += vec3(0.03, 0.13, 0.32) * b * exp(-dot(p, p) * 3.0);
    color += vec3(0.12, 0.35, 0.8) * b * exp(-abs(p.y) * 38.0) * exp(-abs(p.x) * 2.2);

    // Nebulosa ocre del contacto
    float c = smoothstep(3.45, 3.9, uProgress);
    if (c > 0.0) {
      vec2 warp = vec2(fbm(p * 2.2 + 9.0), fbm(p * 2.2 + uTime * 0.01));
      float cloud = fbm(p * 3.0 + warp * 2.0);
      vec3 dust = vec3(0.60, 0.32, 0.13) * pow(cloud, 2.4) * (0.3 + 2.4 * smoothstep(0.15, 0.85, length(p)));
      dust += vec3(0.12, 0.14, 0.30) * exp(-dot(p, p) * 7.0) * fbm(p * 7.0);
      color += dust * c;
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const diskFragment = /* glsl */ `
  uniform float uTime, uInner, uOuter;
  varying vec3 vPos;
  ${noise}
  void main() {
    float r = length(vPos.xy);
    float k = (r - uInner) / (uOuter - uInner);
    float a = atan(vPos.y, vPos.x) + uTime * 0.35 - r * 0.9;
    // Ruido sobre el círculo (cos, sin) para evitar la costura en ±PI
    float streaks = noise(vec2(r * 7.0, cos(a) * 3.0)) * 0.5 + noise(vec2(r * 17.0, sin(a) * 4.0)) * 0.5;
    vec3 color = mix(vec3(1.0, 0.92, 0.75), vec3(1.0, 0.45, 0.12), smoothstep(0.0, 0.35, k));
    color = mix(color, vec3(0.25, 0.18, 0.38), smoothstep(0.4, 1.0, k));
    float alpha = smoothstep(0.0, 0.05, k) * pow(1.0 - k, 1.6) * (0.25 + 1.7 * streaks * streaks);
    gl_FragColor = vec4(color * 1.6, alpha);
  }
`;

// Anillo frontal que imita la lente gravitacional
export const haloFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  ${noise}
  void main() {
    vec2 p = (vUv - 0.5) * 9.0;
    float r = length(p);
    float a = atan(p.y, p.x) + uTime * 0.15;
    float bands = 0.55 + 0.9 * noise(vec2(r * 9.0, cos(a) * 2.0 + sin(a)));
    float top = 0.45 + 0.55 * smoothstep(-0.4, 0.9, p.y / max(r, 0.001));
    float glow = exp(-pow((r - 2.3) * 2.3, 2.0)) * bands * top;
    float photon = exp(-pow((r - 1.66) * 22.0, 2.0));
    vec3 color = vec3(1.0, 0.58, 0.24) * glow * 1.5 + vec3(1.0, 0.86, 0.6) * photon;
    gl_FragColor = vec4(color * step(1.57, r), 1.0);
  }
`;

export const starFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  ${noise}
  void main() {
    float n = fbm(vUv * vec2(26.0, 14.0) + uTime * 0.25);
    gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.4, 0.75, n)), 1.0);
  }
`;
