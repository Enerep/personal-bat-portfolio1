// Procedural geometry for the branch: a glass "b." seed, a trunk that grows out of
// its stem, one branch per chapter of the page, and a few hundred decorative twigs.
import {v3, mulberry32} from './math.js';

// Per vertex: centre xyz, normal xyz, radius, growth distance (s), colour rgb, t along curve.
export const STRIDE = 12;

export class MeshBuilder {
  constructor() { this.data = []; this.index = []; this.count = 0; }
  vertex(center, normal, radius, s, color, t) {
    this.data.push(center[0], center[1], center[2], normal[0], normal[1], normal[2], radius, s, color[0], color[1], color[2], t);
    return this.count++;
  }
  // A tube along `points`. radius(t) and color(t) are functions of the curve parameter.
  tube(points, {radius, color, s0 = 0, sides = 10, closed = false}) {
    const n = points.length;
    const lengths = [0];
    for (let i = 1; i < n; i++) lengths.push(lengths[i - 1] + v3.len(v3.sub(points[i], points[i - 1])));
    const total = lengths[n - 1] || 1;
    // Parallel-transport frames keep the tube from twisting.
    const tangents = points.map((p, i) => v3.norm(v3.sub(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)])));
    if (closed) { tangents[0] = tangents[n - 1] = v3.norm(v3.sub(points[1], points[n - 2])); }
    let normal = Math.abs(tangents[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    normal = v3.norm(v3.cross(v3.cross(tangents[0], normal), tangents[0]));
    const start = this.count;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const axis = v3.cross(tangents[i - 1], tangents[i]);
        const sin = v3.len(axis);
        if (sin > 1e-6) normal = v3.norm(v3.rotAxis(normal, axis, Math.atan2(sin, v3.dot(tangents[i - 1], tangents[i]))));
      }
      const binormal = v3.cross(tangents[i], normal);
      const t = lengths[i] / total;
      const r = radius(t), c = color(t);
      for (let j = 0; j < sides; j++) {
        const a = j / sides * Math.PI * 2;
        const dir = v3.add(v3.scale(normal, Math.cos(a)), v3.scale(binormal, Math.sin(a)));
        this.vertex(points[i], dir, r, s0 + lengths[i], c, t);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
      const a = start + i * sides + j, b = start + i * sides + (j + 1) % sides;
      const c = a + sides, d = b + sides;
      this.index.push(a, c, b, b, c, d);
    }
    return {length: total, end: s0 + total};
  }
  sphere(center, radius, {color, s = 0, rings = 14, segments = 20, t = 1}) {
    const start = this.count;
    for (let i = 0; i <= rings; i++) {
      const phi = i / rings * Math.PI;
      for (let j = 0; j <= segments; j++) {
        const theta = j / segments * Math.PI * 2;
        const n = [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
        this.vertex(center, n, radius, s, color, t);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segments; j++) {
      const a = start + i * (segments + 1) + j, b = a + segments + 1;
      this.index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  build() { return {vertices: new Float32Array(this.data), indices: new Uint32Array(this.index)}; }
}

export const bezier = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1, 2].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
};
const sampleBezier = (p0, p1, p2, p3, n) => Array.from({length: n + 1}, (_, i) => bezier(p0, p1, p2, p3, i / n));

function catmull(points, perSegment) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

const mixColor = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

const TRUNK = hex('#c9bbff');
const SPACING = 5.2;            // vertical distance between chapters
const GOLDEN = 2.39996323;      // phyllotaxis: each branch turns by the golden angle

/**
 * chapters: [{id, accent: '#hex', kind: 'project' | 'leaf'}], in page order (after the hero).
 * Returns static geometry, the three "b." pieces, buds and per-chapter camera stations.
 */
export function buildTree(chapters, {detail = 1} = {}) {
  const rand = mulberry32(20261207);
  const mesh = new MeshBuilder();
  const sides = detail > .7 ? 12 : 8;

  // ---- The "b." seed, in its own meshes so it can tilt and split. ----
  const seed = {stem: new MeshBuilder(), bowl: new MeshBuilder(), dot: new MeshBuilder()};
  const lilac = hex('#b49cff'), lime = hex('#cdef6f'), ember = hex('#ff8a57');
  const R = .15;
  seed.stem.tube(sampleBezier([-.62, 1.1, 0], [-.62, .5, 0], [-.62, -.2, 0], [-.62, -.86, 0], 24), {radius: () => R, color: () => lilac, s0: -100, sides: 16});
  seed.stem.sphere([-.62, 1.1, 0], R, {color: lilac, s: -1});
  seed.stem.sphere([-.62, -.86, 0], R, {color: lilac, s: -1});
  const ring = Array.from({length: 65}, (_, i) => { const a = i / 64 * Math.PI * 2; return [Math.cos(a) * .5, -.33 + Math.sin(a) * .5, 0]; });
  seed.bowl.tube(ring, {radius: () => R, color: () => lime, s0: -100, sides: 20, closed: true});
  seed.dot.sphere([0, 0, 0], .17, {color: ember, s: -1, rings: 18, segments: 24});
  const seedPieces = {
    stem: {mesh: seed.stem.build(), pivot: [-.62, .12, 0], color: lilac},
    bowl: {mesh: seed.bowl.build(), pivot: [0, -.33, 0], color: lime},
    dot: {mesh: seed.dot.build(), pivot: [.92, -.72, 0], color: ember}
  };

  // ---- Trunk: a slow, wandering spiral that grows down from the stem. ----
  const levels = chapters.length + .8;
  const control = [[-.62, -.92, 0], [-.78, -1.7, -.7], [-1.25, -2.9, -1.5]];
  const trunkXZ = i => [Math.sin(i * .9) * 1.15 - .4, Math.cos(i * .75) * .9 - .6];
  for (let i = 1; i <= chapters.length; i++) {
    const [x, z] = trunkXZ(i);
    control.push([x, -i * SPACING, z]);
  }
  const [ex, ez] = trunkXZ(levels);
  control.push([ex, -levels * SPACING, ez]);
  const trunkPoints = catmull(control, Math.round(18 * Math.max(.6, detail)));
  const trunkLen = trunkPoints.reduce((sum, p, i) => i ? sum + v3.len(v3.sub(p, trunkPoints[i - 1])) : 0, 0);
  const trunkS = [0];
  for (let i = 1; i < trunkPoints.length; i++) trunkS.push(trunkS[i - 1] + v3.len(v3.sub(trunkPoints[i], trunkPoints[i - 1])));
  mesh.tube(trunkPoints, {radius: t => .085 + .07 * Math.min(1, t * 12) * (1 - t * .7), color: t => mixColor(TRUNK, hex('#8e7cff'), t * .7), s0: 0, sides: sides + 2});
  const trunkAt = y => { // nearest trunk sample to a height
    let best = 0;
    for (let i = 0; i < trunkPoints.length; i++) if (Math.abs(trunkPoints[i][1] - y) < Math.abs(trunkPoints[best][1] - y)) best = i;
    return {point: trunkPoints[best], s: trunkS[best], t: trunkS[best] / trunkLen, tangent: v3.norm(v3.sub(trunkPoints[Math.min(best + 1, trunkPoints.length - 1)], trunkPoints[Math.max(0, best - 1)]))};
  };

  // A twig: a short curved branch with an optional glowing seed at its tip.
  const twigs = [];
  const twig = (origin, dir, length, radius, color, s0, depth) => {
    const up = [0, 1, 0];
    const side = v3.norm(v3.cross(dir, up));
    const bend = v3.add(v3.scale(up, .35 + rand() * .5), v3.scale(side, (rand() - .5) * .6));
    const p1 = v3.add(origin, v3.scale(dir, length * .35));
    const p2 = v3.add(origin, v3.add(v3.scale(dir, length * .75), v3.scale(bend, length * .2)));
    const p3 = v3.add(origin, v3.add(v3.scale(dir, length), v3.scale(bend, length * .45)));
    const points = sampleBezier(origin, p1, p2, p3, Math.max(6, Math.round(12 * detail)));
    const tint = mixColor(color, [1, 1, 1], .15);
    const {end} = mesh.tube(points, {radius: t => radius * (1 - t * .92), color: t => mixColor(color, tint, t), s0, sides: Math.max(5, sides - 4)});
    if (depth > 0) {
      const count = 1 + (rand() > .55 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const u = .45 + rand() * .4;
        const at = bezier(origin, p1, p2, p3, u);
        const d = v3.norm(v3.add(v3.rotY(dir, (rand() - .5) * 2.4), [0, .25 + rand() * .4, 0]));
        twig(at, d, length * (.45 + rand() * .2), radius * .5, color, s0 + length * u, depth - 1);
      }
    } else if (rand() > .35) {
      twigs.push({position: p3, color: mixColor(color, [1, 1, 1], .35), s: end, size: .045 + rand() * .05});
    }
  };

  // ---- One branch per chapter. ----
  const stations = [];
  const buds = [];
  chapters.forEach((chapter, index) => {
    const i = index + 1;
    const accent = hex(chapter.accent);
    const project = chapter.kind === 'project';
    const junction = trunkAt(-i * SPACING + 1.3);
    const angle = i * GOLDEN + .6;
    const out = [Math.cos(angle), 0, Math.sin(angle)];
    const length = project ? 3.4 : 2.5;
    const p0 = junction.point;
    const p1 = v3.add(p0, v3.add(v3.scale(out, length * .38), [0, -.35, 0]));
    const p2 = v3.add(p0, v3.add(v3.scale(out, length * .8), [0, .25, 0]));
    const p3 = v3.add(p0, v3.add(v3.scale(out, length), [0, project ? 1.15 : .8, 0]));
    const points = sampleBezier(p0, p1, p2, p3, Math.round(30 * Math.max(.6, detail)));
    const baseRadius = (.085 + .07 * (1 - junction.t * .7)) * .62;
    const {end} = mesh.tube(points, {radius: t => baseRadius * (1 - t * .55) + .012, color: t => mixColor(mixColor(TRUNK, hex('#8e7cff'), junction.t * .7), accent, Math.min(1, t * 1.6)), s0: junction.s, sides});
    for (let k = 0; k < (project ? 3 : 2); k++) {
      const u = .3 + k * .22 + rand() * .08;
      const at = bezier(p0, p1, p2, p3, u);
      const d = v3.norm(v3.add(v3.rotY(out, (k % 2 ? 1 : -1) * (.7 + rand() * .6)), [0, .3 + rand() * .3, 0]));
      twig(at, d, .9 + rand() * .5, baseRadius * .45, accent, junction.s + length * u, 1);
    }
    const tipDir = v3.norm(v3.sub(p3, bezier(p0, p1, p2, p3, .9)));
    const bud = {index: i, id: chapter.id, position: p3, dir: tipDir, out, accent, s: end, size: project ? .36 : .22, project};
    buds.push(bud);
    // Camera: outside the branch, swung around so the trunk falls behind the copy.
    const swing = v3.rotY(out, -.62);
    const distance = project ? 4.6 : 4.1;
    stations.push({
      id: chapter.id, bud,
      eye: v3.add(p3, v3.add(v3.scale(swing, distance), [0, .7, 0])),
      target: v3.add(p3, [0, .05, 0]),
      grow: end + .4
    });
  });

  // Decorative twigs on the trunk between chapters.
  const twigCount = Math.round(26 * Math.max(.5, detail));
  for (let k = 0; k < twigCount; k++) {
    const y = -1.6 - rand() * (levels - .6) * SPACING;
    const j = trunkAt(y);
    const a = rand() * Math.PI * 2;
    const d = v3.norm([Math.cos(a), .2 + rand() * .5, Math.sin(a)]);
    twig(j.point, d, 1.1 + rand() * 1.3, (.085 + .07 * (1 - j.t * .7)) * .35, mixColor(TRUNK, hex('#8e7cff'), j.t * .7), j.s, 1);
  }

  // The hero looks at the seed; the finale pulls back to show the whole tree.
  const hero = {id: 'home', eye: [.35, .55, 8.6], target: [.05, -.45, 0], grow: 2.4, hero: true};
  const bottom = -levels * SPACING;
  const finale = {id: 'finale', eye: [ex + 7.5, bottom - 5, ez + 6.5], target: [ex - 1.2, bottom + 24, ez - 1.2], up: [-.55, 0, -.5], grow: trunkLen + 10, finale: true};

  return {mesh: mesh.build(), seed: seedPieces, buds, twigs, stations: [hero, ...stations, finale], trunkLength: trunkLen, bottom};
}
