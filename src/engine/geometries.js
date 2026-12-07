// High-Detail Authentic Staunton 3D Chess Piece & Prop Geometries

function mergeParts(parts) {
  const positions = [];
  const normals = [];
  const indices = [];
  let vertexOffset = 0;

  for (const part of parts) {
    for (let i = 0; i < part.positions.length; i++) {
      positions.push(part.positions[i]);
      normals.push(part.normals[i]);
    }
    for (let i = 0; i < part.indices.length; i++) {
      indices.push(part.indices[i] + vertexOffset);
    }
    vertexOffset += part.positions.length / 3;
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

function createLathe(profile, segments = 44, startAngle = 0, sweepAngle = Math.PI * 2) {
  const positions = [];
  const normals = [];
  const indices = [];

  const profileNormals = [];
  for (let i = 0; i < profile.length; i++) {
    const prev = profile[Math.max(0, i - 1)];
    const next = profile[Math.min(profile.length - 1, i + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    let nr = dy;
    let ny = -dr;
    const len = Math.hypot(nr, ny) || 1;
    profileNormals.push([nr / len, ny / len]);
  }

  for (let s = 0; s <= segments; s++) {
    const theta = startAngle + (s / segments) * sweepAngle;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    for (let i = 0; i < profile.length; i++) {
      const [r, y] = profile[i];
      const [nr, ny] = profileNormals[i];
      positions.push(r * cos, y, r * sin);
      if (r < 1e-4) {
        normals.push(0, ny >= 0 ? 1 : -1, 0);
      } else {
        normals.push(nr * cos, ny, nr * sin);
      }
    }
  }

  const stride = profile.length;
  for (let s = 0; s < segments; s++) {
    for (let i = 0; i < stride - 1; i++) {
      const a = s * stride + i;
      const b = (s + 1) * stride + i;
      const c = (s + 1) * stride + i + 1;
      const d = s * stride + i + 1;
      // Outward-facing CCW winding
      indices.push(a, c, b, a, d, c);
    }
  }

  return { positions, normals, indices };
}

function createSphere(radius, oy = 0, ox = 0, oz = 0, latSeg = 18, lonSeg = 26) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let lat = 0; lat <= latSeg; lat++) {
    const theta = (lat * Math.PI) / latSeg;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let lon = 0; lon <= lonSeg; lon++) {
      const phi = (lon * 2 * Math.PI) / lonSeg;
      const nx = sinT * Math.cos(phi);
      const ny = cosT;
      const nz = sinT * Math.sin(phi);
      positions.push(ox + radius * nx, oy + radius * ny, oz + radius * nz);
      normals.push(nx, ny, nz);
    }
  }

  const row = lonSeg + 1;
  for (let lat = 0; lat < latSeg; lat++) {
    for (let lon = 0; lon < lonSeg; lon++) {
      const a = lat * row + lon;
      const b = a + row;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { positions, normals, indices };
}

function createBox(w, h, d, ox = 0, oy = 0, oz = 0, rotY = 0) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const faces = [
    { n: [0, 0, 1], v: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
    { n: [0, 0, -1], v: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
    { n: [1, 0, 0], v: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
    { n: [-1, 0, 0], v: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] },
    { n: [0, 1, 0], v: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]] },
    { n: [0, -1, 0], v: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]] },
  ];

  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const positions = [];
  const normals = [];
  const indices = [];
  let idx = 0;

  for (const f of faces) {
    const nx = f.n[0] * c + f.n[2] * s;
    const nz = -f.n[0] * s + f.n[2] * c;
    for (const v of f.v) {
      const rx = v[0] * c + v[2] * s;
      const rz = -v[0] * s + v[2] * c;
      positions.push(rx + ox, v[1] + oy, rz + oz);
      normals.push(nx, f.n[1], nz);
    }
    indices.push(idx, idx + 1, idx + 2, idx, idx + 2, idx + 3);
    idx += 4;
  }

  return { positions, normals, indices };
}

