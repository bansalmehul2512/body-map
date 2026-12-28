// Sculpts the figure from simple shapes: a signed distance field turned into a mesh
// with surface nets. Only the right half is computed; the page mirrors it.
export const MUSCLES = ['base', 'neck', 'traps', 'shoulders', 'chest', 'upper_back', 'lats', 'lower_back', 'biceps', 'triceps', 'forearms', 'abdominals', 'glutes', 'abductors', 'adductors', 'quadriceps', 'hamstrings', 'calves'];
const H = 0.0062;

const len = Math.hypot;
/** Ellipsoid, optionally tilted: rz turns it in the front view, rx in the side view. */
const ell = (m, c, r, rz = 0, rx = 0) => {
  const [cz, sz, cx, sx] = [Math.cos(rz), Math.sin(rz), Math.cos(rx), Math.sin(rx)];
  return { m, d(x, y, z) {
    const a = x - c[0], b = y - c[1], e = z - c[2];
    const u = cz * a + sz * b, v0 = -sz * a + cz * b, v = cx * v0 + sx * e, w = -sx * v0 + cx * e;
    const k0 = len(u / r[0], v / r[1], w / r[2]), k1 = len(u / r[0] ** 2, v / r[1] ** 2, w / r[2] ** 2);
    return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  } };
};
/** Tapered capsule, optionally flattened front to back. */
const cap = (m, a, b, r1, r2, flat = 1) => {
  const ba = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / flat], bb = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2;
  return { m, d(x, y, z) {
    const pa = [x - a[0], y - a[1], (z - a[2]) / flat];
    const t = Math.max(0, Math.min(1, (pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / bb));
    return (len(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t) - (r1 + (r2 - r1) * t)) * Math.min(1, flat);
  } };
};

