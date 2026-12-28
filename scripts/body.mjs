// Sculpts the figure from simple shapes: a signed distance field turned into a mesh
// with surface nets. Only the right half is computed; the page mirrors it.
export const MUSCLES = ['base', 'neck', 'traps', 'shoulders', 'chest', 'upper_back', 'lats', 'lower_back', 'biceps', 'triceps', 'forearms', 'abdominals', 'glutes', 'abductors', 'adductors', 'quadriceps', 'hamstrings', 'calves'];
const H = 0.0054;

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
  // Head: skull, face, brow, cheeks, nose, mouth, jaw, chin and ear.
  ell('head', [0, 1.688, -0.01], [0.071, 0.079, 0.092]), ell('head', [0, 1.632, 0.026], [0.054, 0.074, 0.06]), ell('head', [0, 1.677, 0.07], [0.043, 0.011, 0.018]),
  ell('head', [0.04, 1.636, 0.054], [0.019, 0.016, 0.022]), cap('head', [0, 1.662, 0.086], [0, 1.629, 0.102], 0.007, 0.011), ell('head', [0, 1.597, 0.08], [0.021, 0.011, 0.012]),
  cap('head', [0.05, 1.604, 0.004], [0.014, 1.565, 0.066], 0.017, 0.016), ell('head', [0, 1.562, 0.07], [0.019, 0.013, 0.015]), ell('head', [0.073, 1.645, -0.006], [0.0075, 0.029, 0.018], 0.12),
  // Frame: throat, ribs, waist, pelvis, collarbones and the long bones.
  cap('base', [0, 1.45, -0.02], [0, 1.6, -0.006], 0.052, 0.045), ell('base', [0, 1.31, -0.008], [0.15, 0.17, 0.092]), ell('base', [0, 1.1, -0.002], [0.122, 0.2, 0.076]), ell('base', [0, 0.945, -0.004], [0.146, 0.09, 0.082]),
  cap('base', [0.022, 1.438, 0.03], [0.185, 1.44, -0.004], 0.012, 0.016), cap('base', [0.2, 1.395, -0.008], [0.283, 1.125, -0.012], 0.034, 0.03), cap('base', [0.283, 1.125, -0.012], [0.342, 0.885, 0.02], 0.031, 0.0205, 0.9),
  cap('base', [0.09, 0.9, 0], [0.102, 0.52, 0.002], 0.074, 0.036), ell('base', [0.103, 0.497, 0.027], [0.026, 0.033, 0.022]), cap('base', [0.103, 0.5, -0.002], [0.103, 0.45, 0], 0.039, 0.036), cap('base', [0.103, 0.45, 0], [0.11, 0.085, -0.014], 0.036, 0.0225), ell('base', [0.114, 0.365, 0.008], [0.027, 0.11, 0.029], 0.02),
  // Hands: palm, thumb and four relaxed fingers.
  ell('hand', [0.35, 0.828, 0.034], [0.0165, 0.052, 0.035], 0.16), cap('hand', [0.341, 0.86, 0.05], [0.337, 0.808, 0.078], 0.013, 0.0105), cap('hand', [0.337, 0.808, 0.078], [0.338, 0.775, 0.084], 0.0105, 0.008),
  ...[[0.06, 0.066], [0.042, 0.078], [0.0245, 0.072], [0.008, 0.055]].flatMap(([z, l]) => [cap('hand', [0.357, 0.792, z], [0.361, 0.792 - l * 0.55, z + 0.004], 0.0098, 0.0088), cap('hand', [0.361, 0.792 - l * 0.55, z + 0.004], [0.35, 0.792 - l * 1.1, z + 0.008], 0.0088, 0.0072)]),
  // Feet: ankle, heel, instep, ball and toes. The sole is cut flat.
  ell('foot', [0.111, 0.086, -0.012], [0.032, 0.02, 0.025]), cap('foot', [0.111, 0.12, -0.022], [0.112, 0.034, -0.03], 0.024, 0.029), cap('foot', [0.112, 0.024, -0.03], [0.124, 0.022, 0.07], 0.027, 0.026), cap('foot', [0.112, 0.074, -0.004], [0.126, 0.026, 0.092], 0.033, 0.02), ell('foot', [0.129, 0.018, 0.09], [0.042, 0.02, 0.042], 0, 0),
  ell('foot', [0.106, 0.014, 0.138], [0.0155, 0.014, 0.027]), ell('foot', [0.127, 0.012, 0.139], [0.0095, 0.0115, 0.022]), ell('foot', [0.143, 0.011, 0.132], [0.0088, 0.011, 0.02]), ell('foot', [0.157, 0.0105, 0.123], [0.0083, 0.0105, 0.018]), ell('foot', [0.169, 0.01, 0.111], [0.0082, 0.01, 0.017]),
  // Neck and back.
  cap('neck', [0.015, 1.447, 0.03], [0.052, 1.602, -0.016], 0.013, 0.012), cap('neck', [0.046, 1.462, -0.012], [0.04, 1.585, -0.016], 0.022, 0.018),
  cap('traps', [0.024, 1.575, -0.045], [0.082, 1.475, -0.034], 0.018, 0.028), cap('traps', [0.085, 1.475, -0.034], [0.18, 1.437, -0.024], 0.028, 0.018), ell('traps', [0.036, 1.41, -0.076], [0.048, 0.1, 0.026], 0.2), cap('traps', [0.026, 1.34, -0.083], [0.006, 1.2, -0.074], 0.024, 0.013),
  ell('upper_back', [0.118, 1.362, -0.066], [0.056, 0.046, 0.027], -0.3), ell('upper_back', [0.146, 1.318, -0.054], [0.042, 0.024, 0.026], 0.45), ell('upper_back', [0.062, 1.292, -0.078], [0.04, 0.062, 0.02], -0.2),
  ell('lats', [0.134, 1.235, -0.036], [0.038, 0.115, 0.054], -0.22), ell('lats', [0.09, 1.145, -0.06], [0.046, 0.1, 0.024], -0.36), cap('lower_back', [0.031, 0.985, -0.066], [0.027, 1.16, -0.072], 0.028, 0.02),
  // Chest: collarbone, breastbone and lower parts, all running to the armpit.
  cap('chest', [0.036, 1.402, 0.048], [0.17, 1.39, 0.026], 0.028, 0.024), ell('chest', [0.082, 1.342, 0.06], [0.076, 0.058, 0.036], 0.1), ell('chest', [0.092, 1.306, 0.06], [0.07, 0.036, 0.034], 0.2), cap('chest', [0.115, 1.335, 0.05], [0.188, 1.362, 0.016], 0.038, 0.024),
  // Abs, then the sides and the small ridges over the ribs.
  ell('abdominals', [0.035, 1.226, 0.068], [0.034, 0.029, 0.018]), ell('abdominals', [0.035, 1.168, 0.066], [0.033, 0.029, 0.0185]), ell('abdominals', [0.034, 1.11, 0.063], [0.032, 0.029, 0.0185]), ell('abdominals', [0.03, 1.015, 0.06], [0.033, 0.074, 0.021], -0.1),
  ell('obliques', [0.1, 1.1, 0.016], [0.035, 0.105, 0.06], 0.02), ell('obliques', [0.108, 1.015, 0.022], [0.037, 0.055, 0.05], -0.1), ell('obliques', [0.082, 1.06, 0.046], [0.028, 0.1, 0.022], 0.1),
  ell('obliques', [0.124, 1.255, 0.03], [0.026, 0.021, 0.042], -0.45), ell('obliques', [0.119, 1.216, 0.034], [0.026, 0.021, 0.042], -0.45), ell('obliques', [0.112, 1.177, 0.036], [0.026, 0.021, 0.042], -0.45),
  // Arms.
  ell('shoulders', [0.2, 1.392, 0.022], [0.039, 0.064, 0.035], 0.42), ell('shoulders', [0.226, 1.376, -0.006], [0.034, 0.078, 0.041], 0.3), ell('shoulders', [0.2, 1.39, -0.036], [0.04, 0.06, 0.031], 0.45), cap('shoulders', [0.236, 1.35, -0.004], [0.252, 1.262, -0.002], 0.028, 0.013),
  ell('biceps', [0.24, 1.235, 0.021], [0.029, 0.09, 0.032], 0.29), cap('biceps', [0.25, 1.2, 0.018], [0.278, 1.125, 0.014], 0.02, 0.012),
  ell('triceps', [0.26, 1.265, -0.032], [0.029, 0.088, 0.031], 0.28), ell('triceps', [0.234, 1.24, -0.036], [0.027, 0.09, 0.029], 0.3), cap('triceps', [0.255, 1.21, -0.034], [0.28, 1.13, -0.03], 0.024, 0.014),
  ell('forearms', [0.3, 1.07, 0.01], [0.028, 0.095, 0.031], 0.2), cap('forearms', [0.28, 1.15, -0.004], [0.3, 1.08, 0.004], 0.014, 0.024), ell('forearms', [0.287, 1.055, -0.01], [0.027, 0.085, 0.03], 0.22), cap('forearms', [0.3, 1.02, 0], [0.336, 0.905, 0.018], 0.03, 0.0195),
  // Hips.
  ell('glutes', [0.076, 0.918, -0.058], [0.075, 0.078, 0.05], -0.2), ell('glutes', [0.09, 0.965, -0.045], [0.062, 0.048, 0.042], -0.3),
  ell('abductors', [0.13, 0.968, -0.004], [0.032, 0.05, 0.05], 0.12), cap('abductors', [0.142, 0.95, 0.014], [0.152, 0.85, -0.008], 0.032, 0.024),
  ell('adductors', [0.045, 0.79, -0.002], [0.034, 0.11, 0.042], 0.1), cap('adductors', [0.036, 0.845, 0.006], [0.07, 0.64, 0.002], 0.036, 0.022),
  // Thighs: the long front muscle, the outer sweep and the teardrop above the knee.
  cap('quadriceps', [0.122, 0.965, 0.036], [0.102, 0.86, 0.046], 0.02, 0.034), ell('quadriceps', [0.1, 0.745, 0.046], [0.036, 0.18, 0.034], 0.03), ell('quadriceps', [0.139, 0.745, 0.014], [0.034, 0.165, 0.045], -0.09), ell('quadriceps', [0.073, 0.592, 0.027], [0.026, 0.056, 0.029], 0.16), ell('quadriceps', [0.126, 0.625, 0.027], [0.023, 0.065, 0.027], -0.14), ell('quadriceps', [0.07, 0.72, 0.03], [0.03, 0.13, 0.032], 0.1),
  ell('hamstrings', [0.074, 0.72, -0.036], [0.034, 0.175, 0.036], 0.05), ell('hamstrings', [0.122, 0.725, -0.034], [0.035, 0.175, 0.037], -0.05), cap('hamstrings', [0.074, 0.62, -0.036], [0.076, 0.5, -0.028], 0.022, 0.011), cap('hamstrings', [0.122, 0.62, -0.032], [0.131, 0.5, -0.022], 0.022, 0.011),
  ell('calves', [0.077, 0.385, -0.024], [0.031, 0.09, 0.036], 0.07), ell('calves', [0.13, 0.397, -0.024], [0.031, 0.083, 0.033], -0.07), cap('calves', [0.107, 0.33, -0.026], [0.111, 0.12, -0.036], 0.035, 0.0115),
];