// Create a solid annular sector (used for crisp Rook merlons & slotted Bishop mitre)
function createRingSector(rInner, rOuter, yBottom, yTop, startA, endA, segs = 6) {
  const positions = [];
  const normals = [];
  const indices = [];

  const addQuad = (p0, p1, p2, p3, n) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    for (let k = 0; k < 4; k++) normals.push(...n);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let i = 0; i < segs; i++) {
    const a0 = startA + (i / segs) * (endA - startA);
    const a1 = startA + ((i + 1) / segs) * (endA - startA);
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const cm = Math.cos((a0 + a1) * 0.5), sm = Math.sin((a0 + a1) * 0.5);

    const ib0 = [rInner * c0, yBottom, rInner * s0];
    const ob0 = [rOuter * c0, yBottom, rOuter * s0];
    const ot0 = [rOuter * c0, yTop, rOuter * s0];
    const it0 = [rInner * c0, yTop, rInner * s0];

    const ib1 = [rInner * c1, yBottom, rInner * s1];
    const ob1 = [rOuter * c1, yBottom, rOuter * s1];
    const ot1 = [rOuter * c1, yTop, rOuter * s1];
    const it1 = [rInner * c1, yTop, rInner * s1];

    // Outer arc (outward CCW)
    addQuad(ob0, ot0, ot1, ob1, [cm, 0, sm]);
    // Inner arc (inward toward hole CCW)
    addQuad(ib0, ib1, it1, it0, [-cm, 0, -sm]);
    // Top cap (+Y CCW)
    addQuad(it0, it1, ot1, ot0, [0, 1, 0]);
    // Bottom cap (-Y CCW)
    addQuad(ob0, ob1, ib1, ib0, [0, -1, 0]);
  }

  // Start & end side walls (outward CCW)
  const cs = Math.cos(startA), ss = Math.sin(startA);
  addQuad(
    [rInner * cs, yBottom, rInner * ss],
    [rInner * cs, yTop, rInner * ss],
    [rOuter * cs, yTop, rOuter * ss],
    [rOuter * cs, yBottom, rOuter * ss],
    [ss, 0, -cs]
  );

  const ce = Math.cos(endA), se = Math.sin(endA);
  addQuad(
    [rOuter * ce, yBottom, rOuter * se],
    [rOuter * ce, yTop, rOuter * se],
    [rInner * ce, yTop, rInner * se],
    [rInner * ce, yBottom, rInner * se],
    [-se, 0, ce]
  );

  return { positions, normals, indices };
}

function createCone(radius, height, ox = 0, oy = 0, oz = 0, segs = 12) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let s = 0; s <= segs; s++) {
    const a = (s / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const slope = radius / Math.hypot(radius, height);
    const up = height / Math.hypot(radius, height);

    positions.push(ox + ca * radius, oy, oz + sa * radius);
    normals.push(ca * up, slope, sa * up);

    positions.push(ox, oy + height, oz);
    normals.push(ca * up, slope, sa * up);
  }

  for (let s = 0; s < segs; s++) {
    const b0 = s * 2;
    const t0 = b0 + 1;
    const b1 = (s + 1) * 2;
    indices.push(b0, b1, t0);
  }

  return { positions, normals, indices };
}

function createOctahedron(radius, heightScale = 1.25, oy = 0) {
  const top = [0, oy + radius * heightScale, 0];
  const bot = [0, oy - radius * heightScale, 0];
  const ring = [
    [radius, oy, 0],
    [0, oy, radius],
    [-radius, oy, 0],
    [0, oy, -radius],
  ];

  const positions = [];
  const normals = [];
  const indices = [];
  let idx = 0;

  const addTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    positions.push(...a, ...b, ...c);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    indices.push(idx, idx + 1, idx + 2);
    idx += 3;
  };

  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    addTri(top, ring[n], ring[i]);
    addTri(bot, ring[i], ring[n]);
  }
  return { positions, normals, indices };
}

