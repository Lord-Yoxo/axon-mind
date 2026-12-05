// Le cortex : un vrai cerveau fait de poussière. Deux hémisphères séparés par la
// scissure interhémisphérique, lobes frontal, pariétal, occipital et temporal,
// scissure de Sylvius et sillon central, circonvolutions (gyrus et sillons),
// cervelet à fines lamelles et tronc cérébral qui rejoint la moelle.
//
// La forme ne dépend pas du coffre : elle est calculée une seule fois. Ce qui dépend
// du coffre (les régions, une par dossier, et la note « propriétaire » de chaque
// grain) est calculé par cortexRegions().

import { hash01, clamp, smoothstep } from './util.js';

/** Repère du cerveau : longueur 2 (z de -1 à 1, z vers l'avant), y vers le haut, x vers les côtés. */
export const CORTEX = { S: 36, Y: 24.6, Z: 1 };
export const PART = { CEREBRUM: 0, CEREBELLUM: 1, STEM: 2 };
/** Nombre de grains du cortex à la qualité Max (Haute et Rapide en dessinent une partie). */
export const CORTEX_MAX = 170000;
export const CORTEX_QUALITY = { fast: 0.32, high: 0.62, max: 1 };

// ------------------------------------------------------------------ bruit
// Bruit de gradient 3D (Perlin « amélioré »), déterministe.
const P = new Uint8Array(512);
{
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(hash01(i, 4242) * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const fd = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function gr(h, x, y, z) {
  h &= 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}
export function noise3(x, y, z) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  x -= X;
  y -= Y;
  z -= Z;
  const xi = X & 255;
  const yi = Y & 255;
  const zi = Z & 255;
  const u = fd(x);
  const v = fd(y);
  const w = fd(z);
  const A = P[xi] + yi;
  const AA = P[A] + zi;
  const AB = P[A + 1] + zi;
  const B = P[xi + 1] + yi;
  const BA = P[B] + zi;
  const BB = P[B + 1] + zi;
  const x1 = gr(P[AA], x, y, z) + (gr(P[BA], x - 1, y, z) - gr(P[AA], x, y, z)) * u;
  const x2 = gr(P[AB], x, y - 1, z) + (gr(P[BB], x - 1, y - 1, z) - gr(P[AB], x, y - 1, z)) * u;
  const x3 = gr(P[AA + 1], x, y, z - 1) + (gr(P[BA + 1], x - 1, y, z - 1) - gr(P[AA + 1], x, y, z - 1)) * u;
  const x4 = gr(P[AB + 1], x, y - 1, z - 1) + (gr(P[BB + 1], x - 1, y - 1, z - 1) - gr(P[AB + 1], x, y - 1, z - 1)) * u;
  const y1 = x1 + (x2 - x1) * v;
  const y2 = x3 + (x4 - x3) * v;
  return y1 + (y2 - y1) * w;
}

// ------------------------------------------------------------- volumes
/** Distance (approchée) à un ellipsoïde. */
function ell(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = (px - cx) / rx;
  const y = (py - cy) / ry;
  const z = (pz - cz) / rz;
  const k0 = Math.sqrt(x * x + y * y + z * z);
  const x2 = x / rx;
  const y2 = y / ry;
  const z2 = z / rz;
  const k1 = Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}
/** Union douce. */
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
/** Distance d'un point (y, z) au segment [a, b] dans le plan de profil. */
function seg2(py, pz, ay, az, by, bz) {
  const dy = by - ay;
  const dz = bz - az;
  const t = clamp(((py - ay) * dy + (pz - az) * dz) / (dy * dy + dz * dz), 0, 1);
  const ey = py - ay - dy * t;
  const ez = pz - az - dz * t;
  return Math.sqrt(ey * ey + ez * ez);
}

const TC = Math.cos(0.2);
const TS = Math.sin(0.2);
/**
 * Un hémisphère (ax = |x|), sans la scissure interhémisphérique (ajoutée à part pour garder
 * un bord net) : corps, lobes frontal, pariétal, occipital et temporal, scissure de Sylvius.
 */
function hemiraw(ax, y, z) {
  let d = ell(ax, y, z, 0.4, 0.14, -0.04, 0.4, 0.47, 0.93);
  d = smin(d, ell(ax, y, z, 0.37, 0.07, 0.48, 0.37, 0.43, 0.48), 0.14); // frontal
  d = smin(d, ell(ax, y, z, 0.35, 0.3, -0.22, 0.35, 0.33, 0.55), 0.14); // pariétal
  d = smin(d, ell(ax, y, z, 0.3, 0.04, -0.66, 0.3, 0.33, 0.34), 0.12); // occipital
  // Lobe temporal : un ovoïde allongé, incliné (son pôle avant descend).
  const ty = y + 0.3;
  const tz = z - 0.08;
  d = smin(d, ell(ax, ty * TC + tz * TS, -ty * TS + tz * TC, 0.5, 0, 0, 0.27, 0.21, 0.5), 0.1);
  // Scissure de Sylvius : un sillon profond sur la face externe, entre temporal et frontal / pariétal.
  const lat = smoothstep(0.22, 0.52, ax);
  const ds = seg2(y, z, -0.16, 0.44, 0.05, -0.32);
  d += 0.06 * Math.exp(-((ds / 0.038) ** 2)) * lat;
  // Sillon central (de Rolando) : du sommet vers la scissure de Sylvius, un peu penché vers l'avant.
  const dc = seg2(y, z, 0.62, -0.1, 0.02, 0.18);
  d += 0.028 * Math.exp(-((dc / 0.022) ** 2)) * smoothstep(0.05, 0.3, ax);
  return d;
}

// Grille de valeurs pour l'hémisphère (bien plus rapide à interroger que les ellipsoïdes).
const GRID = { x0: 0, x1: 0.86, y0: -0.64, y1: 0.7, z0: -1.06, z1: 1.04, h: 0.02 };
let gridData = null;
function buildGrid() {
  const g = GRID;
  const nx = Math.round((g.x1 - g.x0) / g.h) + 1;
  const ny = Math.round((g.y1 - g.y0) / g.h) + 1;
  const nz = Math.round((g.z1 - g.z0) / g.h) + 1;
  const a = new Float32Array(nx * ny * nz);
  let o = 0;
  for (let k = 0; k < nz; k++) {
    const z = g.z0 + k * g.h;
    for (let j = 0; j < ny; j++) {
      const y = g.y0 + j * g.h;
      for (let i = 0; i < nx; i++) a[o++] = hemiraw(g.x0 + i * g.h, y, z);
    }
  }
  gridData = { a, nx, ny, nz };
}
/** Hémisphère lu dans la grille (interpolation trilinéaire). */
function hemiGrid(ax, y, z) {
  const g = GRID;
  const { a, nx, ny, nz } = gridData;
  const fx = (ax - g.x0) / g.h;
  const fy = (y - g.y0) / g.h;
  const fz = (z - g.z0) / g.h;
  if (fx < 0 || fy < 0 || fz < 0 || fx >= nx - 1 || fy >= ny - 1 || fz >= nz - 1) return hemiraw(ax, y, z);
  const i = fx | 0;
  const j = fy | 0;
  const k = fz | 0;
  const u = fx - i;
  const v = fy - j;
  const w = fz - k;
  const sx = 1;
  const sy = nx;
  const sz = nx * ny;
  const o = i + j * sy + k * sz;
  const c00 = a[o] + (a[o + sx] - a[o]) * u;
  const c10 = a[o + sy] + (a[o + sy + sx] - a[o + sy]) * u;
  const c01 = a[o + sz] + (a[o + sz + sx] - a[o + sz]) * u;
  const c11 = a[o + sz + sy] + (a[o + sz + sy + sx] - a[o + sz + sy]) * u;
  const c0 = c00 + (c10 - c00) * v;
  const c1 = c01 + (c11 - c01) * v;
  return c0 + (c1 - c0) * w;
}
/** Le cerveau (les deux hémisphères), scissure interhémisphérique comprise. */
function cerebrum(x, y, z) {
  const ax = Math.abs(x);
  return Math.max(hemiGrid(ax, y, z), 0.024 - ax);
}
/** Cervelet : deux lobes et le vermis, sous les lobes occipitaux. */
function cerebellum(x, y, z) {
  const ax = Math.abs(x);
  let d = ell(ax, y, z, 0.25, -0.44, -0.6, 0.28, 0.19, 0.27);
  d = smin(d, ell(ax, y, z, 0, -0.43, -0.6, 0.13, 0.17, 0.25), 0.08);
  return d;
}
/**
 * Tronc cérébral, d'après l'anatomie : les deux pédoncules cérébraux sortent du dessous du cerveau,
 * le pont (protubérance) bombe vers l'avant, puis le bulbe s'affine (sillon médian, deux olives) et
 * se prolonge dans la moelle. L'axe s'incline doucement vers l'arrière, devant le cervelet.
 */
const STEM_AXIS = [
  [-0.04, -0.07],
  [-0.3, -0.12],
  [-0.46, -0.15],
  [-0.62, -0.19],
  [-1.0, -0.29],
  [-1.42, -0.33],
];
/** Position avant-arrière (z) de l'axe du tronc à la hauteur y. */
function stemAxisZ(y) {
  const A = STEM_AXIS;
  if (y >= A[0][0]) return A[0][1];
  for (let k = 1; k < A.length; k++) {
    if (y >= A[k][0]) {
      const t = (y - A[k - 1][0]) / (A[k][0] - A[k - 1][0]);
      return A[k - 1][1] + (A[k][1] - A[k - 1][1]) * t;
    }
  }
  return A[A.length - 1][1];
}
/** Capsule de rayon variable (ra en a, rb en b). */
function cap(x, y, z, a, b, ra, rb) {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const t = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t) - (ra + (rb - ra) * t);
}
function stem(x, y, z) {
  const ax = Math.abs(x);
  // Mésencéphale : deux pédoncules qui divergent en montant vers le cerveau.
  let d = cap(ax, y, z, [0.085, -0.02, -0.03], [0.04, -0.33, -0.12], 0.06, 0.07);
  // Pont : un gros renflement arrondi, bombé vers l'avant.
  d = smin(d, ell(x, y, z, 0, -0.46, -0.1, 0.165, 0.125, 0.12), 0.07);
  // Bulbe : s'affine en descendant, puis devient la moelle.
  d = smin(d, cap(x, y, z, [0, -0.56, -0.18], [0, -1.0, -0.29], 0.1, 0.072), 0.06);
  d = smin(d, cap(x, y, z, [0, -1.0, -0.29], [0, -1.42, -0.33], 0.072, 0.062), 0.04);
  // Olives : deux petits reliefs ovales sur les côtés du bulbe.
  d = smin(d, ell(ax, y, z, 0.07, -0.7, -0.16, 0.036, 0.078, 0.042), 0.025);
  // Sillon médian antérieur (devant, au milieu du bulbe) et entre les pédoncules.
  const front = smoothstep(-0.01, 0.06, z - stemAxisZ(y));
  d += 0.016 * Math.exp(-((x / 0.016) ** 2)) * front * smoothstep(-0.5, -0.6, y);
  d += 0.03 * Math.exp(-((x / 0.03) ** 2)) * smoothstep(-0.3, -0.12, y);
  return d;
}

