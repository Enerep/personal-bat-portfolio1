// BatBranch world: a hand-written WebGL 2 renderer for the glass branch behind the page.
// Scroll moves a camera from the "b." seed down the trunk, one chapter per branch tip.
import {m4, v3, clamp, smoothstep, damp, mix, mulberry32} from './math.js';
import {buildTree, MeshBuilder, STRIDE, bezier} from './tree.js';

const COMMON = `#version 300 es
precision highp float;
`;

const GLASS_VS = COMMON + `
layout(location=0) in vec3 a_center;
layout(location=1) in vec3 a_normal;
layout(location=2) in float a_radius;
layout(location=3) in float a_s;
layout(location=4) in vec3 a_color;
layout(location=5) in float a_t;
uniform mat4 u_viewProj;
uniform mat4 u_model;
uniform float u_grow;
out vec3 v_world;
out vec3 v_normal;
out vec3 v_color;
out float v_s;
out float v_tip;
void main() {
  float grown = a_s < 0.0 ? 1.0 : smoothstep(0.0, 1.0, clamp((u_grow - a_s) / 0.85, 0.0, 1.0));
  vec4 world = u_model * vec4(a_center + a_normal * a_radius * grown, 1.0);
  v_world = world.xyz;
  v_normal = normalize(mat3(u_model) * a_normal);
  v_color = a_color;
  v_s = a_s;
  float behind = u_grow - a_s;
  v_tip = a_s < 0.0 ? 0.0 : exp(-behind * behind * 5.0) * step(0.0, behind + 0.02);
  gl_Position = u_viewProj * world;
}`;

const GLASS_FS = COMMON + `
in vec3 v_world;
in vec3 v_normal;
in vec3 v_color;
in float v_s;
in float v_tip;
uniform vec3 u_camera;
uniform float u_time;
uniform vec4 u_tint;
uniform float u_glow;
uniform float u_pulse;
uniform vec3 u_fog;
uniform vec2 u_fogRange;
out vec4 outColor;

float softbox(vec3 ray, vec3 facing, vec2 size) {
  vec3 h = normalize(cross(facing, vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(h, facing);
  vec2 e = abs(vec2(dot(ray, h), dot(ray, v)));
  vec2 p = 1.0 - smoothstep(size * 0.55, size, e);
  return p.x * p.y * smoothstep(0.1, 0.5, dot(ray, facing));
}
vec3 studio(vec3 r, vec3 tint) {
  vec3 c = vec3(0.02, 0.016, 0.04) + vec3(0.09, 0.07, 0.16) * smoothstep(-0.4, 0.9, r.y);
  c += vec3(0.85, 0.8, 1.0) * 2.6 * softbox(r, normalize(vec3(-0.6, 0.55, 0.5)), vec2(0.2, 0.6));
  c += mix(tint, vec3(1.0), 0.5) * 2.0 * softbox(r, normalize(vec3(0.7, 0.25, 0.65)), vec2(0.14, 0.42));
  c += vec3(0.75, 0.68, 1.0) * 1.6 * softbox(r, normalize(vec3(-0.25, 0.7, -0.7)), vec2(0.35, 0.22));
  c += tint * 0.35 * exp(-abs(r.y + 0.1) * 8.0);
  return c;
}
void main() {
  vec3 n = normalize(v_normal);
  vec3 view = normalize(u_camera - v_world);
  if (dot(n, view) < 0.0) n = -n;
  float ndv = clamp(dot(n, view), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.0);
  vec3 base = mix(v_color, u_tint.rgb, u_tint.a);
  vec3 refl = studio(reflect(-view, n), base);
  float film = fres * 2.4 + v_s * 0.03 + u_time * 0.015;
  vec3 irid = 0.55 + 0.45 * cos(6.28318 * (film + vec3(0.0, 0.33, 0.67)));
  float core = pow(ndv, 3.0);
  float phase = fract(v_s * 0.075 - u_time * 0.09);
  float pulse = exp(-pow((phase - 0.5) * 22.0, 2.0)) * u_pulse;
  vec3 color = base * (0.05 + 0.42 * core);
  color += refl * (0.06 + 0.85 * fres);
  color += irid * mix(base, vec3(1.0), 0.3) * fres * 0.75;
  color += base * pulse * (1.4 + 2.6 * core);
  color += mix(base, vec3(1.0), 0.4) * v_tip * 1.7;
  color += base * u_glow * (0.5 + 1.6 * core);
  float d = length(u_camera - v_world);
  color = mix(color, u_fog, smoothstep(u_fogRange.x, u_fogRange.y, d));
  outColor = vec4(color, 1.0);
}`;