// Smooth lofted 3D horse head/neck/mane for an authentic Staunton Knight
function createSculptedKnightHead(rotY = 0) {
  // Helper to loft cross-sections along a curve: [cx, cy, rx, rz, tilt]
  const loft = (slices, segs = 28) => {
    const positions = [];
    const normals = [];
    const indices = [];
    const cY = Math.cos(rotY);
    const sY = Math.sin(rotY);
    const rotW = (x, y, z) => [x * cY + z * sY, y, -x * sY + z * cY];

    for (let i = 0; i < slices.length; i++) {
      const sl = slices[i];
      const cosT = Math.cos(sl.tilt);
      const sinT = Math.sin(sl.tilt);
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const lx = Math.cos(a) * sl.rx;
        const lz = Math.sin(a) * sl.rz;
        const px = sl.cx + lx * cosT;
        const py = sl.cy - lx * sinT;
        const pz = lz;

        const nx0 = Math.cos(a) * cosT;
        const ny0 = -Math.cos(a) * sinT;
        const nz0 = Math.sin(a);
        const len = Math.hypot(nx0, ny0, nz0) || 1;

        positions.push(...rotW(px, py, pz));
        normals.push(...rotW(nx0 / len, ny0 / len, nz0 / len));
      }
    }

    const stride = segs + 1;
    for (let i = 0; i < slices.length - 1; i++) {
      for (let s = 0; s < segs; s++) {
        const a = i * stride + s;
        const b = (i + 1) * stride + s;
        const c = (i + 1) * stride + s + 1;
        const d = i * stride + s + 1;
        indices.push(a, b, c, a, c, d);
      }
    }
    return { positions, normals, indices };
  };

  // Main muscular neck -> head -> cheek -> tapering muzzle
  const neckAndHead = loft([
    { cx: 0.00, cy: 0.36, rx: 0.31, rz: 0.28, tilt: 0.00 },
    { cx: -0.03, cy: 0.52, rx: 0.27, rz: 0.23, tilt: 0.04 },
    { cx: -0.05, cy: 0.72, rx: 0.25, rz: 0.19, tilt: 0.08 },
    { cx: -0.02, cy: 0.92, rx: 0.24, rz: 0.17, tilt: 0.16 },
    { cx: 0.06, cy: 1.12, rx: 0.23, rz: 0.16, tilt: 0.26 },
    { cx: 0.14, cy: 1.24, rx: 0.25, rz: 0.15, tilt: 0.48 },
    { cx: 0.27, cy: 1.20, rx: 0.18, rz: 0.12, tilt: 0.68 },
    { cx: 0.39, cy: 1.11, rx: 0.13, rz: 0.10, tilt: 0.88 },
    { cx: 0.47, cy: 1.04, rx: 0.10, rz: 0.085, tilt: 1.02 },
    { cx: 0.49, cy: 1.01, rx: 0.03, rz: 0.03, tilt: 1.05 },
  ]);

  // Continuous sculpted arched mane ridge along the back of the neck
  const mane = loft([
    { cx: -0.22, cy: 0.46, rx: 0.09, rz: 0.06, tilt: 0.0 },
    { cx: -0.24, cy: 0.68, rx: 0.11, rz: 0.07, tilt: 0.05 },
    { cx: -0.21, cy: 0.92, rx: 0.12, rz: 0.07, tilt: 0.12 },
    { cx: -0.14, cy: 1.15, rx: 0.11, rz: 0.065, tilt: 0.25 },
    { cx: -0.03, cy: 1.33, rx: 0.09, rz: 0.055, tilt: 0.42 },
    { cx: 0.05, cy: 1.38, rx: 0.04, rz: 0.03, tilt: 0.50 },
  ], 18);

  const cY = Math.cos(rotY);
  const sY = Math.sin(rotY);
  const rotW = (x, y, z) => [x * cY + z * sY, y, -x * sY + z * cY];

  // Swept-back pointed twin ears + sculpted brow & chin
  const earL = rotW(0.01, 1.38, 0.085);
  const earR = rotW(0.01, 1.38, -0.085);
  const brow = rotW(0.11, 1.30, 0);
  const jaw = rotW(0.18, 1.09, 0);

  return mergeParts([
    neckAndHead,
    mane,
    createCone(0.055, 0.21, earL[0], earL[1], earL[2], 12),
    createCone(0.055, 0.21, earR[0], earR[1], earR[2], 12),
    createSphere(0.15, brow[1], brow[0], brow[2], 14, 18),
    createSphere(0.12, jaw[1], jaw[0], jaw[2], 12, 16),
  ]);
}

// Classic Staunton multi-bevel plinth base
function stauntonBase(scaleR = 1.0) {
  return [
    [0.0, 0.0],
    [0.48 * scaleR, 0.0],
    [0.48 * scaleR, 0.07],
    [0.43 * scaleR, 0.11],
    [0.45 * scaleR, 0.16],
    [0.37 * scaleR, 0.23],
    [0.39 * scaleR, 0.27],
    [0.28 * scaleR, 0.35],
  ];
}

export function buildKingGeometry() {
  const body = createLathe([
    ...stauntonBase(1.04),
    [0.23, 0.52],
    [0.19, 0.84],
    [0.18, 1.08],
    [0.32, 1.15],
    [0.32, 1.22],
    [0.23, 1.27],
    [0.29, 1.44],
    [0.35, 1.65],
    [0.31, 1.79],
    [0.18, 1.87],
    [0.0, 1.90],
  ], 44);
  const orb = createSphere(0.085, 1.94, 0, 0, 12, 16);
  const crossV = createBox(0.09, 0.34, 0.08, 0, 2.13, 0, Math.PI / 4);
  const crossH = createBox(0.27, 0.085, 0.08, 0, 2.17, 0, Math.PI / 4);
  return mergeParts([body, orb, crossV, crossH]);
}