/** How softly the parts of one muscle melt together. Bigger is smoother. */
const MELT = { base: 0.05, head: 0.024, hand: 0.007, foot: 0.02, traps: 0.05, abdominals: 0.013, obliques: 0.02, chest: 0.03, quadriceps: 0.016, hamstrings: 0.014, calves: 0.016, forearms: 0.02, triceps: 0.018 };
const group = (m) => ({ k: MELT[m] ?? 0.03, parts: shapes.filter((s) => s.m === m) });
const groups = MUSCLES.map(group), obliques = group('obliques'), ends = ['head', 'hand', 'foot'].map(group);

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const part = (g, x, y, z) => { let d = 1; for (const s of g.parts) d = smin(d, s.d(x, y, z), g.k); return d; };
/** Everything that is not a muscle. */
function frame(ax, y, z) {
  let d = part(groups[0], ax, y, z);
  if (y > 1.5) d = smin(d, part(ends[0], ax, y, z), 0.02);
  if (ax > 0.29 && y < 0.95) d = smin(d, part(ends[1], ax, y, z), 0.016);
  if (y < 0.16) d = Math.max(smin(d, part(ends[2], ax, y, z), 0.02), -y);
  return d;
}
function field(x, y, z) {
  const ax = Math.abs(x); let muscle = part(obliques, ax, y, z);
  for (let t = 1; t < groups.length; t++) muscle = smin(muscle, part(groups[t], ax, y, z), 0.008);
  return smin(frame(ax, y, z), muscle, 0.02);
}
/** How far a point is from each muscle. The nearest one owns it, and the frame only shows through real gaps. */
const reach = (x, y, z) => [...groups.map((g, t) => (t ? part(g, Math.abs(x), y, z) : frame(Math.abs(x), y, z) + 0.007)), part(obliques, Math.abs(x), y, z)];
const nearest = (r) => r.indexOf(Math.min(...r));