const PARTS = [
  { f: cerebrum, box: [-0.86, -0.64, -1.06, 0.86, 0.7, 1.04], share: 0.815 },
  { f: cerebellum, box: [-0.56, -0.68, -0.92, 0.56, -0.2, -0.28], share: 0.1 },
  // Le tronc : plus de grains qu'avant (il était trop clairsemé pour se voir).
  { f: stem, box: [-0.24, -1.48, -0.45, 0.24, 0.04, 0.12], share: 0.085 },
];

// ------------------------------------------------------- échantillonnage
let geoCache = null;
// Régions déjà calculées, par modèle (un redimensionnement ou un retour sur la forme Cerveau ne recalcule rien).
const regCache = new WeakMap();

/** La forme a été calculée ailleurs (fil de calcul séparé) : on la garde telle quelle. */
export function setCortexGeometry(geo) {
  if (!geoCache && geo && geo.n === CORTEX_MAX) geoCache = geo;
}
export const hasCortexGeometry = () => !!geoCache;
/** Régions calculées ailleurs pour ce modèle. */
export function setCortexRegions(model, r) {
  if (model && r) regCache.set(model, r);
}
export const hasCortexRegions = (model) => regCache.has(model);

/**
 * La forme du cortex, calculée une fois : positions (monde), normales, relief (0 = fond
 * d'un sillon, 1 = crête d'une circonvolution), partie (cerveau, cervelet, tronc).
 * L'ordre des grains est mélangé : tout début de liste reste représentatif (qualité, curseur Poussière).
 */
