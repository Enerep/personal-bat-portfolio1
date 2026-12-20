// The light behind each RoamRep website, drawn on the GPU: candlelight for
// Ember, pool caustics for Tide, humming neon for Luna, sun through leaves for
// Morning. Moods cross-fade by weight; "Yours" is a base mood turned to the
// hue its name hashes to. Returns null where WebGL 2 is missing, and the CSS
// gradients behind the canvas take over.
const VERT = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec4 uW; uniform float uHue;
out vec4 o;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

// ---- Ember: three candles, a warm table glow and drifting bokeh.
vec3 ember(vec2 p, vec2 uv, float t) {
  vec3 col = mix(vec3(.03, .012, .007), vec3(.1, .04, .016), smoothstep(.1, .9, uv.y));
  vec3 light = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 c = vec2((fi - 1.) * .13, .7 + (i == 1 ? .035 : 0.) - (i == 2 ? .02 : 0.));
    float f = .78 + .22 * noise(vec2(t * 7. + fi * 13., fi * 3.1));
    vec2 q = p - c;
    q.x -= sin(t * 2.4 + fi * 2.) * .0035 * clamp(q.y / .05, 0., 1.);
    float h = .052 * (.88 + .12 * f);
    float y = clamp(q.y / h, 0., 1.);
    float wid = .0115 * (1. - .72 * y) * (.9 + .14 * f);
    float d = length(vec2(q.x / wid, (q.y - h * .32) / (h * .56)));
    float flame = smoothstep(1., .15, d);
    float core = smoothstep(.6, 0., length(vec2(q.x / (wid * .5), (q.y - h * .16) / (h * .26))));
    col += flame * mix(vec3(1., .32, .05), vec3(1., .72, .32), core) * 1.25 + core * vec3(1., .94, .8) * .9;
    vec2 b = q - vec2(0., -.047);
    float body = step(abs(b.x), .014) * step(abs(b.y), .04);
    col = mix(col, vec3(.86, .62, .42) * (.25 + .55 * f * smoothstep(-.09, -.004, q.y)), body * .92);
    float r = length(q - vec2(0., h * .3));
    light += vec3(1., .46, .15) * f * (.0016 / (r * r + .0016) * .55 + exp(-r * 6.) * .22);
  }
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    vec2 c = vec2(sin(fk * 12.9 + t * .05) * .22, .4 + fract(fk * .37 + t * .007) * .62);
    float rad = .028 + .03 * h21(vec2(fk, 7.));
    float dd = length(p - c);
    float disc = smoothstep(rad, rad * .82, dd) * (.55 + .45 * smoothstep(rad * .6, rad, dd));
    light += vec3(1., .55, .25) * disc * .07 * smoothstep(0., .1, fract(fk * .37 + t * .007)) * smoothstep(1., .85, fract(fk * .37 + t * .007));
  }
  return aces(col + light);
}

// ---- Tide: pool light, an animated caustic net over teal tiles.
float vor(vec2 x, float t) {
  vec2 n = floor(x), f = fract(x);
  float md = 8., md2 = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j);
    vec2 o = .5 + .45 * sin(t + 6.2831 * h22(n + g));
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < md) { md2 = md; md = d; } else if (d < md2) { md2 = d; }
  }
  return sqrt(md2) - sqrt(md);
}
vec3 tide(vec2 p, vec2 uv, float t) {
  float top = smoothstep(.45, .95, uv.y);
  vec3 col = mix(vec3(.01, .2, .26), vec3(.13, .6, .66), smoothstep(.05, 1., uv.y));
  vec2 s = p * 5.6 + vec2(sin(t * .2) * .3, t * .16);
  s += vec2(fbm(s * .4 + t * .08), fbm(s * .4 - t * .08 + 4.)) * 1.1;
  float e1 = vor(s, t * .7);
  float e2 = vor(s * 1.6 + 3., t * .95);
  float c = pow(1. - smoothstep(0., .16, e1), 4.) * .75 + pow(1. - smoothstep(0., .1, e2), 4.) * .28;
  col += vec3(.7, 1., .97) * c * mix(.16, .62, top);
  col += vec3(.85, 1., 1.) * .16 * smoothstep(.7, 1., uv.y);
  col *= mix(.78, 1., top);
  return col;
}