export function sculpt(skip = true) {
  const nx = Math.ceil(0.49 / H), ny = Math.ceil(1.82 / H), nz = Math.ceil(0.345 / H);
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
  // Cut the triangles exactly where one muscle meets the next, so borders are smooth lines instead of steps.
  const near = verts.map((p) => reach(...p)), tags = near.map(nearest), border = new Set(), cuts = new Map(), cut = [];
  const add = (p, t) => { verts.push(p); tags.push(t); border.add(verts.length - 1); return verts.length - 1; };
  const mid = (a, b, t) => { // the point between a and b where their two muscles are equally near, as a corner of muscle t
    if (a > b) [a, b] = [b, a];
    const key = `${a} ${b} ${t}`; if (cuts.has(key)) return cuts.get(key);
    const [s, u] = [tags[a], tags[b]], from = near[a][s] - near[a][u], to = near[b][s] - near[b][u], w = Math.min(0.95, Math.max(0.05, from / (from - to) || 0.5));
    const id = add(verts[a].map((c, q) => c + (verts[b][q] - c) * w), t); cuts.set(key, id); return id;
  };
  for (let f = 0; f < faces.length; f += 3) {
    let [a, b, c] = faces.slice(f, f + 3);
    if (tags[a] === tags[b] && tags[b] === tags[c]) { cut.push(a, b, c); continue; }
    if (tags[a] !== tags[b] && tags[b] !== tags[c] && tags[a] !== tags[c]) {
      const centre = [0, 1, 2].map((q) => (verts[a][q] + verts[b][q] + verts[c][q]) / 3);
      for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]]) { const t = tags[p], m = add(centre, t); cut.push(p, mid(p, q, t), m, p, m, mid(p, r, t)); }
      continue;
    }
    while (tags[b] !== tags[c]) [a, b, c] = [b, c, a]; // now a is the odd one out
    const t = tags[a], u = tags[b], [p, q, r, s] = [mid(a, b, t), mid(a, c, t), mid(a, b, u), mid(a, c, u)];
    cut.push(a, p, q, r, b, c, r, c, s);
  }
  faces.length = 0; for (const v of cut) faces.push(v);
  const pos = new Int16Array(verts.length * 3), nor = new Int8Array(verts.length * 3), tag = Uint8Array.from(tags, (t) => (t === MUSCLES.length ? MUSCLES.indexOf('abdominals') : t)), shade = new Uint8Array(verts.length);
  verts.forEach(([x, y, z], v) => {
    const e = 0.0015, g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = len(...g) || 1, n = g.map((c) => c / l);
    let dark = 0; for (const s of [0.008, 0.02, 0.05]) dark += Math.max(0, s - field(x + n[0] * s, y + n[1] * s, z + n[2] * s)) / s / 3;
    pos.set([x, y, z].map((c) => Math.round(c * 16000)), v * 3); nor.set(n.map((c) => Math.round(c * 127)), v * 3);
    shade[v] = Math.round(255 * (1 - Math.min(1, dark)) * (border.has(v) ? 0.45 : 1));
  });
  if (verts.length > 65535) throw new Error('too many points');
  const b64 = (a) => Buffer.from(a.buffer).toString('base64');
  return { mesh: { pos: b64(pos), nor: b64(nor), tag: b64(tag), shade: b64(shade), index: b64(new Uint16Array(faces)) }, points: verts.length, triangles: faces.length / 3, tags: MUSCLES.map((m, t) => [m, tag.filter((x) => x === t).length]) };
}