const shapes = [
  // Frame: head, ribs, waist, pelvis, joints, hands and feet.
  ell('base', [0, 1.668, 0.008], [0.074, 0.098, 0.092]), ell('base', [0, 1.6, 0.032], [0.052, 0.06, 0.058]), ell('base', [0, 1.572, 0.06], [0.026, 0.02, 0.022]),
  ell('base', [0.075, 1.65, -0.002], [0.009, 0.028, 0.017]), ell('base', [0, 1.638, 0.096], [0.012, 0.024, 0.014]),
  ell('base', [0, 1.3, -0.004], [0.165, 0.17, 0.092]), ell('base', [0, 1.1, 0], [0.132, 0.19, 0.08]), ell('base', [0, 0.95, -0.002], [0.152, 0.1, 0.088]),
  cap('base', [0.02, 1.43, 0.004], [0.185, 1.42, -0.006], 0.028, 0.03),
  cap('base', [0.212, 1.385, -0.008], [0.292, 1.13, -0.012], 0.037, 0.031), cap('base', [0.292, 1.13, -0.012], [0.352, 0.885, 0.03], 0.031, 0.021, 0.85),
  ell('base', [0.366, 0.83, 0.044], [0.018, 0.048, 0.036], 0.22, -0.12), cap('base', [0.372, 0.8, 0.052], [0.38, 0.725, 0.06], 0.02, 0.011, 1.7), cap('base', [0.357, 0.845, 0.066], [0.356, 0.782, 0.092], 0.012, 0.009),
  cap('base', [0.088, 0.9, 0], [0.108, 0.5, 0.004], 0.08, 0.045), ell('base', [0.108, 0.495, 0.026], [0.036, 0.042, 0.028]),
  cap('base', [0.108, 0.48, 0.004], [0.114, 0.085, -0.018], 0.044, 0.028), ell('base', [0.115, 0.04, -0.035], [0.031, 0.04, 0.036]), cap('base', [0.117, 0.05, -0.02], [0.13, 0.024, 0.11], 0.031, 0.022), ell('base', [0.132, 0.02, 0.105], [0.042, 0.019, 0.052]),
  // Neck and back.
  cap('neck', [0.024, 1.44, -0.008], [0.03, 1.57, 0], 0.05, 0.044),
  cap('traps', [0.034, 1.52, -0.034], [0.165, 1.43, -0.02], 0.03, 0.022), ell('traps', [0.03, 1.4, -0.072], [0.046, 0.11, 0.03], 0.16),
  ell('upper_back', [0.1, 1.345, -0.07], [0.068, 0.062, 0.034], -0.25), ell('upper_back', [0.05, 1.265, -0.078], [0.046, 0.07, 0.024]),
  ell('lats', [0.135, 1.24, -0.034], [0.04, 0.125, 0.058], -0.2), ell('lats', [0.09, 1.15, -0.062], [0.045, 0.1, 0.028], -0.3),
  cap('lower_back', [0.034, 0.99, -0.066], [0.03, 1.15, -0.068], 0.032, 0.026),
  // Front of the torso.
  ell('chest', [0.09, 1.325, 0.058], [0.092, 0.064, 0.04], 0.1), ell('chest', [0.082, 1.378, 0.044], [0.086, 0.04, 0.034], 0), ell('chest', [0.048, 1.32, 0.066], [0.045, 0.062, 0.03]),
  ell('abdominals', [0.034, 1.218, 0.071], [0.034, 0.028, 0.02]), ell('abdominals', [0.034, 1.158, 0.068], [0.034, 0.029, 0.021]), ell('abdominals', [0.033, 1.097, 0.065], [0.033, 0.03, 0.021]), ell('abdominals', [0.031, 1.005, 0.066], [0.034, 0.066, 0.024], -0.12),
  ell('abdominals', [0.108, 1.09, 0.018], [0.036, 0.095, 0.062], 0.02), ell('abdominals', [0.122, 1.2, 0.036], [0.034, 0.055, 0.04], -0.15),
  // Arms.
  ell('shoulders', [0.212, 1.392, 0.02], [0.044, 0.068, 0.04], 0.36), ell('shoulders', [0.23, 1.378, -0.008], [0.038, 0.08, 0.044], 0.32), ell('shoulders', [0.21, 1.39, -0.036], [0.042, 0.064, 0.034], 0.36),
  ell('biceps', [0.25, 1.238, 0.018], [0.034, 0.094, 0.036], 0.3), ell('triceps', [0.265, 1.255, -0.034], [0.034, 0.1, 0.034], 0.3), ell('triceps', [0.24, 1.225, -0.034], [0.028, 0.085, 0.03], 0.3),
  cap('forearms', [0.302, 1.12, 0.004], [0.337, 0.955, 0.02], 0.037, 0.025), cap('forearms', [0.288, 1.105, -0.018], [0.332, 0.94, 0.008], 0.031, 0.021),
  // Hips and legs.
  ell('glutes', [0.078, 0.918, -0.058], [0.082, 0.088, 0.058], -0.12), ell('abductors', [0.142, 0.935, 0], [0.034, 0.078, 0.058], 0.08),
  cap('adductors', [0.036, 0.845, 0.004], [0.066, 0.66, 0.004], 0.044, 0.032),
  ell('quadriceps', [0.098, 0.735, 0.044], [0.046, 0.18, 0.042], 0.04), ell('quadriceps', [0.144, 0.725, 0.012], [0.036, 0.175, 0.05], -0.04), ell('quadriceps', [0.078, 0.595, 0.032], [0.032, 0.07, 0.034], 0.12), ell('quadriceps', [0.136, 0.605, 0.03], [0.028, 0.065, 0.032], -0.08),
  ell('hamstrings', [0.074, 0.69, -0.04], [0.038, 0.175, 0.04], 0.04), ell('hamstrings', [0.122, 0.69, -0.038], [0.036, 0.175, 0.04], 0),
  ell('calves', [0.088, 0.37, -0.03], [0.033, 0.105, 0.038], 0.03), ell('calves', [0.13, 0.38, -0.03], [0.031, 0.097, 0.036], 0.02), cap('calves', [0.11, 0.31, -0.034], [0.115, 0.13, -0.04], 0.026, 0.012),
].map((s) => ({ ...s, tag: MUSCLES.indexOf(s.m) }));