export function buildQueenGeometry() {
  const body = createLathe([
    ...stauntonBase(1.0),
    [0.22, 0.52],
    [0.18, 0.82],
    [0.17, 1.05],
    [0.31, 1.12],
    [0.31, 1.19],
    [0.22, 1.24],
    [0.27, 1.40],
    [0.33, 1.58],
    [0.25, 1.60],
    [0.23, 1.70],
    [0.12, 1.78],
    [0.0, 1.80],
  ], 44);

  const parts = [body];
  // 6 cleanly spaced coronet points so each crown tooth reads distinctly
  const crownCount = 6;
  for (let i = 0; i < crownCount; i++) {
    const a = (i / crownCount) * Math.PI * 2;
    const cx = Math.cos(a) * 0.27;
    const cz = Math.sin(a) * 0.27;
    parts.push(createCone(0.055, 0.16, cx, 1.56, cz, 10));
    parts.push(createSphere(0.042, 1.73, cx, cz, 10, 12));
  }
  const finial = createSphere(0.095, 1.88, 0, 0, 12, 16);
  parts.push(finial);
  return mergeParts(parts);
}

export function buildRookGeometry() {
  const body = createLathe([
    ...stauntonBase(0.96),
    [0.26, 0.54],
    [0.23, 0.84],
    [0.22, 1.06],
    [0.32, 1.16],
    [0.33, 1.34],
    [0.21, 1.34],
    [0.21, 1.22],
    [0.0, 1.22],
  ], 40);

  const parts = [body];
  // 5 solid annular-sector battlements with crisp crenels between them
  const merlons = 5;
  const span = (Math.PI * 2) / merlons;
  for (let i = 0; i < merlons; i++) {
    const startA = i * span + 0.08;
    const endA = (i + 1) * span - 0.34;
    parts.push(createRingSector(0.22, 0.33, 1.34, 1.50, startA, endA, 5));
  }
  return mergeParts(parts);
}

export function buildBishopGeometry() {
  const lower = createLathe([
    ...stauntonBase(0.94),
    [0.20, 0.52],
    [0.16, 0.80],
    [0.15, 1.00],
    [0.28, 1.07],
    [0.28, 1.13],
    [0.20, 1.18],
    [0.26, 1.32],
    [0.27, 1.46],
    [0.14, 1.46],
    [0.0, 1.46],
  ], 40);

  // Upper mitre dome with an authentic diagonal cleft cutout facing the camera
  const mitreLeft = createLathe([
    [0.0, 1.42],
    [0.26, 1.42],
    [0.23, 1.56],
    [0.15, 1.69],
    [0.07, 1.77],
    [0.0, 1.79],
  ], 22, Math.PI * 0.42, Math.PI * 1.45);

  const finial = createSphere(0.085, 1.85, 0, 0, 12, 16);
  return mergeParts([lower, mitreLeft, finial]);
}

export function buildKnightGeometry() {
  const base = createLathe([
    ...stauntonBase(0.96),
    [0.28, 0.36],
    [0.0, 0.36],
  ], 40);

  // Angle horse head toward screen-right-front so the sunlit face, snout & ears shine cleanly
  const horse = createSculptedKnightHead(-Math.PI * 0.08);
  return mergeParts([base, horse]);
}

export function buildPawnGeometry() {
  const body = createLathe([
    ...stauntonBase(0.86),
    [0.20, 0.48],
    [0.15, 0.74],
    [0.13, 0.92],
    [0.25, 0.97],
    [0.25, 1.03],
    [0.15, 1.07],
    [0.0, 1.10],
  ], 40);
  const head = createSphere(0.24, 1.30, 0, 0, 18, 26);
  return mergeParts([body, head]);
}

export function buildIdeasBeaconGeometry() {
  // Architectural Staunton-base spire cradling a sharp faceted crystal core
  const pedestal = createLathe([
    ...stauntonBase(0.90),
    [0.20, 0.50],
    [0.16, 0.76],
    [0.27, 0.84],
    [0.27, 0.91],
    [0.18, 0.95],
    [0.0, 0.95],
  ], 40);
  const prism = createOctahedron(0.28, 1.62, 1.34);
  const cap = createSphere(0.065, 1.84, 0, 0, 10, 14);
  return mergeParts([pedestal, prism, cap]);
}