export function cortexGeometry() {
  if (geoCache) return geoCache;
  if (!gridData) buildGrid();
  const n = CORTEX_MAX;
  const pos = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  const shade = new Float32Array(n);
  const part = new Uint8Array(n);
  const local = new Float32Array(n * 3); // repère du cerveau, pour les régions
  const cdf = [];
  let acc = 0;
  for (const p of PARTS) cdf.push((acc += p.share));
  const tries = [0, 0, 0];
  const { S, Y, Z } = CORTEX;
  const e = 0.002;
  for (let i = 0; i < n; i++) {
    const r = hash01(i, 7001) * acc;
    const pi = r < cdf[0] ? 0 : r < cdf[1] ? 1 : 2;
    const { f, box } = PARTS[pi];
    let x = 0;
    let y = 0;
    let z = 0;
    let gx = 0;
    let gy = 1;
    let gz = 0;
    let ok = false;
    for (let guard = 0; guard < 400 && !ok; guard++) {
      const k = tries[pi]++;
      const salt = 7100 + pi * 10;
      x = box[0] + (box[3] - box[0]) * hash01(k, salt);
      y = box[1] + (box[4] - box[1]) * hash01(k, salt + 1);
      z = box[2] + (box[5] - box[2]) * hash01(k, salt + 2);
      let d = f(x, y, z);
      if (Math.abs(d) > 0.05) continue;
      // Deux pas de Newton vers la surface.
      for (let it = 0; it < 3; it++) {
        gx = (f(x + e, y, z) - d) / e;
        gy = (f(x, y + e, z) - d) / e;
        gz = (f(x, y, z + e) - d) / e;
        const g2 = gx * gx + gy * gy + gz * gz || 1;
        x -= (d * gx) / g2;
        y -= (d * gy) / g2;
        z -= (d * gz) / g2;
        d = f(x, y, z);
      }
      if (Math.abs(d) > 0.003) continue;
      // Les parties ne se traversent pas : on retire ce qui est caché dans une autre.
      if (pi !== 0 && cerebrum(x, y, z) < -0.004) continue;
      if (pi !== 1 && cerebellum(x, y, z) < -0.004) continue;
      if (pi === 2 && y > -0.12 && Math.abs(x) < 0.03) continue;
      // Face interne des hémisphères (contre la scissure) : cachée par l'autre hémisphère, on en garde peu.
      if (pi === 0 && hash01(k, salt + 5) < 0.85 * smoothstep(0.1, 0.035, Math.abs(x))) continue;
      ok = true;
    }
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    let nx = gx / gl;
    let ny = gy / gl;
    let nz = gz / gl;
    if (!ok) {
      // Rare : on retombe sur un point déjà trouvé (évite un grain perdu au centre).
      const j = Math.max(0, i - 1 - Math.floor(hash01(i, 7003) * Math.min(i, 50)));
      x = local[j * 3];
      y = local[j * 3 + 1];
      z = local[j * 3 + 2];
      nx = nrm[j * 3];
      ny = nrm[j * 3 + 1];
      nz = nrm[j * 3 + 2];
    }
    // Relief : circonvolutions (cerveau), lamelles (cervelet), stries (tronc).
    let sh = 1;
    let push = 0;
    if (pi === 0) {
      // Sillons : la ligne de niveau zéro d'un bruit « tordu » dessine des méandres, comme des gyrus.
      const wx = x + 0.13 * noise3(x * 2.3 + 1.7, y * 2.3 + 9.2, z * 2.3 + 3.1);
      const wy = y + 0.13 * noise3(x * 2.3 + 7.4, y * 2.3 + 2.8, z * 2.3 + 5.5);
      const wz = z + 0.13 * noise3(x * 2.3 + 4.1, y * 2.3 + 6.6, z * 2.3 + 8.9);
      // Les gyrus temporaux et frontaux courent d'avant en arrière : bruit étiré le long de z en bas.
      const low = smoothstep(0.1, -0.35, y);
      const F = 5.2;
      const v = noise3(wx * F, wy * F * (1 + 0.6 * low), wz * F * (1 - 0.45 * low)) + 0.38 * noise3(wx * F * 2.2 + 3.3, wy * F * 2.2, wz * F * 2.2);
      const groove = Math.exp(-((v / 0.1) ** 2));
      // Face interne (contre la scissure) : moins de relief, plus sombre (cachée par l'autre hémisphère).
      const medial = smoothstep(0.09, 0.03, Math.abs(x));
      sh = (1 - 0.86 * groove) * (1 - 0.82 * medial);
      push = 0.012 * (1 - groove) - 0.034 * groove;
      // Grandes scissures : plus sombres.
      const ds = seg2(y, z, -0.16, 0.44, 0.05, -0.32);
      sh *= 1 - 0.75 * Math.exp(-((ds / 0.03) ** 2)) * smoothstep(0.3, 0.55, Math.abs(x));
    } else if (pi === 1) {
      // Lamelles du cervelet : de fines stries presque horizontales, qui s'incurvent vers l'arrière.
      const v = y + 0.3 * (z + 0.58) * (z + 0.58) + 0.1 * x * x;
      const s = Math.sin(v * 235 + 2.2 * noise3(x * 5, y * 5, z * 5));
      const groove = smoothstep(0.55, 1, -s);
      // Quelques fissures plus profondes séparent les lobules (le bord n'est plus un ovale lisse).
      const big = smoothstep(0.82, 1, -Math.sin(v * 41 + 1.3 + 0.8 * noise3(x * 3 + 5, y * 3, z * 3)));
      sh = (0.95 - 0.8 * groove) * (1 - 0.55 * big);
      push = 0.006 * (1 - groove) - 0.02 * groove - 0.03 * big;
    } else {
      // Tronc : fibres en travers sur le pont, faisceaux en long ailleurs, sillon médian sombre,
      // et il se fond dans la moelle en bas.
      const pons = Math.exp(-(((y + 0.46) / 0.11) ** 2)) * smoothstep(-0.06, 0.02, z - stemAxisZ(y));
      const tr = 0.5 + 0.5 * Math.sin(y * 230 + 1.6 * noise3(x * 7 + 3, y * 7, z * 7));
      const lon = 0.5 + 0.5 * Math.sin(Math.atan2(x, z - stemAxisZ(y)) * 10 + 1.4 * noise3(x * 5, y * 5 + 2, z * 5));
      const front = smoothstep(-0.01, 0.06, z - stemAxisZ(y));
      const fis = Math.exp(-((x / 0.014) ** 2)) * front * smoothstep(-0.5, -0.6, y);
      sh = 0.92 - 0.42 * pons * (1 - tr) - 0.26 * (1 - pons) * (1 - lon) - 0.55 * fis;
      sh *= 0.25 + 0.75 * smoothstep(-1.44, -1.02, y);
      push = -0.006 * pons * (1 - tr) - 0.006 * fis;
    }
    x += nx * push;
    y += ny * push;
    z += nz * push;
    local[i * 3] = x;
    local[i * 3 + 1] = y;
    local[i * 3 + 2] = z;
    pos[i * 3] = x * S;
    pos[i * 3 + 1] = y * S + Y;
    pos[i * 3 + 2] = z * S + Z;
    nrm[i * 3] = nx;
    nrm[i * 3 + 1] = ny;
    nrm[i * 3 + 2] = nz;
    shade[i] = clamp(sh, 0.05, 1);
    part[i] = pi;
  }
  geoCache = { n, pos, nrm, shade, part, local };
  return geoCache;
}