const POINTS_VS = COMMON + `
layout(location=0) in vec3 a_position;
layout(location=1) in vec3 a_color;
layout(location=2) in float a_size;
layout(location=3) in float a_s;
layout(location=4) in float a_seed;
uniform mat4 u_viewProj;
uniform float u_time;
uniform float u_grow;
uniform float u_scale;
uniform float u_drift;
out vec3 v_color;
out float v_alpha;
void main() {
  vec3 p = a_position;
  float t = u_time * u_drift;
  p += vec3(sin(t * 0.21 + a_seed * 40.0), sin(t * 0.17 + a_seed * 23.0) * 0.6, cos(t * 0.19 + a_seed * 31.0)) * (a_s < 0.0 ? 0.35 : 0.0);
  vec4 clip = u_viewProj * vec4(p, 1.0);
  gl_Position = clip;
  float grown = a_s < 0.0 ? 1.0 : smoothstep(a_s - 0.2, a_s + 0.6, u_grow);
  float twinkle = a_s < 0.0 ? 0.55 + 0.45 * sin(u_time * (0.8 + a_seed * 2.0) + a_seed * 80.0) : 1.0;
  gl_PointSize = clamp(a_size * u_scale / max(clip.w, 0.1) * grown, 1.5, 90.0) * step(0.001, grown);
  v_color = a_color;
  v_alpha = twinkle * grown;
}`;

const POINTS_FS = COMMON + `
in vec3 v_color;
in float v_alpha;
out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  float glow = exp(-r * 3.0) * 0.55 + 0.6 * exp(-r * 14.0);
  outColor = vec4(v_color * glow * v_alpha, 1.0);
}`;