// ---- Luna: a neon ring humming over a glossy bar, mirror-ball specks.
vec3 luna(vec2 p, vec2 uv, float t) {
  vec3 col = mix(vec3(.012, .004, .02), vec3(.05, .012, .065), uv.y);
  float drop = step(.92, h21(vec2(floor(t * 9.), 3.)));
  float on = (1. - drop * .7) * (.92 + .08 * sin(t * 95.));
  vec2 c = vec2(0., .715);
  float R = .118;
  vec3 pink = vec3(1., .22, .62);
  float d = abs(length(p - c) - R);
  col += pink * (exp(-d * 40.) * .95 + exp(-d * 9.) * .32) * on + vec3(1., .82, .93) * smoothstep(.0045, .0012, d) * on;
  col += pink * .07 * exp(-length(p - c) * 3.) * on;
  float bar = .585;
  if (uv.y < bar) {
    vec2 rp = vec2(p.x + sin(p.y * 90. + t * 2.) * .003, 2. * bar - p.y);
    float rd = abs(length(rp - c) - R);
    col += pink * exp(-rd * 18.) * .32 * on * smoothstep(bar - .3, bar, uv.y);
  } else {
    vec2 sp = vec2(p.x * cos(t * .08) - (p.y - .7) * sin(t * .08), p.x * sin(t * .08) + (p.y - .7) * cos(t * .08)) * 16.;
    vec2 cell = floor(sp);
    float k = h21(cell);
    if (k > .82) {
      vec2 dp = fract(sp) - (.2 + .6 * h22(cell + 3.));
      float tw = .5 + .5 * sin(t * 3. + k * 40.);
      col += mix(pink, vec3(1.), .5) * smoothstep(.09, 0., length(dp)) * .45 * tw * on;
    }
  }
  col += vec3(1., .45, .78) * .3 * exp(-abs(uv.y - bar) * 320.) * on;
  return aces(col * 1.15);
}

// ---- Morning: a low sun with soft rays, leaf shadows swaying on a warm wall.
vec3 morning(vec2 p, vec2 uv, float t) {
  vec2 q = p - vec2(0., .755);
  float r = length(q);
  vec3 col = mix(vec3(.93, .72, .47), vec3(.99, .87, .66), smoothstep(.0, .75, uv.y));
  col = mix(col, vec3(1., .93, .78), exp(-r * 4.2) * .9);
  float a = atan(q.y, q.x);
  float rays = pow(.5 + .5 * sin(a * 14. + t * .1 + noise(vec2(a * 2.5, t * .15)) * 2.2), 5.) * exp(-r * 2.6) * smoothstep(.07, .16, r);
  col += vec3(1., .74, .32) * rays * .3;
  col += vec3(1., .62, .2) * smoothstep(.13, .066, r) * .25;
  col = mix(col, vec3(1., .99, .94), smoothstep(.066, .058, r));
  vec2 lp = p * 3.6 + vec2(sin(t * .35) * .14 + sin(t * .9) * .035, cos(t * .3) * .07);
  float n = fbm(lp + vec2(0., 2.));
  float edge = smoothstep(.06, .3, abs(p.x) + (1. - uv.y) * .25);
  float leaf = smoothstep(.48, .56, n) * edge * (1. - smoothstep(.0, .12, -r + .14));
  col *= mix(vec3(1.), vec3(.74, .62, .52), leaf * .8);
  return col;
}

vec3 hue(vec3 c, float a) { const vec3 k = vec3(.57735); float ca = cos(a); return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1. - ca); }

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = vec2((uv.x - .5) * uRes.x / uRes.y, uv.y);
  float t = uTime;
  vec3 col = vec3(0.);
  if (uW.x > .002) col += uW.x * ember(p, uv, t);
  if (uW.y > .002) col += uW.y * tide(p, uv, t);
  if (uW.z > .002) col += uW.z * luna(p, uv, t);
  if (uW.w > .002) col += uW.w * morning(p, uv, t);
  col = clamp(hue(col, uHue), 0., 1.);
  col += (h21(gl_FragCoord.xy + fract(t)) - .5) / 255.;
  o = vec4(col, 1.);
}`;

export const LIGHTS = ['ember', 'tide', 'luna', 'morning'];

export function createLight(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power'});
  if (!gl) return null;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (error) { console.warn('RoamRep light could not compile.', error); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(prog, name);
  const uRes = u('uRes'), uTime = u('uTime'), uW = u('uW'), uHue = u('uHue');
  let cssW = 0, cssH = 0;
  const sizer = new ResizeObserver(([e]) => { cssW = e.contentRect.width; cssH = e.contentRect.height; });
  sizer.observe(canvas);
  return {
    draw(time, weights, hueShift) {
      if (!cssW) { cssW = canvas.clientWidth; cssH = canvas.clientHeight; }
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, time);
      gl.uniform4f(uW, weights[0], weights[1], weights[2], weights[3]);
      gl.uniform1f(uHue, hueShift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    lost: () => gl.isContextLost()
  };
}