/** Point du monde → repère du cerveau. */
export function toLocal(p) {
  return [p[0] / CORTEX.S, (p[1] - CORTEX.Y) / CORTEX.S, (p[2] - CORTEX.Z) / CORTEX.S];
}
export function toWorld(x, y, z) {
  return [x * CORTEX.S, y * CORTEX.S + CORTEX.Y, z * CORTEX.S + CORTEX.Z];
}

// ------------------------------------------------------------- régions
/**
 * Une région du cortex par dossier (aire en fonction du nombre de notes), les notes posées
 * sur les crêtes de leur région, et pour chaque grain la note la plus proche de sa région
 * (sa couleur suit celle de la note : dossier, date, liens…).
 */
export function cortexRegions(model) {
  const hit = regCache.get(model);
  if (hit) return hit;
  const r = computeRegions(model);
  regCache.set(model, r);
  return r;
}

function computeRegions(model) {
  const geo = cortexGeometry();
  const { n, local, nrm, shade, part } = geo;
  const { notes, groups } = model;
  const N = notes.length;
  const G = groups.length;
  const region = new Int16Array(n).fill(-1);
  const owner = new Int32Array(n).fill(-1);
  const notePos = new Float32Array(N * 3);
  const noteNrm = new Float32Array(N * 3);
  const anchors = new Array(G).fill(null);
  const subs = new Array(G).fill(null);
  if (!N || !G) return { region, owner, notePos, noteNrm, anchors, subs };

  // Hémisphères : chaque dossier va dans un seul hémisphère (le plus léger reçoit le suivant).
  const weight = groups.map((g) => Math.pow(g.notes.length, 0.72));
  const hemi = [
    { s: -1, w: 0, groups: [] },
    { s: 1, w: 0, groups: [] },
  ];
  const bySize = [...groups].sort((a, b) => b.notes.length - a.notes.length || a.idx - b.idx);
  if (G === 1) {
    hemi[0].groups.push(bySize[0]);
    hemi[0].both = true;
  } else {
    for (const g of bySize) {
      const h = hemi[0].w <= hemi[1].w ? hemi[0] : hemi[1];
      h.groups.push(g);
      h.w += weight[g.idx];
    }
  }
  const sideOf = (i) => (hemi[0].both ? 0 : local[i * 3] < 0 ? 0 : 1);

  // Échantillon pour placer les régions (cerveau et cervelet).
  const sample = [];
  for (let i = 0; i < n && sample.length < 9000; i += 7) if (part[i] !== PART.STEM) sample.push(i);
  const d2 = (i, s) => {
    const dx = local[i * 3] - s[0];
    const dy = local[i * 3 + 1] - s[1];
    const dz = local[i * 3 + 2] - s[2];
    return dx * dx + dy * dy + dz * dz;
  };

  for (const h of hemi) {
    const K = h.groups.length;
    if (!K) continue;
    const pts = sample.filter((i) => sideOf(i) === hemi.indexOf(h));
    if (!pts.length) continue;
    // Germes : points les plus éloignés les uns des autres, en partant du pôle frontal.
    const seeds = [];
    let first = pts[0];
    let bestZ = -Infinity;
    for (const i of pts) {
      const sc = local[i * 3 + 2] + 0.3 * local[i * 3 + 1];
      if (sc > bestZ) {
        bestZ = sc;
        first = i;
      }
    }
    seeds.push([local[first * 3], local[first * 3 + 1], local[first * 3 + 2]]);
    const md = new Float32Array(pts.length).fill(Infinity);
    while (seeds.length < K) {
      const s = seeds[seeds.length - 1];
      let far = 0;
      let farD = -1;
      pts.forEach((i, k) => {
        md[k] = Math.min(md[k], d2(i, s));
        if (md[k] > farD) {
          farD = md[k];
          far = i;
        }
      });
      seeds.push([local[far * 3], local[far * 3 + 1], local[far * 3 + 2]]);
    }
    // Les plus gros dossiers prennent les germes du haut et de l'avant (les grands lobes).
    const order = seeds.map((s, k) => [s[1] * 0.6 + s[2] * 0.4 + 0.2 * Math.abs(s[0]), k]).sort((a, b) => b[0] - a[0]);
    const gs = h.groups; // déjà triés du plus gros au plus petit
    const seedOf = new Array(K);
    order.forEach(([, k], r) => (seedOf[r] = seeds[k]));
    const tw = gs.map((g) => weight[g.idx]);
    const tsum = tw.reduce((a, b) => a + b, 0);
    const target = tw.map((w) => Math.max(w / tsum, 0.012));
    const W = new Float64Array(K);
    const asg = new Int32Array(pts.length);
    const assign = () => {
      const cnt = new Float64Array(K);
      pts.forEach((i, k) => {
        let best = 0;
        let bd = Infinity;
        for (let r = 0; r < K; r++) {
          const v = d2(i, seedOf[r]) - W[r];
          if (v < bd) {
            bd = v;
            best = r;
          }
        }
        asg[k] = best;
        cnt[best]++;
      });
      return cnt;
    };
    // Diagramme de puissance à aires imposées, puis recentrage des germes (Lloyd), trois fois.
    for (let round = 0; round < 4; round++) {
      for (let it = 0; it < 28; it++) {
        const cnt = assign();
        for (let r = 0; r < K; r++) W[r] += 0.12 * (target[r] - cnt[r] / pts.length);
      }
      if (round === 3) break;
      const sum = seedOf.map(() => [0, 0, 0, 0]);
      pts.forEach((i, k) => {
        const s = sum[asg[k]];
        s[0] += local[i * 3];
        s[1] += local[i * 3 + 1];
        s[2] += local[i * 3 + 2];
        s[3]++;
      });
      sum.forEach((s, r) => {
        if (s[3]) seedOf[r] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
      });
    }
    h.seeds = seedOf;
    h.W = W;
  }

  // Région de chaque grain du cerveau et du cervelet.
  const regionPts = groups.map(() => []);
  for (let i = 0; i < n; i++) {
    if (part[i] === PART.STEM) continue;
    const h = hemi[sideOf(i)];
    if (!h.seeds) continue;
    let best = 0;
    let bd = Infinity;
    for (let r = 0; r < h.seeds.length; r++) {
      const v = d2(i, h.seeds[r]) - h.W[r];
      if (v < bd) {
        bd = v;
        best = r;
      }
    }
    const gi = h.groups[best].idx;
    region[i] = gi;
    regionPts[gi].push(i);
  }

  // Notes : sur les crêtes de leur région (meilleur candidat parmi quelques-uns, pour bien les espacer).
  const cell = 0.05;
  const keyOf = (x, y, z) => ((Math.floor(x / cell) + 64) * 256 + (Math.floor(y / cell) + 64)) * 256 + (Math.floor(z / cell) + 64);
  for (const g of groups) {
    let cand = regionPts[g.idx].filter((i) => part[i] === PART.CEREBRUM && shade[i] > 0.55);
    if (cand.length < g.notes.length) cand = regionPts[g.idx].filter((i) => part[i] === PART.CEREBRUM);
    if (!cand.length) cand = regionPts[g.idx];
    if (!cand.length) cand = sample;
    const grid = new Map();
    const placed = [];
    // Sous-dossiers : chacun a son coin de la région (on peut y plonger à son tour).
    const sp = subPartition(g, notes, cand, local);
    subs[g.idx] = sp ? sp.subs : null;
    g.notes.forEach((ni, k) => {
      const seed = notes[ni].seed;
      const pool = sp ? sp.cand[sp.subOf.get(ni)] : cand;
      let best = pool[Math.floor(hash01(seed, 7201) * pool.length)];
      let bestD = -1;
      const tries = placed.length ? 7 : 1;
      for (let t = 0; t < tries; t++) {
        const c = pool[Math.floor(hash01(seed, 7202 + t) * pool.length)];
        const x = local[c * 3];
        const y = local[c * 3 + 1];
        const z = local[c * 3 + 2];
        let md = Infinity;
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const cz = Math.floor(z / cell);
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (let e2 = -1; e2 <= 1; e2++) {
              const list = grid.get(((cx + a + 64) * 256 + (cy + b + 64)) * 256 + (cz + e2 + 64));
              if (!list) continue;
              for (const q of list) {
                const dd = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2;
                if (dd < md) md = dd;
              }
            }
        if (md > bestD) {
          bestD = md;
          best = c;
        }
      }
      const p = [local[best * 3], local[best * 3 + 1], local[best * 3 + 2]];
      placed.push(p);
      const key = keyOf(p[0], p[1], p[2]);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
      // Un peu au-dessus de la surface, avec un léger écart pour que les étoiles ne soient pas alignées.
      const lift = 0.012 + 0.012 * hash01(seed, 7210);
      const w = toWorld(p[0] + nrm[best * 3] * lift, p[1] + nrm[best * 3 + 1] * lift, p[2] + nrm[best * 3 + 2] * lift);
      notePos.set(w, ni * 3);
      noteNrm.set([nrm[best * 3], nrm[best * 3 + 1], nrm[best * 3 + 2]], ni * 3);
    });
  }

  // Note « propriétaire » de chaque grain : la plus proche dans sa région.
  const pos = geo.pos;
  for (const g of groups) {
    const list = regionPts[g.idx];
    const gn = g.notes;
    const M = gn.length;
    const nx = new Float32Array(M);
    const ny = new Float32Array(M);
    const nz = new Float32Array(M);
    gn.forEach((ni, k) => {
      nx[k] = notePos[ni * 3];
      ny[k] = notePos[ni * 3 + 1];
      nz[k] = notePos[ni * 3 + 2];
    });
    if (M <= 160) {
      // Peu de notes : on les compare toutes.
      for (const i of list) {
        const x = pos[i * 3];
        const y = pos[i * 3 + 1];
        const z = pos[i * 3 + 2];
        let best = 0;
        let bd = Infinity;
        for (let k = 0; k < M; k++) {
          const dd = (nx[k] - x) * (nx[k] - x) + (ny[k] - y) * (ny[k] - y) + (nz[k] - z) * (nz[k] - z);
          if (dd < bd) {
            bd = dd;
            best = k;
          }
        }
        owner[i] = gn[best];
      }
      continue;
    }
    // Beaucoup de notes : une grille propre au dossier (environ deux notes par case).
    let x0 = Infinity;
    let y0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let z1 = -Infinity;
    for (let k = 0; k < M; k++) {
      x0 = Math.min(x0, nx[k]);
      y0 = Math.min(y0, ny[k]);
      z0 = Math.min(z0, nz[k]);
      x1 = Math.max(x1, nx[k]);
      y1 = Math.max(y1, ny[k]);
      z1 = Math.max(z1, nz[k]);
    }
    const ext = Math.max(x1 - x0, y1 - y0, z1 - z0, 1);
    const cs = Math.max(0.5, ext * Math.sqrt(2 / M));
    const gx = Math.floor((x1 - x0) / cs) + 1;
    const gy = Math.floor((y1 - y0) / cs) + 1;
    const gz = Math.floor((z1 - z0) / cs) + 1;
    const cells = new Map();
    for (let k = 0; k < M; k++) {
      const key = (Math.floor((nx[k] - x0) / cs) * gy + Math.floor((ny[k] - y0) / cs)) * gz + Math.floor((nz[k] - z0) / cs);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(k);
    }
    for (const i of list) {
      const x = pos[i * 3];
      const y = pos[i * 3 + 1];
      const z = pos[i * 3 + 2];
      const cx = clamp(Math.floor((x - x0) / cs), 0, gx - 1);
      const cy = clamp(Math.floor((y - y0) / cs), 0, gy - 1);
      const cz = clamp(Math.floor((z - z0) / cs), 0, gz - 1);
      let best = -1;
      let bd = Infinity;
      let found = -1;
      for (let rad = 0; rad <= Math.max(gx, gy, gz); rad++) {
        // Une couronne de plus après la première trouvaille suffit.
        if (found >= 0 && rad > found + 1) break;
        for (let a = cx - rad; a <= cx + rad; a++) {
          if (a < 0 || a >= gx) continue;
          for (let b = cy - rad; b <= cy + rad; b++) {
            if (b < 0 || b >= gy) continue;
            for (let c = cz - rad; c <= cz + rad; c++) {
              if (c < 0 || c >= gz) continue;
              if (Math.max(Math.abs(a - cx), Math.abs(b - cy), Math.abs(c - cz)) !== rad) continue;
              const ks = cells.get((a * gy + b) * gz + c);
              if (!ks) continue;
              for (const k of ks) {
                const dd = (nx[k] - x) * (nx[k] - x) + (ny[k] - y) * (ny[k] - y) + (nz[k] - z) * (nz[k] - z);
                if (dd < bd) {
                  bd = dd;
                  best = k;
                }
              }
            }
          }
        }
        if (best >= 0 && found < 0) found = rad;
      }
      owner[i] = gn[Math.max(0, best)];
    }
  }
  // Tronc cérébral : les notes les plus récentes (il prolonge la moelle, rangée dans le temps).
  const order = model.timeOrder || notes.map((nn) => nn.i);
  const recent = Math.min(N, 80);
  for (let i = 0; i < n; i++) if (region[i] < 0) owner[i] = order[N - 1 - Math.floor(hash01(i, 7301) * recent)];

  // Repères de chaque région : centre (sur la surface), normale, rayon (pour la plongée).
  for (const g of groups) {
    const list = regionPts[g.idx];
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let cnt = 0;
    if (list.length) {
      // Le centre sur le cerveau si possible (une région peut aussi être toute entière sur le cervelet).
      for (const onlyCerebrum of [true, false]) {
        for (let k = 0; k < list.length; k += 3) {
          const i = list[k];
          if (onlyCerebrum && part[i] !== PART.CEREBRUM) continue;
          sx += pos[i * 3];
          sy += pos[i * 3 + 1];
          sz += pos[i * 3 + 2];
          cnt++;
        }
        if (cnt) break;
      }
    } else {
      for (const ni of g.notes) {
        sx += notePos[ni * 3];
        sy += notePos[ni * 3 + 1];
        sz += notePos[ni * 3 + 2];
        cnt++;
      }
    }
    if (!cnt) continue;
    const c = [sx / cnt, sy / cnt, sz / cnt];
    // Point de la région le plus proche du centre : la surface, et sa normale.
    let bi = -1;
    let bd = Infinity;
    for (const i of list) {
      const dd = (pos[i * 3] - c[0]) ** 2 + (pos[i * 3 + 1] - c[1]) ** 2 + (pos[i * 3 + 2] - c[2]) ** 2;
      if (dd < bd) {
        bd = dd;
        bi = i;
      }
    }
    let p = c;
    let nn = [0, 0, 1];
    if (bi >= 0) {
      p = [pos[bi * 3], pos[bi * 3 + 1], pos[bi * 3 + 2]];
      nn = [nrm[bi * 3], nrm[bi * 3 + 1], nrm[bi * 3 + 2]];
    }
    // Normale moyenne des notes (plus stable que celle d'un seul grain).
    let ax = 0;
    let ay = 0;
    let az = 0;
    let rad = 0;
    for (const ni of g.notes) {
      ax += noteNrm[ni * 3];
      ay += noteNrm[ni * 3 + 1];
      az += noteNrm[ni * 3 + 2];
    }
    const al = Math.hypot(ax, ay, az);
    if (al > 0.3 * g.notes.length) nn = [ax / al, ay / al, az / al];
    // Centre des notes et rayon qui en contient la plupart : la caméra de la plongée vise ce centre.
    const nc = [0, 0, 0];
    for (const ni of g.notes) for (let j = 0; j < 3; j++) nc[j] += notePos[ni * 3 + j] / g.notes.length;
    const dists = g.notes.map((ni) => Math.hypot(notePos[ni * 3] - nc[0], notePos[ni * 3 + 1] - nc[1], notePos[ni * 3 + 2] - nc[2])).sort((a, b) => a - b);
    rad = dists[Math.min(dists.length - 1, Math.floor(dists.length * 0.9))] || 6;
    const inner = toWorld(...toLocal(p).map((v, k) => v * 0.55 + [0, -0.05, -0.05][k] * 0.45));
    anchors[g.idx] = { p, n: nn, inner, c: nc, radius: Math.max(6, rad) };
  }
  // Repères des sous-dossiers : centre et normale de leurs notes, rayon (pour la plongée).
  for (const list of subs) {
    if (!list) continue;
    for (const sb of list) {
      const M = sb.notes.length;
      const c = [0, 0, 0];
      const nm = [0, 0, 0];
      for (const ni of sb.notes)
        for (let j = 0; j < 3; j++) {
          c[j] += notePos[ni * 3 + j] / M;
          nm[j] += noteNrm[ni * 3 + j];
        }
      const l = Math.hypot(nm[0], nm[1], nm[2]) || 1;
      const ds = sb.notes.map((ni) => Math.hypot(notePos[ni * 3] - c[0], notePos[ni * 3 + 1] - c[1], notePos[ni * 3 + 2] - c[2])).sort((a, b) => a - b);
      sb.c = c;
      sb.n = nm.map((v) => v / l);
      sb.radius = Math.max(4, ds[Math.min(M - 1, Math.floor(M * 0.9))] || 4);
    }
  }
  return { region, owner, notePos, noteNrm, anchors, subs };
}