const QUAD_VS = COMMON + `
out vec2 v_uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const SKY_FS = COMMON + `
in vec2 v_uv;
uniform mat4 u_invViewProj;
uniform float u_time;
uniform float u_depth;
out vec4 outColor;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec4 a = u_invViewProj * vec4(v_uv * 2.0 - 1.0, -1.0, 1.0);
  vec4 b = u_invViewProj * vec4(v_uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(b.xyz / b.w - a.xyz / a.w);
  float up = dir.y * 0.5 + 0.5;
  vec3 deep = mix(vec3(0.018, 0.014, 0.032), vec3(0.008, 0.007, 0.014), u_depth);
  vec3 color = mix(deep, vec3(0.07, 0.05, 0.13) * (1.0 - u_depth * 0.55), smoothstep(0.25, 1.0, up));
  float n = noise(dir * 2.4 + vec3(0.0, u_time * 0.01, 0.0)) * 0.6 + noise(dir * 5.3) * 0.4;
  color += vec3(0.12, 0.07, 0.22) * pow(n, 3.0) * 0.55;
  color += vec3(0.24, 0.1, 0.06) * pow(noise(dir * 1.7 + 9.0), 4.0) * 0.35 * (1.0 - up);
  vec3 cell = floor(dir * 180.0);
  float star = step(0.9975, hash(cell)) * smoothstep(0.0, 0.25, length(fract(dir * 180.0) - 0.5) * -1.0 + 0.5);
  color += vec3(0.8, 0.78, 1.0) * star * 0.5;
  outColor = vec4(color, 1.0);
}`;

const DOWN_FS = COMMON + `
in vec2 v_uv;
uniform sampler2D u_source;
uniform vec2 u_texel;
uniform float u_threshold;
out vec4 outColor;
void main() {
  vec3 c = texture(u_source, v_uv).rgb * 4.0;
  c += texture(u_source, v_uv + u_texel * vec2(-1.0, -1.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(1.0, -1.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(-1.0, 1.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(1.0, 1.0)).rgb;
  c /= 8.0;
  if (u_threshold > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    float soft = clamp(l - u_threshold + 0.35, 0.0, 0.7);
    soft = soft * soft / 2.8;
    c *= max(soft, l - u_threshold) / max(l, 1e-4);
  }
  outColor = vec4(c, 1.0);
}`;

const UP_FS = COMMON + `
in vec2 v_uv;
uniform sampler2D u_source;
uniform sampler2D u_add;
uniform vec2 u_texel;
out vec4 outColor;
void main() {
  vec3 c = vec3(0.0);
  c += texture(u_source, v_uv + u_texel * vec2(-2.0, 0.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(2.0, 0.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(0.0, -2.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(0.0, 2.0)).rgb;
  c += texture(u_source, v_uv + u_texel * vec2(-1.0, -1.0)).rgb * 2.0;
  c += texture(u_source, v_uv + u_texel * vec2(1.0, -1.0)).rgb * 2.0;
  c += texture(u_source, v_uv + u_texel * vec2(-1.0, 1.0)).rgb * 2.0;
  c += texture(u_source, v_uv + u_texel * vec2(1.0, 1.0)).rgb * 2.0;
  outColor = vec4(c / 12.0 + texture(u_add, v_uv).rgb, 1.0);
}`;

const COMPOSITE_FS = COMMON + `
in vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_bloom;
uniform float u_bloomStrength;
uniform float u_exposure;
uniform float u_time;
uniform vec2 u_resolution;
out vec4 outColor;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec2 uv = v_uv;
  vec2 centered = uv - 0.5;
  float edge = dot(centered, centered);
  vec3 scene = vec3(
    texture(u_scene, uv - centered * edge * 0.012).r,
    texture(u_scene, uv).g,
    texture(u_scene, uv + centered * edge * 0.012).b);
  vec3 bloom = texture(u_bloom, uv).rgb;
  vec3 color = (scene + bloom * u_bloomStrength) * u_exposure;
  color = aces(color);
  color *= 1.0 - smoothstep(0.18, 0.85, edge * 1.6) * 0.55;
  color = pow(color, vec3(0.94));
  float grain = fract(sin(dot(gl_FragCoord.xy + fract(u_time) * 91.0, vec2(12.9898, 78.233))) * 43758.5453);
  color += (grain - 0.5) * 0.022;
  outColor = vec4(color, 1.0);
}`;

function compile(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return {program, u: uniforms};
}

function meshVAO(gl, {vertices, indices}) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const bytes = STRIDE * 4;
  const layout = [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 1, 7], [4, 3, 8], [5, 1, 11]];
  for (const [loc, size, offset] of layout) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, bytes, offset * 4);
  }
  const ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao, count: indices.length};
}

const catmullRom = (p0, p1, p2, p3, t) => {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1, 2].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
};
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);

export function createWorld(canvas, {chapters, mobile = false, reducedMotion = false} = {}) {
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false});
  if (!gl) return null;

  const floatTargets = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const detail = mobile ? .62 : 1;
  const tree = buildTree(chapters, {detail});

  let programs;
  try {
    programs = {
      glass: compile(gl, GLASS_VS, GLASS_FS),
      points: compile(gl, POINTS_VS, POINTS_FS),
      sky: compile(gl, QUAD_VS, SKY_FS),
      down: compile(gl, QUAD_VS, DOWN_FS),
      up: compile(gl, QUAD_VS, UP_FS),
      composite: compile(gl, QUAD_VS, COMPOSITE_FS)
    };
  } catch (error) {
    console.warn('BatBranch world could not start:', error);
    return null;
  }

  // ---- Geometry ----
  const treeMesh = meshVAO(gl, tree.mesh);
  const seedMeshes = Object.fromEntries(Object.entries(tree.seed).map(([key, piece]) => [key, {...piece, gpu: meshVAO(gl, piece.mesh)}]));
  const sphereBuilder = new MeshBuilder();
  sphereBuilder.sphere([0, 0, 0], 1, {color: [1, 1, 1], s: -1, rings: 22, segments: 30});
  const sphere = meshVAO(gl, sphereBuilder.build());
  // A bloom filament: a glass fibre that curls outward with a bead at the tip.
  const filament = new MeshBuilder();
  const fp = Array.from({length: 17}, (_, i) => bezier([0, 0, 0], [0, .38, .04], [0, .72, .26], [0, .96, .52], i / 16));
  filament.tube(fp, {radius: t => .055 * (1 - t * .55), color: () => [1, 1, 1], s0: -100, sides: 8});
  filament.sphere(fp[16], .075, {color: [1, 1, 1], s: -1, rings: 8, segments: 10});
  const filamentMesh = meshVAO(gl, filament.build());

  // Points: drifting spores around the trunk plus glowing seeds at twig tips.
  const rand = mulberry32(77);
  const sporeCount = mobile ? 520 : 1400;
  const pointData = [];
  const palette = [[.72, .62, 1], [.82, .95, .5], [1, .6, .38], [.6, .82, 1], [1, 1, 1]];
  for (let i = 0; i < sporeCount; i++) {
    const a = rand() * Math.PI * 2, r = 2 + Math.pow(rand(), .6) * 16;
    const y = 6 - rand() * (Math.abs(tree.bottom) + 4);
    const c = palette[Math.floor(rand() * palette.length)];
    const big = rand() < .06;
    const k = big ? .35 : .55 + rand() * .45;
    pointData.push(Math.cos(a) * r, y, Math.sin(a) * r - 3, c[0] * k, c[1] * k, c[2] * k, big ? .28 + rand() * .3 : .035 + rand() * .05, -1, rand());
  }
  for (const twig of tree.twigs) {
    pointData.push(...twig.position, ...twig.color, twig.size * 2.6, twig.s, rand());
  }
  const pointsVAO = gl.createVertexArray();
  gl.bindVertexArray(pointsVAO);
  const pointBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pointData), gl.STATIC_DRAW);
  for (const [loc, size, offset] of [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 1, 7], [4, 1, 8]]) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 36, offset * 4);
  }
  gl.bindVertexArray(null);
  const pointCount = pointData.length / 9;
  const emptyVAO = gl.createVertexArray();

  // ---- Render targets ----
  let width = 0, height = 0, pixelRatio = 1, quality = 1;
  // CSS size of the canvas, kept by a ResizeObserver so the frame loop never reads layout.
  let cssW = canvas.clientWidth || innerWidth, cssH = canvas.clientHeight || innerHeight;
  const sizer = typeof ResizeObserver === 'function' ? new ResizeObserver(([entry]) => {
    cssW = entry.contentRect.width || innerWidth; cssH = entry.contentRect.height || innerHeight;
    invalidate();
  }) : null;
  sizer?.observe(canvas);
  let msaaFB, msaaColor, msaaDepth, sceneFB, sceneTex;
  const mips = [];
  const samples = Math.min(mobile ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
  const internal = floatTargets ? gl.RGBA16F : gl.RGBA8;
  const texType = floatTargets ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

  function texture(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, texType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return {tex, fb, w, h};
  }
  function releaseTargets() {
    for (const m of mips) { gl.deleteTexture(m.down.tex); gl.deleteFramebuffer(m.down.fb); gl.deleteTexture(m.up.tex); gl.deleteFramebuffer(m.up.fb); }
    mips.length = 0;
    if (msaaFB) { gl.deleteFramebuffer(msaaFB); gl.deleteRenderbuffer(msaaColor); gl.deleteRenderbuffer(msaaDepth); gl.deleteFramebuffer(sceneFB); gl.deleteTexture(sceneTex); }
  }
  function resize() {
    const maxRatio = mobile ? 1.35 : 1.6;
    pixelRatio = Math.min(devicePixelRatio || 1, maxRatio) * quality;
    const w = Math.max(2, Math.round(cssW * pixelRatio)), h = Math.max(2, Math.round(cssH * pixelRatio));
    if (w === width && h === height) return;
    width = w; height = h;
    canvas.width = w; canvas.height = h;
    releaseTargets();
    msaaFB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaaFB);
    msaaColor = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, msaaColor);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, internal, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msaaColor);
    msaaDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, msaaDepth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msaaDepth);
    const scene = texture(w, h);
    sceneFB = scene.fb; sceneTex = scene.tex;
    let mw = w, mh = h;
    for (let i = 0; i < (mobile ? 4 : 5); i++) {
      mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1);
      mips.push({down: texture(mw, mh), up: texture(mw, mh)});
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---- State ----
  const state = {
    station: 0, stationTarget: 0,
    grow: 0, growTarget: tree.stations[0].grow,
    pointer: [0, 0], pointerSmooth: [0, 0],
    seedYaw: -.18, seedPitch: .05, seedYawTarget: -.18, seedPitchTarget: .05,
    split: 0, splitTarget: 0,
    hovered: -1, dim: 0, dimTarget: 0,
    fade: 0, time: 0, paused: false, reduced: reducedMotion
  };
  const blooms = tree.buds.map(() => 0);
  const glows = tree.buds.map(() => 0);
  const budScreens = tree.buds.map(() => ({x: -1e4, y: -1e4, r: 0, visible: false}));
  let projScale = 1;
  let camera = {eye: [0, 0, 6], target: [0, 0, 0], viewProj: m4.identity(), invViewProj: m4.identity()};
  const listeners = {frame: []};

  function stationPose(f) {
    const list = tree.stations;
    const n = list.length;
    const i = clamp(Math.floor(f), 0, n - 1);
    const t = ease(clamp(f - i, 0, 1));
    const at = k => list[clamp(k, 0, n - 1)];
    const eye = catmullRom(at(i - 1).eye, at(i).eye, at(i + 1).eye, at(i + 2).eye, t);
    const target = catmullRom(at(i - 1).target, at(i).target, at(i + 1).target, at(i + 2).target, t);
    const grow = mix(at(i).grow, at(i + 1).grow, smoothstep(.15, .9, f - i));
    const up = v3.norm(v3.lerp(at(i).up || [0, 1, 0], at(i + 1).up || [0, 1, 0], t));
    return {eye, target, grow, up};
  }

  function framing(f) {
    const aspect = width / Math.max(1, height);
    const narrow = aspect < .95;
    const finaleWeight = smoothstep(tree.stations.length - 2, tree.stations.length - 1, f);
    if (narrow) return {shiftX: 0, shiftY: mix(.36, .1, finaleWeight), zoom: mix(1.35, 1, finaleWeight), fov: mix(52, 92, finaleWeight)};
    const heroWeight = 1 - smoothstep(0, 1, f);
    return {shiftX: mix(mix(.4, .44, heroWeight), .38, finaleWeight), shiftY: mix(.02, .03, heroWeight), zoom: 1, fov: mix(38, 70, finaleWeight)};
  }

  // ---- Frame ----
  let last = performance.now(), raf = 0, needsFrame = true, slowFrames = 0, frames = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const animate = !state.paused && !state.reduced;
    if (animate) state.time += dt;
    resize();

    // Ease toward targets.
    const k = state.reduced ? 1000 : 1;
    state.station = damp(state.station, state.stationTarget, 5.2 * k, dt);
    if (Math.abs(state.station - state.stationTarget) < 1e-4) state.station = state.stationTarget;
    state.pointerSmooth[0] = damp(state.pointerSmooth[0], state.pointer[0], 3 * k, dt);
    state.pointerSmooth[1] = damp(state.pointerSmooth[1], state.pointer[1], 3 * k, dt);
    const pose = stationPose(state.station);
    state.growTarget = Math.max(pose.grow, 1.2);
    state.grow = state.reduced ? state.growTarget : damp(state.grow, state.growTarget, state.grow < state.growTarget ? 1.6 : 3, dt);
    state.split = damp(state.split, state.splitTarget, 6 * k, dt);
    state.seedYaw = damp(state.seedYaw, state.seedYawTarget, 4 * k, dt);
    state.seedPitch = damp(state.seedPitch, state.seedPitchTarget, 4 * k, dt);
    state.dim = damp(state.dim, state.dimTarget, 4 * k, dt);
    state.fade = state.reduced ? 1 : Math.min(1, state.fade + dt * .7);

    // Camera.
    const frameSet = framing(state.station);
    const look = v3.sub(pose.target, pose.eye);
    let eye = v3.sub(pose.target, v3.scale(look, frameSet.zoom));
    const forward = v3.norm(look);
    const right = v3.norm(v3.cross(forward, pose.up));
    const upVec = v3.cross(right, forward);
    const sway = animate ? [Math.sin(state.time * .23) * .08, Math.sin(state.time * .31) * .05] : [0, 0];
    eye = v3.add(eye, v3.add(v3.scale(right, state.pointerSmooth[0] * .35 + sway[0]), v3.scale(upVec, -state.pointerSmooth[1] * .2 + sway[1])));
    const view = m4.lookAt(eye, pose.target, pose.up);
    const proj = m4.perspective(frameSet.fov * Math.PI / 180, width / height, .1, 220, frameSet.shiftX, frameSet.shiftY);
    projScale = height / (2 * Math.tan(frameSet.fov * Math.PI / 360));
    camera = {eye, target: pose.target, viewProj: m4.multiply(proj, view)};
    camera.invViewProj = m4.invert(camera.viewProj);

    // Buds: bloom at the current chapter, glow when hovered.
    const current = Math.round(state.station);
    tree.buds.forEach((bud, i) => {
      const grown = smoothstep(bud.s - .3, bud.s + .5, state.grow);
      const finaleNear = smoothstep(tree.stations.length - 1.6, tree.stations.length - 1, state.station);
      const near = Math.max(finaleNear, 1 - smoothstep(.35, .8, Math.abs(state.station - bud.index)));
      const target = grown * (bud.project ? mix(.18, 1, near) : mix(.12, .75, near));
      blooms[i] = damp(blooms[i], target, 3.2 * k, dt);
      glows[i] = damp(glows[i], state.hovered === i ? 1 : 0, 6 * k, dt);
      const p = m4.transformPoint(camera.viewProj, bud.position);
      const sx = (p[0] * .5 + .5) * cssW, sy = (1 - (p[1] * .5 + .5)) * cssH;
      const projected = bud.size * 2.4 * cssH / (p[3] * Math.tan(frameSet.fov * Math.PI / 360) * 2);
      Object.assign(budScreens[i], {x: sx, y: sy, r: Math.max(14, projected), visible: p[3] > 0 && grown > .6 && Math.abs(p[0]) < 1.1 && Math.abs(p[1]) < 1.1, depth: p[3], current: current === bud.index});
    });

    draw(eye);

    for (const fn of listeners.frame) fn(api);
    frames++;
    if (!mobile && frames > 90 && dt > .028) { if (++slowFrames > 45 && quality > .6) { quality -= .15; slowFrames = 0; } } else slowFrames = Math.max(0, slowFrames - 1);

    const settling = Math.abs(state.station - state.stationTarget) > 1e-3 || Math.abs(state.grow - state.growTarget) > 1e-3 || Math.abs(state.split - state.splitTarget) > 1e-3 || Math.abs(state.dim - state.dimTarget) > 1e-3 || state.fade < 1;
    if (animate || settling || needsFrame) { needsFrame = false; schedule(); }
  }

  function drawGlass(gpu, model, tint = [0, 0, 0, 0], glow = 0, pulse = 1) {
    const {u} = programs.glass;
    gl.uniformMatrix4fv(u.u_model, false, model);
    gl.uniform4fv(u.u_tint, tint);
    gl.uniform1f(u.u_glow, glow);
    gl.uniform1f(u.u_pulse, pulse);
    gl.bindVertexArray(gpu.vao);
    gl.drawElements(gl.TRIANGLES, gpu.count, gl.UNSIGNED_INT, 0);
  }

  const identity = m4.identity();
  const seedModels = {};
  const fogColor = [.02, .016, .035];
  function draw(eye) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaaFB);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);

    // Sky.
    gl.useProgram(programs.sky.program);
    gl.uniformMatrix4fv(programs.sky.u.u_invViewProj, false, camera.invViewProj);
    gl.uniform1f(programs.sky.u.u_time, state.time);
    gl.uniform1f(programs.sky.u.u_depth, clamp(-camera.eye[1] / Math.abs(tree.bottom)));
    gl.bindVertexArray(emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Glass.
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CW);
    const {program, u} = programs.glass;
    gl.useProgram(program);
    gl.uniformMatrix4fv(u.u_viewProj, false, camera.viewProj);
    gl.uniform3fv(u.u_camera, eye);
    gl.uniform1f(u.u_time, state.time);
    gl.uniform1f(u.u_grow, state.grow);
    gl.uniform3fv(u.u_fog, fogColor);
    const fw = smoothstep(tree.stations.length - 2, tree.stations.length - 1, state.station);
    gl.uniform2f(u.u_fogRange, mix(9, 40, fw), mix(70, 150, fw));
    gl.disable(gl.CULL_FACE);
    drawGlass(treeMesh, identity);

    // The "b." seed tilts toward the pointer and can split apart.
    const pivot = [-.62, -.86, 0];
    const group = m4.multiply(m4.compose(pivot, state.seedYaw, state.seedPitch, 0), m4.compose(v3.scale(pivot, -1)));
    const s = state.split;
    const bow = Math.sin(s * Math.PI);
    const pieces = {
      stem: m4.compose([-.42 * s, .08 * s + bow * .1, .12 * s], .25 * s, 0, .16 * s),
      bowl: m4.compose([.18 * s, .12 * s, -.18 * s], -.45 * s, .25 * s, 0),
      dot: m4.multiply(m4.compose(v3.add(seedMeshes.dot.pivot, [.55 * s, .55 * s + bow * .2, .2 * s]), .8 * s, .4 * s, 0, 1 + .35 * s), m4.identity())
    };
    for (const key of ['stem', 'bowl', 'dot']) {
      const local = key === 'dot' ? pieces.dot : m4.multiply(m4.compose(seedMeshes[key].pivot), m4.multiply(pieces[key], m4.compose(v3.scale(seedMeshes[key].pivot, -1))));
      const model = m4.multiply(group, local);
      seedModels[key] = model;
      drawGlass(seedMeshes[key].gpu, model, [0, 0, 0, 0], .32 + s * .5, 0);
    }

    // Buds and their filaments.
    tree.buds.forEach((bud, i) => {
      const grown = smoothstep(bud.s - .3, bud.s + .6, state.grow);
      if (grown < .01) return;
      const b = blooms[i], g = glows[i];
      const pulse = animate(state) ? 1 + Math.sin(state.time * 2.1 + i) * .04 : 1;
      const size = bud.size * grown * pulse * (1 + g * .12);
      drawGlass(sphere, m4.compose(bud.position, state.time * .2, 0, 0, size), [...bud.accent, .85], .26 + Math.sin(state.time * 1.7 + i * 1.3) * .08 + g * .7 + b * .14, 0);
      const count = bud.project ? 9 : 6;
      const open = mix(.12, 1.18, b);
      for (let f = 0; f < count; f++) {
        const spin = f / count * Math.PI * 2 + (animate(state) ? state.time * .12 : 0);
        const base = m4.alignY(bud.position, bud.dir, spin, 1);
        const local = m4.compose([0, size * .25, 0], 0, open + Math.sin(state.time * 1.3 + f) * .04 * b, 0, bud.size * grown * (1.25 + b * .6));
        drawGlass(filamentMesh, m4.multiply(base, local), [...bud.accent, .8], .1 + g * .5 + b * .16, 0);
      }
    });

    // Additive glow points.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    const pp = programs.points;
    gl.useProgram(pp.program);
    gl.uniformMatrix4fv(pp.u.u_viewProj, false, camera.viewProj);
    gl.uniform1f(pp.u.u_time, state.time);
    gl.uniform1f(pp.u.u_grow, state.grow);
    gl.uniform1f(pp.u.u_scale, projScale);
    gl.uniform1f(pp.u.u_drift, 1);
    gl.bindVertexArray(pointsVAO);
    gl.drawArrays(gl.POINTS, 0, pointCount);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    // Resolve MSAA.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaaFB);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneFB);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    // Bloom: dual-filter down, then up with accumulation.
    gl.bindVertexArray(emptyVAO);
    const down = programs.down;
    gl.useProgram(down.program);
    let source = {tex: sceneTex, w: width, h: height};
    mips.forEach((mip, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, mip.down.fb);
      gl.viewport(0, 0, mip.down.w, mip.down.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, source.tex);
      gl.uniform1i(down.u.u_source, 0);
      gl.uniform2f(down.u.u_texel, 1 / source.w, 1 / source.h);
      gl.uniform1f(down.u.u_threshold, i === 0 ? (floatTargets ? .85 : .62) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      source = mip.down;
    });
    const up = programs.up;
    gl.useProgram(up.program);
    let prev = mips[mips.length - 1].down;
    for (let i = mips.length - 2; i >= 0; i--) {
      const target = mips[i].up;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
      gl.viewport(0, 0, target.w, target.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, prev.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mips[i].down.tex);
      gl.uniform1i(up.u.u_source, 0); gl.uniform1i(up.u.u_add, 1);
      gl.uniform2f(up.u.u_texel, .5 / prev.w, .5 / prev.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      prev = target;
    }

    // Composite to screen.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    const comp = programs.composite;
    gl.useProgram(comp.program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, prev.tex);
    gl.uniform1i(comp.u.u_scene, 0); gl.uniform1i(comp.u.u_bloom, 1);
    gl.uniform1f(comp.u.u_bloomStrength, .9);
    gl.uniform1f(comp.u.u_exposure, state.fade * mix(1.08, .5, state.dim));
    gl.uniform1f(comp.u.u_time, state.time);
    gl.uniform2f(comp.u.u_resolution, width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const animate = s => !s.paused && !s.reduced;

  function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
  function invalidate() { needsFrame = true; schedule(); }

  const api = {
    chapters: tree.stations.map(s => s.id),
    stationCount: tree.stations.length,
    buds: tree.buds,
    budScreens,
    setStation(f) { state.stationTarget = clamp(f, 0, tree.stations.length - 1); invalidate(); },
    jumpStation(f) { state.stationTarget = state.station = clamp(f, 0, tree.stations.length - 1); invalidate(); },
    setPointer(x, y) { state.pointer = [x, y]; if (!state.reduced) invalidate(); },
    setSeedLook(x, y) { state.seedYawTarget = -.18 + x * .5; state.seedPitchTarget = .05 + y * .3; invalidate(); },
    toggleSplit() { state.splitTarget = state.splitTarget ? 0 : 1; invalidate(); return !!state.splitTarget; },
    setSplit(open) { state.splitTarget = open ? 1 : 0; invalidate(); },
    setHovered(i) { if (state.hovered !== i) { state.hovered = i; invalidate(); } },
    setDim(d) { state.dimTarget = d; invalidate(); },
    setPaused(p) { state.paused = p; invalidate(); },
    setReduced(r) { state.reduced = r; invalidate(); },
    get station() { return state.station; },
    debug: () => ({station: state.station, target: state.stationTarget, grow: state.grow, growTarget: state.growTarget, eye: camera.eye, look: camera.target, stations: tree.stations.map(s => ({id: s.id, eye: s.eye, target: s.target, grow: s.grow}))}),
    seedScreen() {
      const p = m4.transformPoint(camera.viewProj, [0, -.1, 0]);
      const q = m4.transformPoint(camera.viewProj, [0, 1.1, 0]);
      const toScreen = v => [(v[0] * .5 + .5) * cssW, (1 - (v[1] * .5 + .5)) * cssH];
      const [x, y] = toScreen(p), [, y2] = toScreen(q);
      return {x, y, r: Math.abs(y - y2) * 1.25, visible: p[3] > 0};
    },
    seedPieceScreens() {
      const out = {};
      for (const key of ['stem', 'bowl', 'dot']) {
        const model = seedModels[key];
        if (!model) continue;
        const local = key === 'dot' ? [0, 0, 0] : seedMeshes[key].pivot;
        const world = m4.transformPoint(model, local);
        const p = m4.transformPoint(camera.viewProj, world);
        out[key] = {x: (p[0] * .5 + .5) * cssW, y: (1 - (p[1] * .5 + .5)) * cssH, visible: p[3] > 0};
      }
      return out;
    },
    get split() { return state.split; },
    pick(x, y) {
      let best = -1, bestD = Infinity;
      budScreens.forEach((b, i) => {
        if (!b.visible) return;
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < b.r * 1.35 + 16 && d < bestD) { best = i; bestD = d; }
      });
      return best;
    },
    onFrame(fn) { listeners.frame.push(fn); },
    invalidate,
    resize: invalidate,
    destroy() { cancelAnimationFrame(raf); sizer?.disconnect(); releaseTargets(); }
  };

  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cancelAnimationFrame(raf); raf = 0; canvas.dispatchEvent(new CustomEvent('world-lost')); });
  resize();
  schedule();
  return api;
}