/** Parts of one muscle melt together; neighbouring muscles keep a fine groove between them. */
const MELT = { traps: 0.06, abdominals: 0.012, quadriceps: 0.018, hamstrings: 0.016, calves: 0.018 };
const groups = MUSCLES.map((m, tag) => ({ k: tag ? (MELT[m] ?? 0.035) : 0.05, parts: shapes.filter((s) => s.tag === tag) }));

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const part = (g, x, y, z) => { let d = 1; for (const s of g.parts) d = smin(d, s.d(x, y, z), g.k); return d; };
function field(x, y, z) {
  const ax = Math.abs(x), base = part(groups[0], ax, y, z);
  let muscle = 1;
  for (let t = 1; t < groups.length; t++) muscle = smin(muscle, part(groups[t], ax, y, z), 0.01);
  return smin(base, muscle, 0.024);
}
function owner(x, y, z) {
  const ax = Math.abs(x); let best = 1, tag = 0;
  for (let t = 1; t < groups.length; t++) { const d = part(groups[t], ax, y, z); if (d < best) { best = d; tag = t; } }
  return best < part(groups[0], ax, y, z) + 0.004 ? tag : 0;
}

export function sculpt(skip = true) {
  const nx = Math.ceil(0.49 / H), ny = Math.ceil(1.82 / H), nz = Math.ceil(0.32 / H);
  const X = (i) => (i - 0.5) * H, Y = (j) => -0.015 + j * H, Z = (k) => -0.155 + k * H;
  const at = (i, j, k) => i + nx * (j + ny * k), grid = new Float32Array(nx * ny * nz);
  // Blocks of 4 far from the surface are filled with one value instead of 64 careful ones.
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) {
    const middle = field(X(i + 1.5), Y(j + 1.5), Z(k + 1.5)), far = skip && Math.abs(middle) > 0.03;
    for (let c = k; c < Math.min(nz, k + 4); c++) for (let b = j; b < Math.min(ny, j + 4); b++) for (let a = i; a < Math.min(nx, i + 4); a++) grid[at(a, b, c)] = far ? middle : field(X(a), Y(b), Z(c));
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), verts = [], faces = [];
  const corners = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, c >> 2]);
  const edges = []; for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corners.map(([a, b, c]) => grid[at(i + a, j + b, k + c)]);
    const inside = v.filter((d) => d < 0).length; if (!inside || inside === 8) continue;
    const p = [0, 0, 0]; let n = 0;
    for (const [a, b] of edges) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) p[q] += corners[a][q] + t * (corners[b][q] - corners[a][q]); n++; }
    cell[at(i, j, k)] = verts.length; verts.push([i === 0 ? 0 : X(i + p[0] / n), Y(j + p[1] / n), Z(k + p[2] / n)]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const here = grid[at(i, j, k)] < 0;
    const quad = (next, q) => { if (here === grid[next] < 0) return; const ids = q.map((c) => cell[c]); if (ids.includes(-1)) throw new Error('hole in mesh'); const [a, b, c, d] = here ? ids : ids.toReversed(); faces.push(a, b, c, a, c, d); };
    if (i > 0) quad(at(i + 1, j, k), [at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)]);
    if (i > 0) quad(at(i, j + 1, k), [at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)]);
    if (i > 0) quad(at(i, j, k + 1), [at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k)]);
  }
  const pos = new Int16Array(verts.length * 3), nor = new Int8Array(verts.length * 3), tag = new Uint8Array(verts.length), shade = new Uint8Array(verts.length);
  verts.forEach(([x, y, z], v) => {
    const e = 0.0015, g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = len(...g) || 1, n = g.map((c) => c / l);
    let dark = 0; for (const s of [0.008, 0.02, 0.045]) dark += Math.max(0, s - field(x + n[0] * s, y + n[1] * s, z + n[2] * s)) / s / 3;
    pos.set([x, y, z].map((c) => Math.round(c * 16000)), v * 3); nor.set(n.map((c) => Math.round(c * 127)), v * 3);
    tag[v] = owner(x, y, z); shade[v] = Math.round(255 * (1 - Math.min(1, dark)));
  });
  if (verts.length > 65535) throw new Error('too many points');
  const b64 = (a) => Buffer.from(a.buffer).toString('base64');
  return { mesh: { pos: b64(pos), nor: b64(nor), tag: b64(tag), shade: b64(shade), index: b64(new Uint16Array(faces)) }, points: verts.length, triangles: faces.length / 3, tags: MUSCLES.map((m, t) => [m, tag.filter((x) => x === t).length]) };
}