/**
 * Découpe la zone des notes d'un dossier en coins, un par sous-dossier (aire selon le nombre de
 * notes) : diagramme de puissance sur un échantillon, puis chaque point candidat va au coin le plus proche.
 * Rien à découper (un seul sous-dossier, ou trop peu de place) : null.
 */
function subPartition(g, notes, cand, local) {
  const byKey = new Map();
  for (const ni of g.notes) {
    const k = notes[ni].sub || '/';
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(ni);
  }
  const K = byKey.size;
  if (K < 2 || cand.length < 12 * K) return null;
  const subs = [...byKey.entries()]
    .map(([key, list]) => ({ key, notes: list }))
    .sort((a, b) => b.notes.length - a.notes.length || (a.key < b.key ? -1 : 1));
  const step = Math.max(1, Math.floor(cand.length / 2500));
  const smp = [];
  for (let k = 0; k < cand.length; k += step) smp.push(cand[k]);
  const P = (i) => [local[i * 3], local[i * 3 + 1], local[i * 3 + 2]];
  const d2 = (i, s) => (local[i * 3] - s[0]) ** 2 + (local[i * 3 + 1] - s[1]) ** 2 + (local[i * 3 + 2] - s[2]) ** 2;
  // Germes éloignés les uns des autres ; le plus gros sous-dossier part d'un bord de la région.
  const seeds = [P(smp[Math.floor(hash01(g.idx, 7230) * smp.length)])];
  const md = new Float32Array(smp.length).fill(Infinity);
  while (seeds.length < K) {
    const s = seeds[seeds.length - 1];
    let far = 0;
    let farD = -1;
    smp.forEach((i, k) => {
      md[k] = Math.min(md[k], d2(i, s));
      if (md[k] > farD) {
        farD = md[k];
        far = i;
      }
    });
    seeds.push(P(far));
  }
  const tot = g.notes.length;
  const target = subs.map((sb) => Math.max(Math.pow(sb.notes.length / tot, 0.85), 0.02));
  const ts = target.reduce((a, b) => a + b, 0);
  for (let r = 0; r < K; r++) target[r] /= ts;
  // Pas d'ajustement des poids à l'échelle de la région (distances au carré typiques).
  const mc = [0, 0, 0];
  for (const i of smp) for (let j = 0; j < 3; j++) mc[j] += local[i * 3 + j] / smp.length;
  let ext2 = 0;
  for (const i of smp) ext2 += d2(i, mc) / smp.length;
  const W = new Float64Array(K);
  const asg = new Int32Array(smp.length);
  const nearest = (i) => {
    let best = 0;
    let bd = Infinity;
    for (let r = 0; r < K; r++) {
      const v = d2(i, seeds[r]) - W[r];
      if (v < bd) {
        bd = v;
        best = r;
      }
    }
    return best;
  };
  for (let round = 0; round < 3; round++) {
    for (let it = 0; it < 18; it++) {
      const cnt = new Float64Array(K);
      smp.forEach((i, k) => cnt[(asg[k] = nearest(i))]++);
      for (let r = 0; r < K; r++) W[r] += 0.7 * ext2 * (target[r] - cnt[r] / smp.length);
    }
    if (round === 2) break;
    const sum = seeds.map(() => [0, 0, 0, 0]);
    smp.forEach((i, k) => {
      const t = sum[asg[k]];
      t[0] += local[i * 3];
      t[1] += local[i * 3 + 1];
      t[2] += local[i * 3 + 2];
      t[3]++;
    });
    sum.forEach((t, r) => {
      if (t[3]) seeds[r] = [t[0] / t[3], t[1] / t[3], t[2] / t[3]];
    });
  }
  const pools = subs.map(() => []);
  for (const i of cand) pools[nearest(i)].push(i);
  // Un coin vide (très rare) reprend toute la zone plutôt que d'empiler ses notes.
  for (let r = 0; r < K; r++) if (!pools[r].length) pools[r] = cand;
  const subOf = new Map();
  subs.forEach((sb, r) => sb.notes.forEach((ni) => subOf.set(ni, r)));
  return { subs, cand: pools, subOf };
}