export function buildBooksPropGeometry() {
  // Decorative stack of 3 notebooks/books on a tile
  const b1 = createBox(0.68, 0.11, 0.50, 0.0, 0.055, 0.0, 0.12);
  const b2 = createBox(0.60, 0.10, 0.45, -0.02, 0.16, 0.01, -0.18);
  const b3 = createBox(0.52, 0.085, 0.40, 0.01, 0.25, -0.01, 0.08);
  return mergeParts([b1, b2, b3]);
}

export function buildBunnyGeometry() {
  // Cute 3D white rabbit facing +Z (hops toward the trap door)
  const body = createSphere(0.18, 0.18, 0, -0.03, 12, 16);
  const head = createSphere(0.135, 0.36, 0, 0.12, 12, 16);
  const nose = createSphere(0.04, 0.34, 0, 0.24, 8, 10);
  const tail = createSphere(0.075, 0.15, 0, -0.22, 8, 10);
  const pawL = createBox(0.07, 0.06, 0.14, -0.09, 0.03, 0.12, 0);
  const pawR = createBox(0.07, 0.06, 0.14, 0.09, 0.03, 0.12, 0);
  const earL = createBox(0.048, 0.24, 0.04, -0.055, 0.55, 0.07, 0.12);
  const earR = createBox(0.048, 0.24, 0.04, 0.055, 0.55, 0.07, -0.12);
  return mergeParts([body, head, nose, tail, pawL, pawR, earL, earR]);
}

export function buildTrapLidGeometry(width = 1.06) {
  // Hinged plank lid anchored along x = 0 (extends from x = 0 to x = +width, z in [-width/2, +width/2])
  const plankCount = 4;
  const plankGap = 0.02;
  const plankD = (width - plankGap * (plankCount - 1)) / plankCount;
  const parts = [];
  for (let i = 0; i < plankCount; i++) {
    const pz = -width / 2 + plankD / 2 + i * (plankD + plankGap);
    parts.push(createBox(width, 0.048, plankD, width / 2, 0.024, pz, 0));
  }
  // Cross brace & iron ring pull near the opening edge
  parts.push(createBox(0.10, 0.03, width * 0.86, width * 0.22, 0.058, 0, 0));
  parts.push(createBox(0.10, 0.03, width * 0.86, width * 0.78, 0.058, 0, 0));
  parts.push(createBox(0.14, 0.035, 0.18, width * 0.86, 0.072, 0, 0));
  return mergeParts(parts);
}

export function buildTrapPitGeometry(width = 1.06, depth = 2.6) {
  // Inner walls facing inward into the dark pit so opening the lid reveals deep 3D shadow walls
  const hw = width / 2;
  const positions = [];
  const normals = [];
  const indices = [];

  const addInwardWall = (p0, p1, p2, p3, n) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    for (let k = 0; k < 4; k++) normals.push(...n);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // North wall (-Z), facing +Z
  addInwardWall([-hw, 0, -hw], [hw, 0, -hw], [hw, -depth, -hw], [-hw, -depth, -hw], [0, 0, 1]);
  // South wall (+Z), facing -Z
  addInwardWall([hw, 0, hw], [-hw, 0, hw], [-hw, -depth, hw], [hw, -depth, hw], [0, 0, -1]);
  // West wall (-X), facing +X
  addInwardWall([-hw, 0, hw], [-hw, 0, -hw], [-hw, -depth, -hw], [-hw, -depth, hw], [1, 0, 0]);
  // East wall (+X), facing -X
  addInwardWall([hw, 0, -hw], [hw, 0, hw], [hw, -depth, hw], [hw, -depth, -hw], [-1, 0, 0]);
  // Pit bottom floor at -depth
  addInwardWall([-hw, -depth, hw], [hw, -depth, hw], [hw, -depth, -hw], [-hw, -depth, -hw], [0, 1, 0]);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

export function buildGroundQuadGeometry(size = 90) {
  const h = size;
  return {
    positions: new Float32Array([
      -h, 0, -h,
       h, 0, -h,
       h, 0,  h,
      -h, 0,  h,
    ]),
    normals: new Float32Array([
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
    ]),
    indices: new Uint16Array([0, 2, 1, 0, 3, 2]),
  };
}

export const PIECE_BUILDERS = {
  king: buildKingGeometry,
  queen: buildQueenGeometry,
  rook: buildRookGeometry,
  bishop: buildBishopGeometry,
  knight: buildKnightGeometry,
  pawn: buildPawnGeometry,
  ideas: buildIdeasBeaconGeometry,
  books: buildBooksPropGeometry,
  bunny: buildBunnyGeometry,
  trapLid: buildTrapLidGeometry,
  trapPit: buildTrapPitGeometry,
};
